/**
 * POST /api/auth/reset-password
 * Supports either:
 *   1) `{ token, newPassword }` (single-use 256-bit emailed reset token)
 *   2) `{ email, recoveryCode, newPassword }` (single-use offline recovery code)
 * Revokes ALL active sessions and clears account lockout upon success.
 */
import { hashPassword, sha256Hex } from '../../_lib/crypto';
import {
  checkRateLimit,
  consumeRecoveryCode,
  getUserAgent,
  hashClientIp,
  resetFailedLoginAttempts,
  revokeAllUserSessions,
  writeAuditLog,
} from '../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../_lib/env';
import {
  clearCookie,
  CSRF_COOKIE_NAME,
  errorResponse,
  isHttpsRequest,
  isRecord,
  isValidEmail,
  jsonResponse,
  normalizeEmail,
  readJsonBody,
  SESSION_COOKIE_NAME,
  validateCsrfAndOrigin,
  validatePasswordPolicy,
} from '../../_lib/security';

export const onRequestPost: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const csrf = validateCsrfAndOrigin(request, undefined, env.APP_ORIGIN);
  if (!csrf.valid) {
    return errorResponse('CSRF_INVALID', 'Invalid or missing CSRF token.', 403);
  }

  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const ipLimit = await checkRateLimit(env.DB, `reset:ip:${ipHash}`, 10, 60 * 15);
  if (!ipLimit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many reset attempts. Please try again later.', 429, {
      'Retry-After': String(ipLimit.retryAfterSeconds),
    });
  }

  const bodyResult = await readJsonBody(request, 8 * 1024);
  if (!bodyResult.ok || !isRecord(bodyResult.data)) {
    return errorResponse('INVALID_REQUEST', 'Request body must be a JSON object.', 400);
  }

  const rawToken = typeof bodyResult.data.token === 'string' ? bodyResult.data.token.trim() : '';
  const rawEmail = typeof bodyResult.data.email === 'string' ? bodyResult.data.email : '';
  const rawRecoveryCode =
    typeof bodyResult.data.recoveryCode === 'string' ? bodyResult.data.recoveryCode.trim() : '';
  const newPassword =
    typeof bodyResult.data.newPassword === 'string' ? bodyResult.data.newPassword : '';

  const userAgent = getUserAgent(request);
  const nowIso = new Date().toISOString();

  let targetUserId: string | null = null;
  let targetEmail: string | undefined;
  let method: 'email_token' | 'recovery_code' | null = null;

  if (rawToken) {
    if (rawToken.length < 24 || rawToken.length > 256) {
      return errorResponse('INVALID_RESET_TOKEN', 'Reset token is invalid or expired.', 400);
    }
    const tokenHash = await sha256Hex(rawToken);
    const tokenRow = await env.DB.prepare(
      `SELECT t.user_id, u.email
       FROM password_reset_tokens t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = ?1 AND t.used_at IS NULL AND t.expires_at > ?2
       LIMIT 1`
    )
      .bind(tokenHash, nowIso)
      .first<{ user_id: string; email: string }>();

    if (!tokenRow) {
      return errorResponse('INVALID_RESET_TOKEN', 'Reset token is invalid or expired.', 400);
    }

    const policy = validatePasswordPolicy(newPassword, tokenRow.email);
    if (!policy.valid) {
      return jsonResponse(
        {
          error: 'WEAK_PASSWORD',
          message: policy.reasons[0] ?? 'Password does not meet security requirements.',
          reasons: policy.reasons,
        },
        400
      );
    }

    // Atomically mark token consumed BEFORE changing password to prevent replay races
    const consumed = await env.DB.prepare(
      `UPDATE password_reset_tokens
       SET used_at = ?1
       WHERE token_hash = ?2 AND used_at IS NULL AND expires_at > ?1`
    )
      .bind(nowIso, tokenHash)
      .run();

    if ((consumed.meta.changes ?? 0) === 0) {
      return errorResponse('INVALID_RESET_TOKEN', 'Reset token is invalid or expired.', 400);
    }

    targetUserId = tokenRow.user_id;
    targetEmail = tokenRow.email;
    method = 'email_token';
  } else if (rawEmail && rawRecoveryCode) {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) {
      return errorResponse('INVALID_RECOVERY_CODE', 'Invalid email or recovery code.', 400);
    }

    const policy = validatePasswordPolicy(newPassword, email);
    if (!policy.valid) {
      return jsonResponse(
        {
          error: 'WEAK_PASSWORD',
          message: policy.reasons[0] ?? 'Password does not meet security requirements.',
          reasons: policy.reasons,
        },
        400
      );
    }

    const user = await env.DB.prepare('SELECT id, email FROM users WHERE email = ?1 LIMIT 1')
      .bind(email)
      .first<{ id: string; email: string }>();

    if (!user) {
      await writeAuditLog(env.DB, {
        event: 'auth.password_reset.recovery_failed',
        severity: 'warn',
        ipHash,
        userAgent,
      });
      return errorResponse('INVALID_RECOVERY_CODE', 'Invalid email or recovery code.', 400);
    }

    const consumed = await consumeRecoveryCode(env.DB, user.id, rawRecoveryCode, env.AUTH_PEPPER);
    if (!consumed) {
      await writeAuditLog(env.DB, {
        userId: user.id,
        event: 'auth.password_reset.recovery_failed',
        severity: 'warn',
        ipHash,
        userAgent,
      });
      return errorResponse('INVALID_RECOVERY_CODE', 'Invalid email or recovery code.', 400);
    }

    targetUserId = user.id;
    targetEmail = user.email;
    method = 'recovery_code';
  } else {
    return errorResponse(
      'INVALID_REQUEST',
      'Provide either a reset token or email with a recovery code.',
      400
    );
  }

  // Final safeguard
  if (!targetUserId || !method) {
    return errorResponse('INVALID_REQUEST', 'Password reset failed.', 400);
  }

  const { hash, salt, algo } = await hashPassword(newPassword, env.AUTH_PEPPER);

  await env.DB.prepare(
    `UPDATE users
     SET password_hash = ?1, password_salt = ?2, password_algo = ?3, updated_at = ?4
     WHERE id = ?5`
  )
    .bind(hash, salt, algo, nowIso, targetUserId)
    .run();

  await Promise.all([
    resetFailedLoginAttempts(env.DB, targetUserId),
    revokeAllUserSessions(env.DB, targetUserId),
  ]);

  await writeAuditLog(env.DB, {
    userId: targetUserId,
    event: 'auth.password_reset.completed',
    severity: 'warn',
    ipHash,
    userAgent,
    metadata: { method, emailDomain: targetEmail?.split('@')[1] ?? null },
  });

  const isSecure = isHttpsRequest(request);
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(SESSION_COOKIE_NAME, isSecure));
  headers.append('Set-Cookie', clearCookie(CSRF_COOKIE_NAME, isSecure));

  return jsonResponse({ ok: true, message: 'Password updated. Please sign in again.' }, 200, headers);
};

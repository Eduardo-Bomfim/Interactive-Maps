/**
 * POST /api/auth/mfa/disable
 * Disables MFA after verifying either the account password or a valid TOTP code.
 */
import { decryptSecret, verifyPassword, verifyTotpCode } from '../../../_lib/crypto';
import {
  checkRateLimit,
  getAuthenticatedSession,
  getUserAgent,
  hashClientIp,
  writeAuditLog,
} from '../../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../../_lib/env';
import {
  errorResponse,
  isRecord,
  jsonResponse,
  readJsonBody,
  validateCsrfAndOrigin,
} from '../../../_lib/security';

export const onRequestPost: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const csrf = validateCsrfAndOrigin(request, undefined, env.APP_ORIGIN);
  if (!csrf.valid) {
    return errorResponse('CSRF_INVALID', 'Invalid or missing CSRF token.', 403);
  }

  const auth = await getAuthenticatedSession(env.DB, request);
  if (!auth) {
    return errorResponse('UNAUTHORIZED', 'Authentication required.', 401);
  }

  const limit = await checkRateLimit(env.DB, `mfa-disable:user:${auth.user.id}`, 10, 60 * 15);
  if (!limit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many attempts. Please try again later.', 429, {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  if (auth.user.mfa_enabled !== 1) {
    return jsonResponse({ enabled: false });
  }

  const bodyResult = await readJsonBody(request, 4 * 1024);
  if (!bodyResult.ok || !isRecord(bodyResult.data)) {
    return errorResponse('INVALID_REQUEST', 'Request body must be a JSON object.', 400);
  }

  const rawPassword = typeof bodyResult.data.password === 'string' ? bodyResult.data.password : '';
  const rawTotpCode = typeof bodyResult.data.totpCode === 'string' ? bodyResult.data.totpCode : '';

  let verified = false;
  if (rawPassword && auth.user.password_hash && auth.user.password_salt) {
    verified = await verifyPassword(
      rawPassword,
      auth.user.password_hash,
      auth.user.password_salt,
      env.AUTH_PEPPER
    );
  }
  if (!verified && rawTotpCode && auth.user.mfa_secret_enc) {
    try {
      const secret = await decryptSecret(auth.user.mfa_secret_enc, env.AUTH_PEPPER);
      verified = await verifyTotpCode(secret, rawTotpCode, 1);
    } catch {
      verified = false;
    }
  }

  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const userAgent = getUserAgent(request);

  if (!verified) {
    await writeAuditLog(env.DB, {
      userId: auth.user.id,
      event: 'auth.mfa.disable_denied',
      severity: 'warn',
      ipHash,
      userAgent,
    });
    return errorResponse(
      'REAUTH_REQUIRED',
      'Provide your valid password or a current authenticator code to disable MFA.',
      401
    );
  }

  const nowIso = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      'UPDATE users SET mfa_enabled = 0, mfa_secret_enc = NULL, updated_at = ?1 WHERE id = ?2'
    ).bind(nowIso, auth.user.id),
    env.DB.prepare('DELETE FROM recovery_codes WHERE user_id = ?1').bind(auth.user.id),
  ]);

  await writeAuditLog(env.DB, {
    userId: auth.user.id,
    event: 'auth.mfa.disabled',
    severity: 'warn',
    ipHash,
    userAgent,
  });

  return jsonResponse({ enabled: false });
};

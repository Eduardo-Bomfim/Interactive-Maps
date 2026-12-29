/**
 * POST /api/auth/login
 * Authenticates via email + password (with account lockout after 5 failures for 15 min)
 * and optional TOTP / single-use recovery code step when MFA is enabled.
 */
import {
  decryptSecret,
  sha256Hex,
  verifyPassword,
  verifyTotpCode,
} from '../../_lib/crypto';
import {
  checkRateLimit,
  consumeRecoveryCode,
  createSession,
  getUserAgent,
  hashClientIp,
  recordFailedLoginAttempt,
  resetFailedLoginAttempts,
  toPublicUser,
  type UserRow,
  writeAuditLog,
} from '../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../_lib/env';
import {
  buildCsrfCookie,
  buildSessionCookie,
  errorResponse,
  isHttpsRequest,
  isRecord,
  isValidEmail,
  jsonResponse,
  normalizeEmail,
  readJsonBody,
  SESSION_TTL_SECONDS,
  validateCsrfAndOrigin,
} from '../../_lib/security';

const DUMMY_SALT_HEX = '00112233445566778899aabbccddeeff';
const DUMMY_HASH_HEX = '0'.repeat(64);
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export const onRequestPost: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const csrf = validateCsrfAndOrigin(request, undefined, env.APP_ORIGIN);
  if (!csrf.valid) {
    return errorResponse('CSRF_INVALID', 'Invalid or missing CSRF token.', 403);
  }

  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const ipLimit = await checkRateLimit(env.DB, `login:ip:${ipHash}`, 20, 60 * 5);
  if (!ipLimit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many login attempts. Please try again later.', 429, {
      'Retry-After': String(ipLimit.retryAfterSeconds),
    });
  }

  const bodyResult = await readJsonBody(request, 8 * 1024);
  if (!bodyResult.ok) {
    return errorResponse(
      bodyResult.error,
      bodyResult.error === 'PAYLOAD_TOO_LARGE' ? 'Request payload is too large.' : 'Invalid JSON payload.',
      bodyResult.error === 'PAYLOAD_TOO_LARGE' ? 413 : 400
    );
  }
  if (!isRecord(bodyResult.data)) {
    return errorResponse('INVALID_REQUEST', 'Request body must be a JSON object.', 400);
  }

  const rawEmail = typeof bodyResult.data.email === 'string' ? bodyResult.data.email : '';
  const rawPassword = typeof bodyResult.data.password === 'string' ? bodyResult.data.password : '';
  const rawTotpCode = typeof bodyResult.data.totpCode === 'string' ? bodyResult.data.totpCode.trim() : '';
  const rawRecoveryCode =
    typeof bodyResult.data.recoveryCode === 'string' ? bodyResult.data.recoveryCode.trim() : '';

  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email) || rawPassword.length === 0 || rawPassword.length > 128) {
    return errorResponse('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  const emailHash = await sha256Hex(email);
  const emailLimit = await checkRateLimit(env.DB, `login:email:${emailHash}`, 10, 60 * 5);
  if (!emailLimit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many login attempts. Please try again later.', 429, {
      'Retry-After': String(emailLimit.retryAfterSeconds),
    });
  }

  const user = await env.DB.prepare(
    `SELECT id, email, display_name, password_hash, password_salt, password_algo,
            email_verified, mfa_enabled, mfa_secret_enc, role,
            failed_login_attempts, locked_until, created_at, updated_at
     FROM users
     WHERE email = ?1
     LIMIT 1`
  )
    .bind(email)
    .first<UserRow>();

  const userAgent = getUserAgent(request);

  if (!user || !user.password_hash || !user.password_salt) {
    // Constant-cost decoy PBKDF2 run to deter timing-based account enumeration
    await verifyPassword(rawPassword, DUMMY_HASH_HEX, DUMMY_SALT_HEX, env.AUTH_PEPPER);
    await writeAuditLog(env.DB, {
      event: 'auth.login.failed',
      severity: 'warn',
      ipHash,
      userAgent,
      metadata: { reason: user ? 'no_password_set' : 'unknown_account', emailHash },
    });
    return errorResponse('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  if (user.locked_until) {
    const lockedUntilMs = Date.parse(user.locked_until);
    if (Number.isFinite(lockedUntilMs) && lockedUntilMs > Date.now()) {
      const retryAfterSec = Math.max(1, Math.ceil((lockedUntilMs - Date.now()) / 1000));
      await writeAuditLog(env.DB, {
        userId: user.id,
        event: 'auth.login.locked',
        severity: 'warn',
        ipHash,
        userAgent,
      });
      return errorResponse(
        'ACCOUNT_LOCKED',
        'Account is temporarily locked due to repeated failed attempts. Try again later.',
        423,
        { 'Retry-After': String(retryAfterSec) }
      );
    }
  }

  const passwordValid = await verifyPassword(
    rawPassword,
    user.password_hash,
    user.password_salt,
    env.AUTH_PEPPER
  );

  if (!passwordValid) {
    const lockState = await recordFailedLoginAttempt(
      env.DB,
      user.id,
      user.failed_login_attempts,
      MAX_FAILED_ATTEMPTS,
      LOCK_MINUTES
    );
    await writeAuditLog(env.DB, {
      userId: user.id,
      event: lockState.lockedUntil ? 'auth.account.locked' : 'auth.login.failed',
      severity: lockState.lockedUntil ? 'critical' : 'warn',
      ipHash,
      userAgent,
      metadata: { attempts: lockState.attempts },
    });
    return errorResponse('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }

  // Enforce MFA when enabled
  let mfaMethod: 'none' | 'totp' | 'recovery_code' = 'none';
  if (user.mfa_enabled === 1 && user.mfa_secret_enc) {
    if (!rawTotpCode && !rawRecoveryCode) {
      return jsonResponse({ mfaRequired: true, userId: user.id }, 200);
    }

    let mfaOk = false;
    if (rawTotpCode) {
      try {
        const secret = await decryptSecret(user.mfa_secret_enc, env.AUTH_PEPPER);
        mfaOk = await verifyTotpCode(secret, rawTotpCode, 1);
        if (mfaOk) mfaMethod = 'totp';
      } catch {
        mfaOk = false;
      }
    } else if (rawRecoveryCode) {
      mfaOk = await consumeRecoveryCode(env.DB, user.id, rawRecoveryCode, env.AUTH_PEPPER);
      if (mfaOk) mfaMethod = 'recovery_code';
    }

    if (!mfaOk) {
      const lockState = await recordFailedLoginAttempt(
        env.DB,
        user.id,
        user.failed_login_attempts,
        MAX_FAILED_ATTEMPTS,
        LOCK_MINUTES
      );
      await writeAuditLog(env.DB, {
        userId: user.id,
        event: rawRecoveryCode ? 'auth.mfa.recovery_failed' : 'auth.mfa.failed',
        severity: lockState.lockedUntil ? 'critical' : 'warn',
        ipHash,
        userAgent,
        metadata: { attempts: lockState.attempts },
      });
      return errorResponse('INVALID_MFA_CODE', 'Invalid verification or recovery code.', 401);
    }
  }

  if (user.failed_login_attempts > 0 || user.locked_until !== null) {
    await resetFailedLoginAttempts(env.DB, user.id);
  }

  const session = await createSession(env.DB, user.id, request, env.AUTH_PEPPER);

  await writeAuditLog(env.DB, {
    userId: user.id,
    event: 'auth.login.success',
    severity: 'info',
    ipHash,
    userAgent,
    metadata: { mfaMethod },
  });

  const isSecure = isHttpsRequest(request);
  const headers = new Headers();
  headers.append('Set-Cookie', buildSessionCookie(session.token, SESSION_TTL_SECONDS, isSecure));
  headers.append('Set-Cookie', buildCsrfCookie(session.csrfToken, isSecure));

  return jsonResponse(
    {
      user: toPublicUser(user),
      csrfToken: session.csrfToken,
    },
    200,
    headers
  );
};

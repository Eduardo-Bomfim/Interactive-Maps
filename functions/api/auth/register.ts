/**
 * POST /api/auth/register
 * Creates a new account using PBKDF2-SHA256-100k + HMAC-SHA256 pepper,
 * enforces NIST SP 800-63B password policy, generates 10 offline recovery codes,
 * starts an opaque session, and records an immutable audit event.
 */
import { hashPassword, sha256Hex } from '../../_lib/crypto';
import {
  checkRateLimit,
  createSession,
  generateAndStoreRecoveryCodes,
  getUserAgent,
  hashClientIp,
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
  sanitizeDisplayName,
  SESSION_TTL_SECONDS,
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
  const ipLimit = await checkRateLimit(env.DB, `register:ip:${ipHash}`, 10, 60 * 15);
  if (!ipLimit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many registration attempts. Please try again later.', 429, {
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
  const rawDisplayName =
    typeof bodyResult.data.displayName === 'string' ? bodyResult.data.displayName : '';

  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return errorResponse('INVALID_EMAIL', 'Please provide a valid email address.', 400);
  }

  const emailHash = await sha256Hex(email);
  const emailLimit = await checkRateLimit(env.DB, `register:email:${emailHash}`, 5, 60 * 15);
  if (!emailLimit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many registration attempts for this email.', 429, {
      'Retry-After': String(emailLimit.retryAfterSeconds),
    });
  }

  const policy = validatePasswordPolicy(rawPassword, email);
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

  const displayName = sanitizeDisplayName(rawDisplayName || email.split('@')[0] || 'Player');
  if (displayName.length < 2) {
    return errorResponse('INVALID_DISPLAY_NAME', 'Display name must be at least 2 characters.', 400);
  }

  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 LIMIT 1')
    .bind(email)
    .first<{ id: string }>();

  if (existing) {
    await writeAuditLog(env.DB, {
      event: 'auth.register.duplicate',
      severity: 'info',
      ipHash,
      userAgent: getUserAgent(request),
      metadata: { emailHash },
    });
    return errorResponse(
      'ACCOUNT_UNAVAILABLE',
      'Could not create an account with the provided details.',
      409
    );
  }

  const { hash, salt, algo } = await hashPassword(rawPassword, env.AUTH_PEPPER);
  const userId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO users (
         id, email, display_name, password_hash, password_salt, password_algo,
         email_verified, mfa_enabled, mfa_secret_enc, role, failed_login_attempts,
         locked_until, created_at, updated_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, 0, NULL, 'user', 0, NULL, ?7, ?7)`
    )
      .bind(userId, email, displayName, hash, salt, algo, nowIso)
      .run();
  } catch {
    return errorResponse(
      'ACCOUNT_UNAVAILABLE',
      'Could not create an account with the provided details.',
      409
    );
  }

  const recoveryCodes = await generateAndStoreRecoveryCodes(env.DB, userId, env.AUTH_PEPPER, 10);
  const session = await createSession(env.DB, userId, request, env.AUTH_PEPPER);

  const userRow: UserRow = {
    id: userId,
    email,
    display_name: displayName,
    password_hash: hash,
    password_salt: salt,
    password_algo: algo,
    email_verified: 0,
    mfa_enabled: 0,
    mfa_secret_enc: null,
    role: 'user',
    failed_login_attempts: 0,
    locked_until: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await writeAuditLog(env.DB, {
    userId,
    event: 'auth.register.success',
    severity: 'info',
    ipHash,
    userAgent: getUserAgent(request),
    metadata: { algo },
  });

  const isSecure = isHttpsRequest(request);
  const headers = new Headers();
  headers.append('Set-Cookie', buildSessionCookie(session.token, SESSION_TTL_SECONDS, isSecure));
  headers.append('Set-Cookie', buildCsrfCookie(session.csrfToken, isSecure));

  return jsonResponse(
    {
      user: toPublicUser(userRow),
      recoveryCodes,
      csrfToken: session.csrfToken,
    },
    201,
    headers
  );
};

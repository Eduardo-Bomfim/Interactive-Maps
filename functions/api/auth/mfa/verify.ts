/**
 * POST /api/auth/mfa/verify
 * Verifies a 6-digit TOTP code against the pending AES-GCM-256 encrypted secret,
 * enables MFA, and generates 10 fresh offline backup recovery codes.
 */
import { decryptSecret, verifyTotpCode } from '../../../_lib/crypto';
import {
  checkRateLimit,
  generateAndStoreRecoveryCodes,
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

  const limit = await checkRateLimit(env.DB, `mfa-verify:user:${auth.user.id}`, 10, 60 * 5);
  if (!limit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many verification attempts. Please try again later.', 429, {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  if (!auth.user.mfa_secret_enc) {
    return errorResponse('MFA_NOT_INITIALIZED', 'Run MFA setup before verifying a code.', 400);
  }

  const bodyResult = await readJsonBody(request, 2 * 1024);
  if (!bodyResult.ok || !isRecord(bodyResult.data)) {
    return errorResponse('INVALID_REQUEST', 'Request body must be a JSON object.', 400);
  }

  const rawCode = typeof bodyResult.data.code === 'string' ? bodyResult.data.code : '';
  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const userAgent = getUserAgent(request);

  let valid = false;
  try {
    const secret = await decryptSecret(auth.user.mfa_secret_enc, env.AUTH_PEPPER);
    valid = await verifyTotpCode(secret, rawCode, 1);
  } catch {
    valid = false;
  }

  if (!valid) {
    await writeAuditLog(env.DB, {
      userId: auth.user.id,
      event: 'auth.mfa.verify_failed',
      severity: 'warn',
      ipHash,
      userAgent,
    });
    return errorResponse('INVALID_MFA_CODE', 'Invalid 6-digit authenticator code.', 400);
  }

  const nowIso = new Date().toISOString();
  await env.DB.prepare('UPDATE users SET mfa_enabled = 1, updated_at = ?1 WHERE id = ?2')
    .bind(nowIso, auth.user.id)
    .run();

  const recoveryCodes = await generateAndStoreRecoveryCodes(env.DB, auth.user.id, env.AUTH_PEPPER, 10);

  await writeAuditLog(env.DB, {
    userId: auth.user.id,
    event: 'auth.mfa.enabled',
    severity: 'info',
    ipHash,
    userAgent,
  });

  return jsonResponse({ enabled: true, recoveryCodes });
};

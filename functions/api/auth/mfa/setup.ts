/**
 * POST /api/auth/mfa/setup
 * Generates a fresh RFC 6238 Base32 TOTP secret, encrypts it with AES-GCM-256
 * into `users.mfa_secret_enc` while keeping `mfa_enabled = 0` until verified.
 */
import {
  buildOtpAuthUri,
  encryptSecret,
  generateTotpSecretBase32,
} from '../../../_lib/crypto';
import {
  getAuthenticatedSession,
  getUserAgent,
  hashClientIp,
  writeAuditLog,
} from '../../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../../_lib/env';
import { errorResponse, jsonResponse, validateCsrfAndOrigin } from '../../../_lib/security';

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

  if (auth.user.mfa_enabled === 1) {
    return errorResponse('MFA_ALREADY_ENABLED', 'MFA is already enabled for this account.', 409);
  }

  const secret = generateTotpSecretBase32(20);
  const encrypted = await encryptSecret(secret, env.AUTH_PEPPER);
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE users
     SET mfa_secret_enc = ?1, mfa_enabled = 0, updated_at = ?2
     WHERE id = ?3`
  )
    .bind(encrypted, nowIso, auth.user.id)
    .run();

  const otpAuthUri = buildOtpAuthUri(secret, auth.user.email, 'AtlasGG');
  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  await writeAuditLog(env.DB, {
    userId: auth.user.id,
    event: 'auth.mfa.setup_initiated',
    severity: 'info',
    ipHash,
    userAgent: getUserAgent(request),
  });

  return jsonResponse({ secret, otpAuthUri });
};

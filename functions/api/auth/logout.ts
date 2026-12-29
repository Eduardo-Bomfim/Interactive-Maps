/**
 * POST /api/auth/logout
 * Revokes the current session and clears authentication cookies.
 */
import {
  getAuthenticatedSession,
  getUserAgent,
  hashClientIp,
  revokeSession,
  writeAuditLog,
} from '../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../_lib/env';
import {
  clearCookie,
  CSRF_COOKIE_NAME,
  errorResponse,
  isHttpsRequest,
  jsonResponse,
  SESSION_COOKIE_NAME,
  validateCsrfAndOrigin,
} from '../../_lib/security';

export const onRequestPost: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const csrf = validateCsrfAndOrigin(request, undefined, env.APP_ORIGIN);
  if (!csrf.valid) {
    return errorResponse('CSRF_INVALID', 'Invalid or missing CSRF token.', 403);
  }

  const auth = await getAuthenticatedSession(env.DB, request);
  if (auth) {
    await revokeSession(env.DB, auth.session.id);
    const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
    await writeAuditLog(env.DB, {
      userId: auth.user.id,
      event: 'auth.logout',
      severity: 'info',
      ipHash,
      userAgent: getUserAgent(request),
    });
  }

  const isSecure = isHttpsRequest(request);
  const headers = new Headers();
  headers.append('Set-Cookie', clearCookie(SESSION_COOKIE_NAME, isSecure));
  headers.append('Set-Cookie', clearCookie(CSRF_COOKIE_NAME, isSecure));

  return jsonResponse({ ok: true }, 200, headers);
};

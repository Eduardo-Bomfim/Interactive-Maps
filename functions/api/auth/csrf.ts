/**
 * GET /api/auth/csrf
 * Issues a double-submit CSRF cookie (`atlasgg_csrf`) and returns `{ csrfToken }`.
 */
import { randomTokenBase64Url } from '../../_lib/crypto';
import type { AppPagesFunction } from '../../_lib/env';
import {
  buildCsrfCookie,
  CSRF_COOKIE_NAME,
  isHttpsRequest,
  jsonResponse,
  parseCookies,
} from '../../_lib/security';

export const onRequestGet: AppPagesFunction = async ({ request }) => {
  const cookies = parseCookies(request.headers.get('cookie'));
  const existing = cookies[CSRF_COOKIE_NAME];
  const csrfToken = existing && existing.length >= 24 ? existing : randomTokenBase64Url(32);

  const headers = new Headers();
  headers.append('Set-Cookie', buildCsrfCookie(csrfToken, isHttpsRequest(request)));

  return jsonResponse({ csrfToken }, 200, headers);
};

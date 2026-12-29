/**
 * Global Cloudflare Pages Functions middleware for AtlasGG.
 * - Enforces hardened security headers on every response.
 * - Handles OPTIONS preflight safely without wildcard credentials.
 * - Catches unexpected errors and returns sanitized JSON (never leaking stack traces).
 */
import type { AppPagesFunction } from './_lib/env';
import { applySecurityHeaders, errorResponse, getAllowedOrigins } from './_lib/security';

export const onRequest: AppPagesFunction = async (context) => {
  const { request, env, next } = context;

  if (request.method === 'OPTIONS') {
    const headers = new Headers();
    const origin = request.headers.get('origin');
    if (origin && getAllowedOrigins(request, env.APP_ORIGIN).has(origin)) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Credentials', 'true');
      headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
      headers.set('Vary', 'Origin');
    }
    applySecurityHeaders(headers);
    return new Response(null, { status: 204, headers });
  }

  try {
    const response = await next();
    const headers = new Headers(response.headers);
    applySecurityHeaders(headers);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: 'error',
        msg: 'unhandled_worker_exception',
        path: new URL(request.url).pathname,
        method: request.method,
        error: err instanceof Error ? err.message : 'unknown_error',
      })
    );
    return errorResponse('INTERNAL_ERROR', 'An unexpected error occurred.', 500);
  }
};

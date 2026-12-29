/**
 * GET /api/auth/sso/:provider
 * Initiates OAuth 2.0 + PKCE (S256) flow with CSPRNG state & nonce stored hashed in D1 (10 min TTL).
 */
import { generatePkcePair, randomTokenBase64Url, sha256Hex } from '../../../_lib/crypto';
import { checkRateLimit, hashClientIp } from '../../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../../_lib/env';
import {
  buildAuthorizationUrl,
  isOAuthProviderId,
  isProviderConfigured,
} from '../../../_lib/oauth';
import {
  applySecurityHeaders,
  errorResponse,
  sanitizeRedirectPath,
} from '../../../_lib/security';

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export const onRequestGet: AppPagesFunction<'provider'> = async ({ request, env, params }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const rawProvider = typeof params.provider === 'string' ? params.provider.toLowerCase() : '';
  if (!isOAuthProviderId(rawProvider)) {
    return errorResponse('INVALID_PROVIDER', 'Unsupported SSO provider.', 404);
  }

  if (!isProviderConfigured(env, rawProvider)) {
    return errorResponse(
      'PROVIDER_NOT_CONFIGURED',
      `SSO provider "${rawProvider}" is not configured on this environment.`,
      503
    );
  }

  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const limit = await checkRateLimit(env.DB, `sso-start:ip:${ipHash}`, 30, 60 * 5);
  if (!limit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many SSO attempts. Please try again later.', 429, {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  const url = new URL(request.url);
  const redirectPath = sanitizeRedirectPath(url.searchParams.get('redirect'), '/map/gta3-de');
  const origin = env.APP_ORIGIN ? new URL(env.APP_ORIGIN).origin : url.origin;
  const redirectUri = `${origin}/api/auth/sso/${rawProvider}/callback`;

  const state = randomTokenBase64Url(32);
  const stateHash = await sha256Hex(state);
  const nonce = randomTokenBase64Url(24);
  const pkce = await generatePkcePair();

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + OAUTH_STATE_TTL_MS).toISOString();

  await env.DB.prepare(
    `INSERT INTO oauth_states (state_hash, provider, code_verifier, nonce, redirect_path, created_at, expires_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
  )
    .bind(stateHash, rawProvider, pkce.codeVerifier, nonce, redirectPath, nowIso, expiresAt)
    .run();

  const authUrl = buildAuthorizationUrl(
    rawProvider,
    env,
    redirectUri,
    state,
    pkce.codeChallenge,
    nonce
  );

  const headers = new Headers({
    Location: authUrl,
    'Cache-Control': 'no-store',
  });
  applySecurityHeaders(headers);
  return new Response(null, { status: 302, headers });
};

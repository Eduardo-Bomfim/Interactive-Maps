/**
 * GET /api/auth/sso/:provider/callback
 * Atomically consumes single-use OAuth state, exchanges authorization code using PKCE verifier,
 * links/creates user with verified email, creates session cookie, and safely redirects back.
 */
import { sha256Hex } from '../../../../_lib/crypto';
import {
  createSession,
  getUserAgent,
  hashClientIp,
  writeAuditLog,
} from '../../../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../../../_lib/env';
import {
  exchangeCodeForProfile,
  isOAuthProviderId,
  isProviderConfigured,
} from '../../../../_lib/oauth';
import {
  applySecurityHeaders,
  buildCsrfCookie,
  buildSessionCookie,
  isHttpsRequest,
  normalizeEmail,
  sanitizeDisplayName,
  sanitizeRedirectPath,
  SESSION_TTL_SECONDS,
} from '../../../../_lib/security';

interface ConsumedStateRow {
  code_verifier: string;
  nonce: string;
  redirect_path: string;
}

function redirectWithStatus(
  baseOrigin: string,
  path: string,
  status: 'ok' | 'error',
  reason?: string,
  extraSetCookies?: string[]
): Response {
  const safePath = sanitizeRedirectPath(path, '/map/gta3-de');
  const target = new URL(safePath, baseOrigin);
  target.searchParams.set('sso', status);
  if (reason) {
    target.searchParams.set('reason', reason);
  }
  const headers = new Headers({
    Location: target.toString(),
    'Cache-Control': 'no-store',
  });
  if (extraSetCookies) {
    for (const cookie of extraSetCookies) {
      headers.append('Set-Cookie', cookie);
    }
  }
  applySecurityHeaders(headers);
  return new Response(null, { status: 302, headers });
}

export const onRequestGet: AppPagesFunction<'provider'> = async ({ request, env, params }) => {
  const url = new URL(request.url);
  const baseOrigin = env.APP_ORIGIN ? new URL(env.APP_ORIGIN).origin : url.origin;

  if (!assertCoreEnv(env)) {
    return redirectWithStatus(baseOrigin, '/map/gta3-de', 'error', 'service_unavailable');
  }

  const rawProvider = typeof params.provider === 'string' ? params.provider.toLowerCase() : '';
  if (!isOAuthProviderId(rawProvider) || !isProviderConfigured(env, rawProvider)) {
    return redirectWithStatus(baseOrigin, '/map/gta3-de', 'error', 'invalid_provider');
  }

  const providerError = url.searchParams.get('error');
  if (providerError) {
    return redirectWithStatus(baseOrigin, '/map/gta3-de', 'error', 'provider_denied');
  }

  const code = url.searchParams.get('code')?.trim() ?? '';
  const state = url.searchParams.get('state')?.trim() ?? '';
  if (!code || !state || state.length < 20) {
    return redirectWithStatus(baseOrigin, '/map/gta3-de', 'error', 'invalid_callback');
  }

  const stateHash = await sha256Hex(state);
  const nowIso = new Date().toISOString();

  // Single-use atomic state consumption prevents replay & CSRF attacks
  const consumedState = await env.DB.prepare(
    `DELETE FROM oauth_states
     WHERE state_hash = ?1 AND provider = ?2 AND expires_at > ?3
     RETURNING code_verifier, nonce, redirect_path`
  )
    .bind(stateHash, rawProvider, nowIso)
    .first<ConsumedStateRow>();

  if (!consumedState) {
    return redirectWithStatus(baseOrigin, '/map/gta3-de', 'error', 'state_invalid');
  }

  const redirectUri = `${baseOrigin}/api/auth/sso/${rawProvider}/callback`;
  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const userAgent = getUserAgent(request);

  try {
    const profile = await exchangeCodeForProfile(
      rawProvider,
      env,
      redirectUri,
      code,
      consumedState.code_verifier
    );
    const normalizedEmail = normalizeEmail(profile.email);
    const safeName = sanitizeDisplayName(profile.displayName) || 'AtlasGG Player';

    // 1. Existing linked OAuth account
    const linked = await env.DB.prepare(
      `SELECT user_id
       FROM oauth_accounts
       WHERE provider = ?1 AND provider_user_id = ?2
       LIMIT 1`
    )
      .bind(rawProvider, profile.providerUserId)
      .first<{ user_id: string }>();

    let userId: string;

    if (linked) {
      userId = linked.user_id;
    } else {
      // 2. Match verified email to existing account or create a new passwordless account
      const existingUser = await env.DB.prepare('SELECT id FROM users WHERE email = ?1 LIMIT 1')
        .bind(normalizedEmail)
        .first<{ id: string }>();

      if (existingUser) {
        userId = existingUser.id;
        await env.DB.batch([
          env.DB.prepare(
            'UPDATE users SET email_verified = 1, updated_at = ?1 WHERE id = ?2'
          ).bind(nowIso, userId),
          env.DB.prepare(
            `INSERT INTO oauth_accounts (id, user_id, provider, provider_user_id, provider_email, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
          ).bind(
            crypto.randomUUID(),
            userId,
            rawProvider,
            profile.providerUserId,
            normalizedEmail,
            nowIso
          ),
        ]);
      } else {
        userId = crypto.randomUUID();
        await env.DB.batch([
          env.DB.prepare(
            `INSERT INTO users (
               id, email, display_name, password_hash, password_salt, password_algo,
               email_verified, mfa_enabled, mfa_secret_enc, role, failed_login_attempts,
               locked_until, created_at, updated_at
             ) VALUES (?1, ?2, ?3, NULL, NULL, 'oauth-only', 1, 0, NULL, 'user', 0, NULL, ?4, ?4)`
          ).bind(userId, normalizedEmail, safeName, nowIso),
          env.DB.prepare(
            `INSERT INTO oauth_accounts (id, user_id, provider, provider_user_id, provider_email, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
          ).bind(
            crypto.randomUUID(),
            userId,
            rawProvider,
            profile.providerUserId,
            normalizedEmail,
            nowIso
          ),
        ]);
      }
    }

    const session = await createSession(env.DB, userId, request, env.AUTH_PEPPER);

    await writeAuditLog(env.DB, {
      userId,
      event: 'auth.sso.login',
      severity: 'info',
      ipHash,
      userAgent,
      metadata: { provider: rawProvider },
    });

    const isSecure = isHttpsRequest(request);
    return redirectWithStatus(baseOrigin, consumedState.redirect_path, 'ok', undefined, [
      buildSessionCookie(session.token, SESSION_TTL_SECONDS, isSecure),
      buildCsrfCookie(session.csrfToken, isSecure),
    ]);
  } catch (err) {
    await writeAuditLog(env.DB, {
      event: 'auth.sso.failed',
      severity: 'warn',
      ipHash,
      userAgent,
      metadata: {
        provider: rawProvider,
        reason: err instanceof Error ? err.message.slice(0, 120) : 'exchange_failed',
      },
    });
    return redirectWithStatus(baseOrigin, consumedState.redirect_path, 'error', 'exchange_failed');
  }
};

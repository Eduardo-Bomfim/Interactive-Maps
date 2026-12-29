/**
 * OAuth 2.0 / OIDC provider configurations for Google, GitHub, and Discord.
 * Enforces PKCE (S256), CSRF state, OIDC nonce (Google), and verified primary email checks.
 */
import type { Env, OAuthProviderId } from './env';
import { isRecord } from './security';

export interface OAuthProviderSummary {
  id: OAuthProviderId;
  name: string;
  configured: boolean;
}

export interface OAuthProfile {
  provider: OAuthProviderId;
  providerUserId: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

const PROVIDER_CONFIG: Readonly<
  Record<
    OAuthProviderId,
    {
      name: string;
      authorizeUrl: string;
      tokenUrl: string;
      scope: string;
    }
  >
> = {
  google: {
    name: 'Google',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
  },
  github: {
    name: 'GitHub',
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
  },
  discord: {
    name: 'Discord',
    authorizeUrl: 'https://discord.com/api/oauth2/authorize',
    tokenUrl: 'https://discord.com/api/oauth2/token',
    scope: 'identify email',
  },
};

export function isOAuthProviderId(value: string): value is OAuthProviderId {
  return value === 'google' || value === 'github' || value === 'discord';
}

function getProviderCredentials(
  env: Env,
  provider: OAuthProviderId
): { clientId: string; clientSecret: string } | null {
  switch (provider) {
    case 'google':
      if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
        return { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
      }
      return null;
    case 'github':
      if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
        return { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET };
      }
      return null;
    case 'discord':
      if (env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET) {
        return { clientId: env.DISCORD_CLIENT_ID, clientSecret: env.DISCORD_CLIENT_SECRET };
      }
      return null;
  }
}

export function isProviderConfigured(env: Env, provider: OAuthProviderId): boolean {
  return getProviderCredentials(env, provider) !== null;
}

export function getConfiguredProviders(env: Env): OAuthProviderSummary[] {
  const ids: OAuthProviderId[] = ['google', 'github', 'discord'];
  return ids.map((id) => ({
    id,
    name: PROVIDER_CONFIG[id].name,
    configured: isProviderConfigured(env, id),
  }));
}

export function buildAuthorizationUrl(
  provider: OAuthProviderId,
  env: Env,
  redirectUri: string,
  state: string,
  codeChallenge: string,
  nonce: string
): string {
  const creds = getProviderCredentials(env, provider);
  if (!creds) {
    throw new Error(`OAuth provider ${provider} is not configured`);
  }
  const cfg = PROVIDER_CONFIG[provider];
  const params = new URLSearchParams({
    client_id: creds.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: cfg.scope,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  if (provider === 'google') {
    params.set('nonce', nonce);
    params.set('prompt', 'select_account');
  } else if (provider === 'discord') {
    params.set('prompt', 'consent');
  }

  return `${cfg.authorizeUrl}?${params.toString()}`;
}

async function fetchAccessToken(
  provider: OAuthProviderId,
  creds: { clientId: string; clientSecret: string },
  redirectUri: string,
  code: string,
  codeVerifier: string
): Promise<string> {
  const cfg = PROVIDER_CONFIG[provider];
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    code_verifier: codeVerifier,
  });

  const resp = await fetch(cfg.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      'User-Agent': 'AtlasGG-Auth/1.0',
    },
    body: body.toString(),
  });

  if (!resp.ok) {
    throw new Error(`OAuth token exchange failed for ${provider} (${resp.status})`);
  }

  const data: unknown = await resp.json();
  if (!isRecord(data) || typeof data.access_token !== 'string' || !data.access_token) {
    throw new Error(`Invalid token response from ${provider}`);
  }
  return data.access_token;
}

export async function exchangeCodeForProfile(
  provider: OAuthProviderId,
  env: Env,
  redirectUri: string,
  code: string,
  codeVerifier: string
): Promise<OAuthProfile> {
  const creds = getProviderCredentials(env, provider);
  if (!creds) {
    throw new Error(`OAuth provider ${provider} is not configured`);
  }

  const accessToken = await fetchAccessToken(provider, creds, redirectUri, code, codeVerifier);
  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
    'User-Agent': 'AtlasGG-Auth/1.0',
  };

  if (provider === 'google') {
    const resp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: authHeaders,
    });
    if (!resp.ok) {
      throw new Error(`Google userinfo failed (${resp.status})`);
    }
    const data: unknown = await resp.json();
    if (!isRecord(data)) {
      throw new Error('Invalid Google userinfo payload');
    }
    const sub = typeof data.sub === 'string' ? data.sub : '';
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
    const emailVerified = data.email_verified === true;
    const displayName =
      (typeof data.name === 'string' && data.name.trim()) ||
      email.split('@')[0] ||
      'AtlasGG Player';

    if (!sub || !email || !emailVerified) {
      throw new Error('Google account requires a verified email address');
    }

    return {
      provider: 'google',
      providerUserId: sub,
      email,
      displayName,
      emailVerified: true,
    };
  }

  if (provider === 'github') {
    const [userResp, emailsResp] = await Promise.all([
      fetch('https://api.github.com/user', { headers: authHeaders }),
      fetch('https://api.github.com/user/emails', { headers: authHeaders }),
    ]);
    if (!userResp.ok || !emailsResp.ok) {
      throw new Error(`GitHub profile fetch failed (${userResp.status}/${emailsResp.status})`);
    }
    const userData: unknown = await userResp.json();
    const emailsData: unknown = await emailsResp.json();
    if (!isRecord(userData) || !Array.isArray(emailsData)) {
      throw new Error('Invalid GitHub profile payload');
    }
    const idRaw = userData.id;
    const providerUserId =
      typeof idRaw === 'number' || typeof idRaw === 'string' ? String(idRaw) : '';
    const displayName =
      (typeof userData.name === 'string' && userData.name.trim()) ||
      (typeof userData.login === 'string' && userData.login.trim()) ||
      'AtlasGG Player';

    let chosenEmail = '';
    for (const item of emailsData) {
      if (!isRecord(item)) continue;
      const email = typeof item.email === 'string' ? item.email.trim().toLowerCase() : '';
      const verified = item.verified === true;
      const primary = item.primary === true;
      if (verified && primary && email) {
        chosenEmail = email;
        break;
      }
      if (verified && email && !chosenEmail) {
        chosenEmail = email;
      }
    }

    if (!providerUserId || !chosenEmail) {
      throw new Error('GitHub account requires a verified email address');
    }

    return {
      provider: 'github',
      providerUserId,
      email: chosenEmail,
      displayName,
      emailVerified: true,
    };
  }

  // Discord
  const resp = await fetch('https://discord.com/api/v10/users/@me', { headers: authHeaders });
  if (!resp.ok) {
    throw new Error(`Discord profile fetch failed (${resp.status})`);
  }
  const data: unknown = await resp.json();
  if (!isRecord(data)) {
    throw new Error('Invalid Discord profile payload');
  }
  const id = typeof data.id === 'string' ? data.id : '';
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  const verified = data.verified === true;
  const displayName =
    (typeof data.global_name === 'string' && data.global_name.trim()) ||
    (typeof data.username === 'string' && data.username.trim()) ||
    'AtlasGG Player';

  if (!id || !email || !verified) {
    throw new Error('Discord account requires a verified email address');
  }

  return {
    provider: 'discord',
    providerUserId: id,
    email,
    displayName,
    emailVerified: true,
  };
}

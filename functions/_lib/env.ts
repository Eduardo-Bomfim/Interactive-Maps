/**
 * Cloudflare Pages Functions environment bindings & shared auth types.
 * Secrets are injected exclusively via Cloudflare Pages bindings / Wrangler secrets.
 */
export type OAuthProviderId = 'google' | 'github' | 'discord';

export interface Env {
  DB: D1Database;
  AUTH_PEPPER: string;
  APP_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  DISCORD_CLIENT_ID?: string;
  DISCORD_CLIENT_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

export type AppPagesFunction<Params extends string = string> = PagesFunction<Env, Params>;

export function assertCoreEnv(env: Env): boolean {
  return Boolean(env.DB && typeof env.AUTH_PEPPER === 'string' && env.AUTH_PEPPER.length >= 16);
}

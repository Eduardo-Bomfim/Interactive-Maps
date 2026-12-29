/**
 * Parameterized Cloudflare D1 data access layer for AtlasGG Auth & Security.
 * Every SQL statement uses positional `.bind(...)` parameters — zero string interpolation.
 */
import {
  generateRecoveryCodes,
  hmacSha256Hex,
  normalizeRecoveryCode,
  randomTokenBase64Url,
  sha256Hex,
} from './crypto';
import {
  CSRF_COOKIE_NAME,
  parseCookies,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from './security';

export { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };

export type AuditSeverity = 'info' | 'warn' | 'critical';

export interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string | null;
  password_salt: string | null;
  password_algo: string;
  email_verified: number;
  mfa_enabled: number;
  mfa_secret_enc: string | null;
  role: string;
  failed_login_attempts: number;
  locked_until: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  csrf_token: string;
  user_agent: string | null;
  ip_hash: string | null;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  mfaEnabled: boolean;
  hasPassword: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicSession {
  id: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}

export interface AuditLogEntry {
  userId?: string | null;
  event: string;
  severity?: AuditSeverity;
  ipHash?: string | null;
  userAgent?: string | null;
  metadata?: Readonly<Record<string, unknown>>;
}

export interface AuditLogRow {
  id: string;
  event: string;
  severity: string;
  user_agent: string | null;
  metadata_json: string | null;
  created_at: string;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface CreatedSession {
  sessionId: string;
  token: string;
  csrfToken: string;
  expiresAt: string;
}

export interface AuthenticatedContext {
  session: SessionRow;
  user: UserRow;
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    emailVerified: row.email_verified === 1,
    mfaEnabled: row.mfa_enabled === 1,
    hasPassword: Boolean(row.password_hash),
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getUserAgent(request: Request): string | null {
  const ua = request.headers.get('user-agent');
  return ua ? ua.slice(0, 512) : null;
}

/**
 * Privacy-preserving IP pseudonymization using HMAC-SHA256 with AUTH_PEPPER.
 */
export async function hashClientIp(request: Request, pepper: string): Promise<string> {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const rawIp = cfIp || forwarded || 'unknown';
  return hmacSha256Hex(pepper, `ip:${rawIp}`);
}

/**
 * Atomic D1-backed sliding/fixed window rate limiter.
 */
export async function checkRateLimit(
  db: D1Database,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const nextResetAt = nowSec + windowSeconds;

  const row = await db
    .prepare(
      `INSERT INTO rate_limits (bucket_key, count, reset_at)
       VALUES (?1, 1, ?2)
       ON CONFLICT(bucket_key) DO UPDATE SET
         count = CASE WHEN reset_at <= ?3 THEN 1 ELSE count + 1 END,
         reset_at = CASE WHEN reset_at <= ?3 THEN ?2 ELSE reset_at END
       RETURNING count, reset_at`
    )
    .bind(bucketKey, nextResetAt, nowSec)
    .first<{ count: number; reset_at: number }>();

  const count = row?.count ?? 1;
  const resetAt = row?.reset_at ?? nextResetAt;
  const allowed = count <= maxRequests;

  return {
    allowed,
    count,
    remaining: Math.max(0, maxRequests - count),
    resetAt,
    retryAfterSeconds: Math.max(1, resetAt - nowSec),
  };
}

/**
 * Writes an immutable audit log entry into D1. Never throws into caller flow on non-critical logging errors.
 */
export async function writeAuditLog(db: D1Database, entry: AuditLogEntry): Promise<void> {
  try {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const metadataJson = entry.metadata ? JSON.stringify(entry.metadata).slice(0, 4096) : null;
    await db
      .prepare(
        `INSERT INTO audit_logs (id, user_id, event, severity, ip_hash, user_agent, metadata_json, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
      )
      .bind(
        id,
        entry.userId ?? null,
        entry.event.slice(0, 128),
        entry.severity ?? 'info',
        entry.ipHash ?? null,
        entry.userAgent ? entry.userAgent.slice(0, 512) : null,
        metadataJson,
        now
      )
      .run();
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', msg: 'audit_log_write_failed', event: entry.event, error: String(err) }));
  }
}

/**
 * Creates a new opaque session backed by SHA-256 hashed token storage in D1.
 */
export async function createSession(
  db: D1Database,
  userId: string,
  request: Request,
  pepper: string
): Promise<CreatedSession> {
  const sessionId = crypto.randomUUID();
  const token = randomTokenBase64Url(32);
  const tokenHash = await sha256Hex(token);
  const csrfToken = randomTokenBase64Url(32);
  const ipHash = await hashClientIp(request, pepper);
  const userAgent = getUserAgent(request);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + SESSION_TTL_SECONDS * 1000).toISOString();

  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, csrf_token, user_agent, ip_hash, created_at, last_seen_at, expires_at, revoked_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, NULL)`
    )
    .bind(sessionId, userId, tokenHash, csrfToken, userAgent, ipHash, nowIso, nowIso, expiresAt)
    .run();

  return { sessionId, token, csrfToken, expiresAt };
}

interface JoinedSessionUserRow {
  s_id: string;
  s_user_id: string;
  s_token_hash: string;
  s_csrf_token: string;
  s_user_agent: string | null;
  s_ip_hash: string | null;
  s_created_at: string;
  s_last_seen_at: string;
  s_expires_at: string;
  s_revoked_at: string | null;
  u_id: string;
  u_email: string;
  u_display_name: string;
  u_password_hash: string | null;
  u_password_salt: string | null;
  u_password_algo: string;
  u_email_verified: number;
  u_mfa_enabled: number;
  u_mfa_secret_enc: string | null;
  u_role: string;
  u_failed_login_attempts: number;
  u_locked_until: string | null;
  u_created_at: string;
  u_updated_at: string;
}

/**
 * Validates the `atlasgg_session` cookie against D1, checking expiration & revocation.
 */
export async function getAuthenticatedSession(
  db: D1Database,
  request: Request
): Promise<AuthenticatedContext | null> {
  const cookies = parseCookies(request.headers.get('cookie'));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 20 || rawToken.length > 256) {
    return null;
  }

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await db
    .prepare(
      `SELECT
         s.id AS s_id,
         s.user_id AS s_user_id,
         s.token_hash AS s_token_hash,
         s.csrf_token AS s_csrf_token,
         s.user_agent AS s_user_agent,
         s.ip_hash AS s_ip_hash,
         s.created_at AS s_created_at,
         s.last_seen_at AS s_last_seen_at,
         s.expires_at AS s_expires_at,
         s.revoked_at AS s_revoked_at,
         u.id AS u_id,
         u.email AS u_email,
         u.display_name AS u_display_name,
         u.password_hash AS u_password_hash,
         u.password_salt AS u_password_salt,
         u.password_algo AS u_password_algo,
         u.email_verified AS u_email_verified,
         u.mfa_enabled AS u_mfa_enabled,
         u.mfa_secret_enc AS u_mfa_secret_enc,
         u.role AS u_role,
         u.failed_login_attempts AS u_failed_login_attempts,
         u.locked_until AS u_locked_until,
         u.created_at AS u_created_at,
         u.updated_at AS u_updated_at
       FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?1
         AND s.revoked_at IS NULL
         AND s.expires_at > ?2
       LIMIT 1`
    )
    .bind(tokenHash, nowIso)
    .first<JoinedSessionUserRow>();

  if (!row) {
    return null;
  }

  // Throttle last_seen_at writes to at most once per minute
  const lastSeenMs = Date.parse(row.s_last_seen_at);
  if (!Number.isFinite(lastSeenMs) || Date.now() - lastSeenMs > 60_000) {
    await db
      .prepare('UPDATE sessions SET last_seen_at = ?1 WHERE id = ?2')
      .bind(nowIso, row.s_id)
      .run();
  }

  return {
    session: {
      id: row.s_id,
      user_id: row.s_user_id,
      token_hash: row.s_token_hash,
      csrf_token: row.s_csrf_token,
      user_agent: row.s_user_agent,
      ip_hash: row.s_ip_hash,
      created_at: row.s_created_at,
      last_seen_at: row.s_last_seen_at,
      expires_at: row.s_expires_at,
      revoked_at: row.s_revoked_at,
    },
    user: {
      id: row.u_id,
      email: row.u_email,
      display_name: row.u_display_name,
      password_hash: row.u_password_hash,
      password_salt: row.u_password_salt,
      password_algo: row.u_password_algo,
      email_verified: row.u_email_verified,
      mfa_enabled: row.u_mfa_enabled,
      mfa_secret_enc: row.u_mfa_secret_enc,
      role: row.u_role,
      failed_login_attempts: row.u_failed_login_attempts,
      locked_until: row.u_locked_until,
      created_at: row.u_created_at,
      updated_at: row.u_updated_at,
    },
  };
}

export async function revokeSession(db: D1Database, sessionId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await db
    .prepare('UPDATE sessions SET revoked_at = ?1 WHERE id = ?2 AND revoked_at IS NULL')
    .bind(nowIso, sessionId)
    .run();
}

export async function revokeAllUserSessions(db: D1Database, userId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await db
    .prepare('UPDATE sessions SET revoked_at = ?1 WHERE user_id = ?2 AND revoked_at IS NULL')
    .bind(nowIso, userId)
    .run();
}

/**
 * Replaces unused recovery codes for a user with freshly generated, HMAC-hashed codes.
 * Plaintext codes are returned once and never stored in plaintext.
 */
export async function generateAndStoreRecoveryCodes(
  db: D1Database,
  userId: string,
  pepper: string,
  count = 10
): Promise<string[]> {
  const plainCodes = generateRecoveryCodes(count);
  const nowIso = new Date().toISOString();

  const statements: D1PreparedStatement[] = [
    db.prepare('DELETE FROM recovery_codes WHERE user_id = ?1').bind(userId),
  ];

  for (const code of plainCodes) {
    const normalized = normalizeRecoveryCode(code);
    const codeHash = await hmacSha256Hex(pepper, `recovery:${userId}:${normalized}`);
    statements.push(
      db
        .prepare(
          `INSERT INTO recovery_codes (id, user_id, code_hash, created_at, used_at)
           VALUES (?1, ?2, ?3, ?4, NULL)`
        )
        .bind(crypto.randomUUID(), userId, codeHash, nowIso)
    );
  }

  await db.batch(statements);
  return plainCodes;
}

/**
 * Atomically consumes a single-use backup recovery code.
 */
export async function consumeRecoveryCode(
  db: D1Database,
  userId: string,
  rawCode: string,
  pepper: string
): Promise<boolean> {
  const normalized = normalizeRecoveryCode(rawCode);
  if (normalized.length < 8) {
    return false;
  }
  const codeHash = await hmacSha256Hex(pepper, `recovery:${userId}:${normalized}`);
  const nowIso = new Date().toISOString();
  const result = await db
    .prepare(
      `UPDATE recovery_codes
       SET used_at = ?1
       WHERE user_id = ?2 AND code_hash = ?3 AND used_at IS NULL`
    )
    .bind(nowIso, userId, codeHash)
    .run();
  return (result.meta.changes ?? 0) > 0;
}

export async function recordFailedLoginAttempt(
  db: D1Database,
  userId: string,
  currentAttempts: number,
  maxAttempts = 5,
  lockMinutes = 15
): Promise<{ lockedUntil: string | null; attempts: number }> {
  const nextAttempts = currentAttempts + 1;
  const lockedUntil =
    nextAttempts >= maxAttempts
      ? new Date(Date.now() + lockMinutes * 60 * 1000).toISOString()
      : null;
  const nowIso = new Date().toISOString();
  await db
    .prepare(
      `UPDATE users
       SET failed_login_attempts = ?1, locked_until = ?2, updated_at = ?3
       WHERE id = ?4`
    )
    .bind(nextAttempts, lockedUntil, nowIso, userId)
    .run();
  return { lockedUntil, attempts: nextAttempts };
}

export async function resetFailedLoginAttempts(db: D1Database, userId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  await db
    .prepare(
      `UPDATE users
       SET failed_login_attempts = 0, locked_until = NULL, updated_at = ?1
       WHERE id = ?2`
    )
    .bind(nowIso, userId)
    .run();
}

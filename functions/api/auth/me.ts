/**
 * GET /api/auth/me
 * Returns authenticated user profile, active sessions, recent 25 audit logs,
 * configured SSO providers, and MFA status. Returns 401 for guests.
 */
import {
  type AuditLogRow,
  getAuthenticatedSession,
  type PublicSession,
  toPublicUser,
} from '../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../_lib/env';
import { getConfiguredProviders } from '../../_lib/oauth';
import { errorResponse, jsonResponse } from '../../_lib/security';

interface ActiveSessionListRow {
  id: string;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
}

interface LinkedOAuthRow {
  provider: string;
  provider_email: string | null;
  created_at: string;
}

export const onRequestGet: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const auth = await getAuthenticatedSession(env.DB, request);
  if (!auth) {
    return errorResponse('UNAUTHORIZED', 'Authentication required.', 401);
  }

  const nowIso = new Date().toISOString();

  const [sessionsRes, auditRes, oauthRes, unusedCodesRow] = await Promise.all([
    env.DB.prepare(
      `SELECT id, user_agent, created_at, last_seen_at, expires_at
       FROM sessions
       WHERE user_id = ?1 AND revoked_at IS NULL AND expires_at > ?2
       ORDER BY last_seen_at DESC
       LIMIT 20`
    )
      .bind(auth.user.id, nowIso)
      .all<ActiveSessionListRow>(),
    env.DB.prepare(
      `SELECT id, event, severity, user_agent, metadata_json, created_at
       FROM audit_logs
       WHERE user_id = ?1
       ORDER BY created_at DESC
       LIMIT 25`
    )
      .bind(auth.user.id)
      .all<AuditLogRow>(),
    env.DB.prepare(
      `SELECT provider, provider_email, created_at
       FROM oauth_accounts
       WHERE user_id = ?1
       ORDER BY created_at ASC`
    )
      .bind(auth.user.id)
      .all<LinkedOAuthRow>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS remaining
       FROM recovery_codes
       WHERE user_id = ?1 AND used_at IS NULL`
    )
      .bind(auth.user.id)
      .first<{ remaining: number }>(),
  ]);

  const sessions: PublicSession[] = (sessionsRes.results ?? []).map((row) => ({
    id: row.id,
    userAgent: row.user_agent,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
    expiresAt: row.expires_at,
    current: row.id === auth.session.id,
  }));

  const auditLogs = (auditRes.results ?? []).map((row) => ({
    id: row.id,
    event: row.event,
    severity: row.severity,
    userAgent: row.user_agent,
    metadata: row.metadata_json ? (JSON.parse(row.metadata_json) as unknown) : null,
    createdAt: row.created_at,
  }));

  const linkedProviders = (oauthRes.results ?? []).map((row) => ({
    provider: row.provider,
    email: row.provider_email,
    linkedAt: row.created_at,
  }));

  return jsonResponse({
    user: toPublicUser(auth.user),
    mfa: {
      enabled: auth.user.mfa_enabled === 1,
      recoveryCodesRemaining: unusedCodesRow?.remaining ?? 0,
    },
    sessions,
    auditLogs,
    linkedProviders,
    ssoProviders: getConfiguredProviders(env),
  });
};

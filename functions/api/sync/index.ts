/**
 * GET / PUT /api/sync
 * Cloud save/progress sync strictly scoped to the authenticated session's `user_id` (zero IDOR).
 * PUT requires CSRF validation, enforces 512 KB max JSON payload, and increments `version`.
 */
import {
  checkRateLimit,
  getAuthenticatedSession,
  getUserAgent,
  hashClientIp,
  writeAuditLog,
} from '../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../_lib/env';
import {
  errorResponse,
  isRecord,
  jsonResponse,
  readJsonBody,
  validateCsrfAndOrigin,
} from '../../_lib/security';

const MAX_SYNC_PAYLOAD_BYTES = 512 * 1024; // 512 KB

interface SyncRow {
  payload_json: string;
  version: number;
  updated_at: string;
}

export const onRequestGet: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Sync service is not configured.', 503);
  }

  const auth = await getAuthenticatedSession(env.DB, request);
  if (!auth) {
    return errorResponse('UNAUTHORIZED', 'Authentication required.', 401);
  }

  const row = await env.DB.prepare(
    `SELECT payload_json, version, updated_at
     FROM user_sync_data
     WHERE user_id = ?1
     LIMIT 1`
  )
    .bind(auth.user.id)
    .first<SyncRow>();

  if (!row) {
    return jsonResponse({ data: null, version: 0, updatedAt: null });
  }

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(row.payload_json) as unknown;
  } catch {
    parsed = null;
  }

  return jsonResponse({
    data: parsed,
    version: row.version,
    updatedAt: row.updated_at,
  });
};

export const onRequestPut: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Sync service is not configured.', 503);
  }

  const csrf = validateCsrfAndOrigin(request, undefined, env.APP_ORIGIN);
  if (!csrf.valid) {
    return errorResponse('CSRF_INVALID', 'Invalid or missing CSRF token.', 403);
  }

  const auth = await getAuthenticatedSession(env.DB, request);
  if (!auth) {
    return errorResponse('UNAUTHORIZED', 'Authentication required.', 401);
  }

  const limit = await checkRateLimit(env.DB, `sync-put:user:${auth.user.id}`, 60, 60 * 5);
  if (!limit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many sync updates. Please slow down.', 429, {
      'Retry-After': String(limit.retryAfterSeconds),
    });
  }

  const bodyResult = await readJsonBody(request, MAX_SYNC_PAYLOAD_BYTES);
  if (!bodyResult.ok) {
    return errorResponse(
      bodyResult.error,
      bodyResult.error === 'PAYLOAD_TOO_LARGE'
        ? 'Sync payload exceeds the 512 KB limit.'
        : 'Invalid JSON payload.',
      bodyResult.error === 'PAYLOAD_TOO_LARGE' ? 413 : 400
    );
  }

  if (!isRecord(bodyResult.data)) {
    return errorResponse('INVALID_PAYLOAD', 'Sync payload must be a JSON object.', 400);
  }

  // Strictly bind user_id from authenticated session — ignore any client-supplied user identifier
  const payloadToStore = 'data' in bodyResult.data && isRecord(bodyResult.data.data)
    ? bodyResult.data.data
    : bodyResult.data;

  const serialized = JSON.stringify(payloadToStore);
  if (new TextEncoder().encode(serialized).byteLength > MAX_SYNC_PAYLOAD_BYTES) {
    return errorResponse('PAYLOAD_TOO_LARGE', 'Sync payload exceeds the 512 KB limit.', 413);
  }

  const nowIso = new Date().toISOString();
  const updated = await env.DB.prepare(
    `INSERT INTO user_sync_data (user_id, payload_json, version, updated_at)
     VALUES (?1, ?2, 1, ?3)
     ON CONFLICT(user_id) DO UPDATE SET
       payload_json = excluded.payload_json,
       version = user_sync_data.version + 1,
       updated_at = excluded.updated_at
     RETURNING version, updated_at`
  )
    .bind(auth.user.id, serialized, nowIso)
    .first<{ version: number; updated_at: string }>();

  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  await writeAuditLog(env.DB, {
    userId: auth.user.id,
    event: 'sync.updated',
    severity: 'info',
    ipHash,
    userAgent: getUserAgent(request),
    metadata: { version: updated?.version ?? 1, bytes: bodyResult.byteLength },
  });

  return jsonResponse({
    ok: true,
    version: updated?.version ?? 1,
    updatedAt: updated?.updated_at ?? nowIso,
  });
};

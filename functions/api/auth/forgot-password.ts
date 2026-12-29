/**
 * POST /api/auth/forgot-password
 * Anti-enumeration password reset trigger: ALWAYS returns 200 generic message.
 * Stores SHA-256 hash of a 256-bit CSPRNG token (30 min TTL) and sends via Resend if configured.
 */
import { randomTokenBase64Url, sha256Hex } from '../../_lib/crypto';
import {
  checkRateLimit,
  getUserAgent,
  hashClientIp,
  writeAuditLog,
} from '../../_lib/d1';
import { assertCoreEnv, type AppPagesFunction } from '../../_lib/env';
import {
  errorResponse,
  isRecord,
  isValidEmail,
  jsonResponse,
  normalizeEmail,
  readJsonBody,
  validateCsrfAndOrigin,
} from '../../_lib/security';

const RESET_TTL_MINUTES = 30;
const GENERIC_MESSAGE = 'If an account matches that email, a password reset link has been sent.';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendResetEmailViaResend(
  apiKey: string,
  from: string,
  to: string,
  displayName: string,
  resetUrl: string
): Promise<boolean> {
  const safeName = escapeHtml(displayName);
  const safeUrl = escapeHtml(resetUrl);
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: 'AtlasGG — Password Reset Request',
      text: [
        `Hello ${displayName},`,
        '',
        'A password reset was requested for your AtlasGG account.',
        `Reset your password (valid for ${RESET_TTL_MINUTES} minutes):`,
        resetUrl,
        '',
        'If you did not request this, you can safely ignore this email.',
      ].join('\n'),
      html: `<p>Hello ${safeName},</p><p>A password reset was requested for your AtlasGG account.</p><p><a href="${safeUrl}">Reset your password</a> (valid for ${RESET_TTL_MINUTES} minutes).</p><p>If you did not request this, you can safely ignore this email.</p>`,
    }),
  });
  return resp.ok;
}

export const onRequestPost: AppPagesFunction = async ({ request, env }) => {
  if (!assertCoreEnv(env)) {
    return errorResponse('SERVICE_UNAVAILABLE', 'Authentication service is not configured.', 503);
  }

  const csrf = validateCsrfAndOrigin(request, undefined, env.APP_ORIGIN);
  if (!csrf.valid) {
    return errorResponse('CSRF_INVALID', 'Invalid or missing CSRF token.', 403);
  }

  const ipHash = await hashClientIp(request, env.AUTH_PEPPER);
  const ipLimit = await checkRateLimit(env.DB, `forgot:ip:${ipHash}`, 10, 60 * 15);
  if (!ipLimit.allowed) {
    return errorResponse('RATE_LIMITED', 'Too many reset requests. Please try again later.', 429, {
      'Retry-After': String(ipLimit.retryAfterSeconds),
    });
  }

  const bodyResult = await readJsonBody(request, 4 * 1024);
  if (!bodyResult.ok || !isRecord(bodyResult.data)) {
    return jsonResponse({ ok: true, message: GENERIC_MESSAGE }, 200);
  }

  const rawEmail = typeof bodyResult.data.email === 'string' ? bodyResult.data.email : '';
  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return jsonResponse({ ok: true, message: GENERIC_MESSAGE }, 200);
  }

  const emailHash = await sha256Hex(email);
  const emailLimit = await checkRateLimit(env.DB, `forgot:email:${emailHash}`, 5, 60 * 15);
  if (!emailLimit.allowed) {
    return jsonResponse({ ok: true, message: GENERIC_MESSAGE }, 200);
  }

  const user = await env.DB.prepare(
    'SELECT id, email, display_name FROM users WHERE email = ?1 LIMIT 1'
  )
    .bind(email)
    .first<{ id: string; email: string; display_name: string }>();

  const userAgent = getUserAgent(request);

  if (user) {
    const rawToken = randomTokenBase64Url(32); // 256 bits entropy
    const tokenHash = await sha256Hex(rawToken);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + RESET_TTL_MINUTES * 60 * 1000).toISOString();

    await env.DB.batch([
      env.DB.prepare(
        'UPDATE password_reset_tokens SET used_at = ?1 WHERE user_id = ?2 AND used_at IS NULL'
      ).bind(nowIso, user.id),
      env.DB.prepare(
        `INSERT INTO password_reset_tokens (token_hash, user_id, created_at, expires_at, used_at)
         VALUES (?1, ?2, ?3, ?4, NULL)`
      ).bind(tokenHash, user.id, nowIso, expiresAt),
    ]);

    let emailSent = false;
    if (env.RESEND_API_KEY) {
      const baseOrigin = env.APP_ORIGIN || new URL(request.url).origin;
      const resetUrl = `${baseOrigin.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const fromAddress = env.EMAIL_FROM || 'AtlasGG Security <noreply@atlasgg.dev>';
      try {
        emailSent = await sendResetEmailViaResend(
          env.RESEND_API_KEY,
          fromAddress,
          user.email,
          user.display_name,
          resetUrl
        );
      } catch {
        emailSent = false;
      }
    }

    await writeAuditLog(env.DB, {
      userId: user.id,
      event: 'auth.password_reset.requested',
      severity: 'info',
      ipHash,
      userAgent,
      metadata: { emailDispatched: emailSent },
    });
  } else {
    await writeAuditLog(env.DB, {
      event: 'auth.password_reset.unknown_email',
      severity: 'info',
      ipHash,
      userAgent,
      metadata: { emailHash },
    });
  }

  return jsonResponse({ ok: true, message: GENERIC_MESSAGE }, 200);
};

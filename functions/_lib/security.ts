/**
 * Security policy, validation, cookie, CSRF, header, and HTTP response helpers for AtlasGG.
 * Aligned with OWASP ASVS L2 and NIST SP 800-63B.
 */
import { timingSafeEqualStr } from './crypto';

export const SESSION_COOKIE_NAME = 'atlasgg_session';
export const CSRF_COOKIE_NAME = 'atlasgg_csrf';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const COMMON_PASSWORD_DENYLIST = new Set<string>([
  '123456789012',
  '1234567890123',
  '12345678901234',
  'password1234',
  'password12345',
  'password123456',
  'password!123',
  'qwerty123456',
  'qwertyuiop12',
  'letmein12345',
  'welcome12345',
  'iloveyou1234',
  'administrator',
  'admin1234567',
  'changeme1234',
  'senhasegura1',
  'minhasenha123',
  'atlasgg12345',
  'gta3liberty1',
  'libertycity1',
  'rockstar1234',
  '000000000000',
  '111111111111',
  'aaaaaaaaaaaa',
  'correcthorse',
  'trustno11234',
  'football1234',
  'monkey123456',
  'dragon123456',
  'master123456',
  'sunshine1234',
  'princess1234',
  'superman1234',
]);

export interface PasswordPolicyResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  reasons: string[];
}

/**
 * Validates passwords according to NIST SP 800-63B guidance:
 * length 12-128, denylist check, no email inclusion, and diversity scoring.
 */
export function validatePasswordPolicy(password: string, email?: string): PasswordPolicyResult {
  const reasons: string[] = [];

  if (typeof password !== 'string') {
    return { valid: false, score: 0, reasons: ['Password must be a string.'] };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    reasons.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`);
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    reasons.push(`Password must be at most ${PASSWORD_MAX_LENGTH} characters long.`);
  }

  const lower = password.toLowerCase();
  const compact = lower.replace(/[\s_\-.]/g, '');

  if (COMMON_PASSWORD_DENYLIST.has(lower) || COMMON_PASSWORD_DENYLIST.has(compact)) {
    reasons.push('Password is too common and appears in breach denylists.');
  }

  if (/^(.)\1{5,}$/.test(password)) {
    reasons.push('Password cannot consist of repeated characters.');
  }

  if (email) {
    const normEmail = normalizeEmail(email);
    const localPart = normEmail.split('@')[0] ?? '';
    if (normEmail.length >= 3 && lower.includes(normEmail)) {
      reasons.push('Password cannot contain your email address.');
    } else if (localPart.length >= 3 && lower.includes(localPart)) {
      reasons.push('Password cannot contain your email username.');
    }
  }

  // Score 0..4 based on length + character variety + passphrase length
  let rawScore = 0;
  if (password.length >= 12) rawScore += 1;
  if (password.length >= 16) rawScore += 1;
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ].filter(Boolean).length;
  if (classes >= 2) rawScore += 1;
  if (classes >= 3 || password.length >= 20) rawScore += 1;

  const valid = reasons.length === 0;
  const clampedScore = (valid ? Math.min(4, Math.max(1, rawScore)) : Math.min(2, rawScore)) as
    | 0
    | 1
    | 2
    | 3
    | 4;

  return { valid, score: clampedScore, reasons };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (normalized.length < 5 || normalized.length > 254) {
    return false;
  }
  const atIdx = normalized.indexOf('@');
  if (atIdx <= 0 || atIdx !== normalized.lastIndexOf('@') || atIdx > 64) {
    return false;
  }
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
    normalized
  );
}

function stripControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      out += value[i] ?? '';
    }
  }
  return out;
}

export function sanitizeDisplayName(name: string): string {
  const cleaned = stripControlChars(name).replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, 60);
}

/**
 * Prevents open-redirect vulnerabilities: allows only single-slash relative paths.
 */
export function sanitizeRedirectPath(path: string | null | undefined, fallback = '/map/gta3-de'): string {
  if (!path || typeof path !== 'string') {
    return fallback;
  }
  const trimmed = path.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('\r') ||
    trimmed.includes('\n') ||
    trimmed.length > 256
  ) {
    return fallback;
  }
  // Reject control characters or embedded schemes before first query/hash
  const pathPart = trimmed.split(/[?#]/)[0] ?? '';
  if (pathPart.includes(':')) {
    return fallback;
  }
  return trimmed;
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    const rawVal = pair.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function isHttpsRequest(request: Request): boolean {
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return true;
  }
}

export function buildSessionCookie(token: string, maxAgeSec: number, isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildCsrfCookie(token: string, isSecure: boolean): string {
  const parts = [
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'SameSite=Lax',
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function clearCookie(name: string, isSecure: boolean): string {
  const parts = [
    `${name}=`,
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'SameSite=Lax',
  ];
  if (name === SESSION_COOKIE_NAME) {
    parts.push('HttpOnly');
  }
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function getAllowedOrigins(request: Request, appOrigin?: string): Set<string> {
  const origins = new Set<string>();
  try {
    origins.add(new URL(request.url).origin);
  } catch {
    // ignore malformed URL
  }
  if (appOrigin) {
    try {
      origins.add(new URL(appOrigin).origin);
    } catch {
      // ignore invalid configured origin
    }
  }
  return origins;
}

export interface CsrfValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates double-submit CSRF token (`x-csrf-token` header vs `atlasgg_csrf` cookie)
 * AND enforces same-origin when `Origin` header is present.
 */
export function validateCsrfAndOrigin(
  request: Request,
  expectedCookieCsrf?: string,
  appOrigin?: string
): CsrfValidationResult {
  const originHeader = request.headers.get('origin');
  if (originHeader) {
    const allowed = getAllowedOrigins(request, appOrigin);
    if (!allowed.has(originHeader)) {
      return { valid: false, reason: 'ORIGIN_MISMATCH' };
    }
  }

  const headerToken = request.headers.get('x-csrf-token')?.trim() ?? '';
  const cookies = parseCookies(request.headers.get('cookie'));
  const cookieToken = expectedCookieCsrf ?? cookies[CSRF_COOKIE_NAME] ?? '';

  if (headerToken.length < 16 || cookieToken.length < 16) {
    return { valid: false, reason: 'CSRF_TOKEN_MISSING' };
  }

  if (!timingSafeEqualStr(headerToken, cookieToken)) {
    return { valid: false, reason: 'CSRF_TOKEN_MISMATCH' };
  }

  return { valid: true };
}

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: https://static.wikia.nocookie.net https://*.fandom.com",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self' https://accounts.google.com https://github.com https://discord.com",
  ].join('; '),
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export function applySecurityHeaders(headers: Headers): void {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders?: Headers | Readonly<Record<string, string>> | Array<readonly [string, string]>
): Response {
  const headers = new Headers();
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  if (extraHeaders) {
    if (extraHeaders instanceof Headers) {
      extraHeaders.forEach((value, key) => {
        headers.append(key, value);
      });
    } else if (Array.isArray(extraHeaders)) {
      for (const [key, value] of extraHeaders) {
        headers.append(key, value);
      }
    } else {
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.set(key, value);
      }
    }
  }
  applySecurityHeaders(headers);
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorResponse(
  code: string,
  message: string,
  status: number,
  extraHeaders?: Headers | Readonly<Record<string, string>> | Array<readonly [string, string]>
): Response {
  return jsonResponse({ error: code, message }, status, extraHeaders);
}

export type ReadJsonResult =
  | { ok: true; data: unknown; byteLength: number }
  | { ok: false; error: 'PAYLOAD_TOO_LARGE' | 'INVALID_JSON' };

/**
 * Safely reads a JSON request body with a hard byte limit to avoid unbounded buffering.
 */
export async function readJsonBody(request: Request, maxBytes = 16 * 1024): Promise<ReadJsonResult> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, error: 'PAYLOAD_TOO_LARGE' };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: false, error: 'INVALID_JSON' };
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { ok: false, error: 'PAYLOAD_TOO_LARGE' };
      }
      chunks.push(value);
    }
  }

  if (total === 0) {
    return { ok: false, error: 'INVALID_JSON' };
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder().decode(combined);
    const data: unknown = JSON.parse(text);
    return { ok: true, data, byteLength: total };
  } catch {
    return { ok: false, error: 'INVALID_JSON' };
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

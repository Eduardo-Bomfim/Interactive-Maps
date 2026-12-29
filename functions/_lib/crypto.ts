/**
 * Pure Web Crypto cryptographic primitives for AtlasGG.
 * Works identically in Cloudflare Workers runtime and Node.js 22/24 (Vitest).
 *
 * CRITICAL Workers constraint:
 * PBKDF2 supports at most 100,000 iterations in the Cloudflare Workers runtime.
 * We compensate with per-user 16-byte CSPRNG salt + HMAC-SHA256 server pepper (AUTH_PEPPER)
 * and constant-time comparison.
 */

export const PBKDF2_ITERATIONS = 100_000;
export const PASSWORD_ALGO = 'pbkdf2-sha256-100k-pepper';
export const PASSWORD_SALT_BYTES = 16;
export const PASSWORD_HASH_BITS = 256;

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
// 32 unambiguous uppercase alphanumeric characters (excludes 0, O, 1, I) -> zero modulo bias
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const TOTP_PERIOD_SECONDS = 30;
const TOTP_DIGITS = 6;
const AES_GCM_VERSION = 'v1';
const AES_GCM_IV_BYTES = 12;
const HKDF_SALT_LABEL = 'atlasgg-hkdf-salt-v1';
const HKDF_INFO_LABEL = 'atlasgg-mfa-aes-256-gcm-v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] ?? 0;
    out += b.toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    const pair = hex.slice(i * 2, i * 2 + 2);
    bytes[i] = Number.parseInt(pair, 16);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array | null {
  if (input.length === 0 || !/^[A-Za-z0-9\-_]+$/.test(input)) {
    return null;
  }
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLength);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function randomBytes(byteLength: number): Uint8Array {
  if (!Number.isInteger(byteLength) || byteLength <= 0 || byteLength > 1024) {
    throw new RangeError('byteLength must be an integer between 1 and 1024');
  }
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return buf;
}

export function randomBytesHex(byteLength: number): string {
  return bytesToHex(randomBytes(byteLength));
}

export function randomTokenBase64Url(byteLength: number): string {
  return bytesToBase64Url(randomBytes(byteLength));
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(encoder.encode(input)));
  return bytesToHex(new Uint8Array(digest));
}

export async function sha256Base64Url(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(encoder.encode(input)));
  return bytesToBase64Url(new Uint8Array(digest));
}

async function hmacSha256Bytes(key: string, data: string): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(encoder.encode(key)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, toArrayBuffer(encoder.encode(data)));
  return new Uint8Array(sig);
}

export async function hmacSha256Hex(key: string, data: string): Promise<string> {
  return bytesToHex(await hmacSha256Bytes(key, data));
}

/**
 * Constant-time UTF-8 string comparison.
 * Avoids early return on length or character mismatch.
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

export interface PasswordHashResult {
  hash: string;
  salt: string;
  algo: typeof PASSWORD_ALGO;
}

/**
 * Hashes a password using HMAC-SHA256(pepper, password) -> PBKDF2-SHA256 (100,000 iterations).
 */
export async function hashPassword(password: string, pepper: string): Promise<PasswordHashResult> {
  if (!pepper || pepper.length < 16) {
    throw new Error('AUTH_PEPPER must be configured with at least 16 characters');
  }
  const saltBytes = randomBytes(PASSWORD_SALT_BYTES);
  const peppered = await hmacSha256Bytes(pepper, password);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(peppered),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toArrayBuffer(saltBytes),
      iterations: PBKDF2_ITERATIONS,
    },
    keyMaterial,
    PASSWORD_HASH_BITS
  );

  return {
    hash: bytesToHex(new Uint8Array(derivedBits)),
    salt: bytesToHex(saltBytes),
    algo: PASSWORD_ALGO,
  };
}

/**
 * Verifies a password against a stored PBKDF2-SHA256-100k-pepper hash in constant time.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
  storedSaltHex: string,
  pepper: string
): Promise<boolean> {
  if (!pepper || pepper.length < 16 || !storedHash || !storedSaltHex) {
    return false;
  }
  const saltBytes = hexToBytes(storedSaltHex);
  if (!saltBytes || saltBytes.length !== PASSWORD_SALT_BYTES) {
    return false;
  }
  const peppered = await hmacSha256Bytes(pepper, password);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(peppered),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: toArrayBuffer(saltBytes),
      iterations: PBKDF2_ITERATIONS,
    },
    keyMaterial,
    PASSWORD_HASH_BITS
  );
  const candidateHash = bytesToHex(new Uint8Array(derivedBits));
  return timingSafeEqualStr(candidateHash, storedHash.toLowerCase());
}

async function deriveAesGcmKey(pepper: string): Promise<CryptoKey> {
  if (!pepper || pepper.length < 16) {
    throw new Error('AUTH_PEPPER must be configured with at least 16 characters');
  }
  const baseKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(encoder.encode(pepper)),
    'HKDF',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(encoder.encode(HKDF_SALT_LABEL)),
      info: toArrayBuffer(encoder.encode(HKDF_INFO_LABEL)),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts sensitive secrets (e.g., TOTP seed) with AES-GCM-256 using an HKDF-derived key.
 * Format: `v1:<iv_base64url>:<ciphertext_with_tag_base64url>`.
 */
export async function encryptSecret(plaintext: string, pepper: string): Promise<string> {
  const key = await deriveAesGcmKey(pepper);
  const iv = randomBytes(AES_GCM_IV_BYTES);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(encoder.encode(plaintext))
  );
  return `${AES_GCM_VERSION}:${bytesToBase64Url(iv)}:${bytesToBase64Url(new Uint8Array(ciphertext))}`;
}

/**
 * Decrypts secrets encrypted by `encryptSecret`. Fails closed on tampering or wrong key.
 */
export async function decryptSecret(encoded: string, pepper: string): Promise<string> {
  const parts = encoded.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted secret format');
  }
  const version = parts[0];
  const ivB64 = parts[1];
  const ctB64 = parts[2];
  if (version !== AES_GCM_VERSION || !ivB64 || !ctB64) {
    throw new Error('Unsupported encrypted secret version');
  }
  const iv = base64UrlToBytes(ivB64);
  const ct = base64UrlToBytes(ctB64);
  if (!iv || iv.length !== AES_GCM_IV_BYTES || !ct || ct.length < 16) {
    throw new Error('Malformed encrypted secret payload');
  }
  const key = await deriveAesGcmKey(pepper);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ct)
  );
  return decoder.decode(plainBuf);
}

/**
 * RFC 4648 Base32 encoding without padding.
 */
export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | (bytes[i] ?? 0);
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31] ?? '';
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31] ?? '';
  }
  return output;
}

/**
 * RFC 4648 Base32 decoding (ignores whitespace and optional padding).
 */
export function base32Decode(input: string): Uint8Array {
  const cleaned = input.toUpperCase().replace(/[\s=-]+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i] ?? '';
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error('Invalid Base32 character in TOTP secret');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateTotpSecretBase32(byteLength = 20): string {
  return base32Encode(randomBytes(byteLength));
}

/**
 * RFC 4226 / RFC 6238 HOTP/TOTP code generator (HMAC-SHA1, 6 digits).
 */
export async function computeTotpCode(secretBase32: string, counter: number): Promise<string> {
  if (!Number.isInteger(counter) || counter < 0) {
    throw new RangeError('TOTP counter must be a non-negative integer');
  }
  const secretBytes = base32Decode(secretBase32);
  const counterBytes = new Uint8Array(8);
  let remaining = BigInt(counter);
  for (let i = 7; i >= 0; i--) {
    counterBytes[i] = Number(remaining & 0xffn);
    remaining >>= 8n;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(secretBytes),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, toArrayBuffer(counterBytes))
  );
  const offset = (mac[mac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((mac[offset] ?? 0) & 0x7f) << 24) |
    (((mac[offset + 1] ?? 0) & 0xff) << 16) |
    (((mac[offset + 2] ?? 0) & 0xff) << 8) |
    ((mac[offset + 3] ?? 0) & 0xff);
  const otp = binary % 10 ** TOTP_DIGITS;
  return otp.toString().padStart(TOTP_DIGITS, '0');
}

/**
 * Verifies a 6-digit TOTP token against a Base32 secret with configurable ±window clock skew.
 */
export async function verifyTotpCode(
  secretBase32: string,
  code: string,
  window = 1,
  nowMs = Date.now()
): Promise<boolean> {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) {
    return false;
  }
  const safeWindow = Math.max(0, Math.min(3, Math.floor(window)));
  const currentCounter = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
  let matched = false;
  for (let step = -safeWindow; step <= safeWindow; step++) {
    const counter = currentCounter + step;
    if (counter < 0) continue;
    const expected = await computeTotpCode(secretBase32, counter);
    if (timingSafeEqualStr(normalized, expected)) {
      matched = true;
    }
  }
  return matched;
}

export function buildOtpAuthUri(
  secretBase32: string,
  email: string,
  issuer = 'AtlasGG'
): string {
  const safeIssuer = issuer.replace(/[:\r\n]/g, '').trim() || 'AtlasGG';
  const label = `${encodeURIComponent(safeIssuer)}:${encodeURIComponent(email)}`;
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer: safeIssuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export interface PkcePair {
  codeVerifier: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
}

/**
 * Generates an RFC 7636 PKCE pair using S256 challenge.
 */
export async function generatePkcePair(): Promise<PkcePair> {
  const codeVerifier = randomTokenBase64Url(32);
  const codeChallenge = await sha256Base64Url(codeVerifier);
  return {
    codeVerifier,
    codeChallenge,
    codeChallengeMethod: 'S256',
  };
}

/**
 * Generates human-friendly single-use backup recovery codes (`XXXX-XXXX`).
 */
export function generateRecoveryCodes(count = 10): string[] {
  const safeCount = Math.max(1, Math.min(20, Math.floor(count)));
  const codes = new Set<string>();
  while (codes.size < safeCount) {
    const raw = randomBytes(8);
    let chars = '';
    for (let i = 0; i < 8; i++) {
      // 32 symbols = exact bitmask 0x1f -> zero modulo bias
      chars += RECOVERY_ALPHABET[(raw[i] ?? 0) & 0x1f] ?? '2';
    }
    codes.add(`${chars.slice(0, 4)}-${chars.slice(4, 8)}`);
  }
  return Array.from(codes);
}

export function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

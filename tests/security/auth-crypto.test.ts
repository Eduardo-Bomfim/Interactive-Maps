import { describe, expect, it } from 'vitest';
import {
  base32Encode,
  buildOtpAuthUri,
  computeTotpCode,
  decryptSecret,
  encryptSecret,
  generatePkcePair,
  generateRecoveryCodes,
  generateTotpSecretBase32,
  hashPassword,
  normalizeRecoveryCode,
  PBKDF2_ITERATIONS,
  PASSWORD_ALGO,
  sha256Base64Url,
  timingSafeEqualStr,
  verifyPassword,
  verifyTotpCode,
} from '../../functions/_lib/crypto';
import {
  buildCsrfCookie,
  buildSessionCookie,
  clearCookie,
  CSRF_COOKIE_NAME,
  isValidEmail,
  normalizeEmail,
  sanitizeDisplayName,
  sanitizeRedirectPath,
  SECURITY_HEADERS,
  SESSION_COOKIE_NAME,
  validateCsrfAndOrigin,
  validatePasswordPolicy,
} from '../../functions/_lib/security';

const TEST_PEPPER = 'atlasgg-test-pepper-material-with-high-entropy-0123456789';
const OTHER_PEPPER = 'atlasgg-different-pepper-material-entropy-9876543210';

describe('Password Hashing (PBKDF2-SHA256-100k + HMAC Pepper)', () => {
  it('uses exact Workers-safe 100,000 PBKDF2 iterations', () => {
    expect(PBKDF2_ITERATIONS).toBe(100_000);
    expect(PASSWORD_ALGO).toBe('pbkdf2-sha256-100k-pepper');
  });

  it('hashes and verifies a valid password with unique CSPRNG salts', async () => {
    const pass = 'Liberty-City-Bridge-2026!';
    const first = await hashPassword(pass, TEST_PEPPER);
    const second = await hashPassword(pass, TEST_PEPPER);

    expect(first.salt).toHaveLength(32); // 16 bytes hex
    expect(first.hash).toHaveLength(64); // 256 bits hex
    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
    expect(await verifyPassword(pass, first.hash, first.salt, TEST_PEPPER)).toBe(true);
    expect(await verifyPassword(pass, second.hash, second.salt, TEST_PEPPER)).toBe(true);
  });

  it('rejects wrong password, wrong pepper, and malformed salts', async () => {
    const hashed = await hashPassword('Correct-Horse-Battery-99', TEST_PEPPER);

    expect(await verifyPassword('Wrong-Password-Value-99', hashed.hash, hashed.salt, TEST_PEPPER)).toBe(false);
    expect(await verifyPassword('Correct-Horse-Battery-99', hashed.hash, hashed.salt, OTHER_PEPPER)).toBe(false);
    expect(await verifyPassword('Correct-Horse-Battery-99', hashed.hash, 'invalid-salt', TEST_PEPPER)).toBe(false);
    expect(await verifyPassword('Correct-Horse-Battery-99', '', hashed.salt, TEST_PEPPER)).toBe(false);
  });
});

describe('NIST SP 800-63B Password Policy', () => {
  it('rejects short passwords below 12 characters', () => {
    const result = validatePasswordPolicy('Short1!aa');
    expect(result.valid).toBe(false);
    expect(result.reasons.length).toBeGreaterThan(0);
  });

  it('rejects passwords exceeding 128 characters', () => {
    const result = validatePasswordPolicy('A'.repeat(129) + 'b1!');
    expect(result.valid).toBe(false);
  });

  it('rejects common denylist passwords and repeated characters', () => {
    expect(validatePasswordPolicy('password1234').valid).toBe(false);
    expect(validatePasswordPolicy('Password123456').valid).toBe(false);
    expect(validatePasswordPolicy('atlasgg12345').valid).toBe(false);
    expect(validatePasswordPolicy('zzzzzzzzzzzzzz').valid).toBe(false);
  });

  it('rejects passwords containing the email address or username', () => {
    expect(validatePasswordPolicy('my-claude.speed-pass!', 'claude.speed@liberty.gg').valid).toBe(false);
    expect(validatePasswordPolicy('prefix claude.speed@liberty.gg suffix', 'claude.speed@liberty.gg').valid).toBe(false);
  });

  it('accepts strong passphrases and assigns high scores', () => {
    const result = validatePasswordPolicy('Shoreside Vale Foggy Harbor #42', 'player@atlasgg.dev');
    expect(result.valid).toBe(true);
    expect(result.score).toBe(4);
    expect(result.reasons).toEqual([]);
  });
});

describe('AES-GCM-256 Secret Encryption (HKDF-SHA256)', () => {
  it('encrypts and decrypts secrets round-trip with unique IVs', async () => {
    const plaintext = 'JBSWY3DPEHPK3PXP';
    const enc1 = await encryptSecret(plaintext, TEST_PEPPER);
    const enc2 = await encryptSecret(plaintext, TEST_PEPPER);

    expect(enc1.startsWith('v1:')).toBe(true);
    expect(enc1).not.toBe(enc2);
    expect(await decryptSecret(enc1, TEST_PEPPER)).toBe(plaintext);
    expect(await decryptSecret(enc2, TEST_PEPPER)).toBe(plaintext);
  });

  it('fails closed on ciphertext tampering or wrong key', async () => {
    const enc = await encryptSecret('TOP-SECRET-TOTP-SEED', TEST_PEPPER);
    const parts = enc.split(':');
    const lastPart = parts[2] ?? '';
    const flippedChar = lastPart[0] === 'A' ? 'B' : 'A';
    const tampered = `${parts[0]}:${parts[1]}:${flippedChar}${lastPart.slice(1)}`;

    await expect(decryptSecret(tampered, TEST_PEPPER)).rejects.toThrow();
    await expect(decryptSecret(enc, OTHER_PEPPER)).rejects.toThrow();
    await expect(decryptSecret('invalid:payload', TEST_PEPPER)).rejects.toThrow();
  });
});

describe('TOTP MFA (RFC 6238 / RFC 4648 Base32)', () => {
  it('matches the official RFC 6238 SHA-1 test vector (truncated to 6 digits)', async () => {
    // RFC 6238 Appendix B secret: "12345678901234567890"
    const secretBytes = new TextEncoder().encode('12345678901234567890');
    const secretBase32 = base32Encode(secretBytes);
    // At T = 59s -> counter = 1 -> 8-digit RFC vector is 94287082 -> 6-digit is 287082
    expect(await computeTotpCode(secretBase32, 1)).toBe('287082');
    // At T = 1111111109 -> counter = 37037036 -> 8-digit is 07081804 -> 6-digit is 081804
    expect(await computeTotpCode(secretBase32, 37037036)).toBe('081804');
  });

  it('verifies current step, ±1 clock skew, and rejects far/invalid codes', async () => {
    const secret = generateTotpSecretBase32();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);

    const fixedNowMs = 1_760_000_000_000;
    const step = Math.floor(fixedNowMs / 1000 / 30);

    const prevCode = await computeTotpCode(secret, step - 1);
    const currCode = await computeTotpCode(secret, step);
    const nextCode = await computeTotpCode(secret, step + 1);
    const farCode = await computeTotpCode(secret, step + 5);

    expect(await verifyTotpCode(secret, currCode, 1, fixedNowMs)).toBe(true);
    expect(await verifyTotpCode(secret, prevCode, 1, fixedNowMs)).toBe(true);
    expect(await verifyTotpCode(secret, nextCode, 1, fixedNowMs)).toBe(true);
    expect(await verifyTotpCode(secret, farCode, 1, fixedNowMs)).toBe(false);
    expect(await verifyTotpCode(secret, 'abcdef', 1, fixedNowMs)).toBe(false);
    expect(await verifyTotpCode(secret, '12345', 1, fixedNowMs)).toBe(false);

    const uri = buildOtpAuthUri(secret, 'player@atlasgg.dev', 'AtlasGG');
    expect(uri).toContain('otpauth://totp/AtlasGG:player%40atlasgg.dev');
    expect(uri).toContain(`secret=${secret}`);
    expect(uri).toContain('issuer=AtlasGG');
  });
});

describe('OAuth PKCE S256', () => {
  it('generates valid S256 codeChallenge matching SHA-256(codeVerifier) base64url', async () => {
    const pair = await generatePkcePair();
    expect(pair.codeChallengeMethod).toBe('S256');
    expect(pair.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(pair.codeChallenge).toBe(await sha256Base64Url(pair.codeVerifier));
  });
});

describe('Backup Recovery Codes', () => {
  it('generates 10 unique XXXX-XXXX codes excluding ambiguous characters and normalizes input', () => {
    const codes = generateRecoveryCodes(10);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);

    for (const code of codes) {
      expect(code).toMatch(/^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/);
      expect(code).not.toMatch(/[0O1I]/);
    }

    expect(normalizeRecoveryCode('  ab3d - 9k2p  ')).toBe('AB3D9K2P');
  });
});

describe('Redirect, Timing-Safe & CSRF Security Helpers', () => {
  it('blocks open redirects and allows safe relative paths', () => {
    expect(sanitizeRedirectPath('/map/gta3-de')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('/map/gta3-de?layer=packages')).toBe('/map/gta3-de?layer=packages');
    expect(sanitizeRedirectPath('https://evil.com')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('http://evil.com/steal')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('//evil.com')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('/\\evil.com')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('javascript:alert(1)')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('/foo:bar')).toBe('/map/gta3-de');
    expect(sanitizeRedirectPath('')).toBe('/map/gta3-de');
  });

  it('compares strings in constant time', () => {
    expect(timingSafeEqualStr('atlasgg-secret-token', 'atlasgg-secret-token')).toBe(true);
    expect(timingSafeEqualStr('atlasgg-secret-token', 'atlasgg-secret-tokeN')).toBe(false);
    expect(timingSafeEqualStr('short', 'much-longer-string')).toBe(false);
    expect(timingSafeEqualStr('', '')).toBe(true);
  });

  it('validates emails and sanitizes display names', () => {
    expect(normalizeEmail('  Player@AtlasGG.DEV ')).toBe('player@atlasgg.dev');
    expect(isValidEmail('player@atlasgg.dev')).toBe(true);
    expect(isValidEmail('invalid@@atlasgg.dev')).toBe(false);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(sanitizeDisplayName('  Claude\u0000   Speed  ')).toBe('Claude Speed');
  });

  it('builds hardened HttpOnly/Secure/SameSite=Lax cookies', () => {
    const sessCookie = buildSessionCookie('tok123', 3600, true);
    expect(sessCookie).toContain(`${SESSION_COOKIE_NAME}=tok123`);
    expect(sessCookie).toContain('HttpOnly');
    expect(sessCookie).toContain('Secure');
    expect(sessCookie).toContain('SameSite=Lax');

    const csrfCookie = buildCsrfCookie('csrf123', true);
    expect(csrfCookie).toContain(`${CSRF_COOKIE_NAME}=csrf123`);
    expect(csrfCookie).not.toContain('HttpOnly');
    expect(csrfCookie).toContain('Secure');
    expect(csrfCookie).toContain('SameSite=Lax');

    expect(clearCookie(SESSION_COOKIE_NAME, true)).toContain('Max-Age=0');
  });

  it('validates CSRF double-submit token and Origin header', () => {
    const token = 'a'.repeat(32);
    const validReq = new Request('https://atlasgg-4te.pages.dev/api/sync', {
      method: 'PUT',
      headers: {
        Origin: 'https://atlasgg-4te.pages.dev',
        Cookie: `${CSRF_COOKIE_NAME}=${token}`,
        'x-csrf-token': token,
      },
    });
    expect(validateCsrfAndOrigin(validReq, undefined, 'https://atlasgg-4te.pages.dev').valid).toBe(true);

    const badOriginReq = new Request('https://atlasgg-4te.pages.dev/api/sync', {
      method: 'PUT',
      headers: {
        Origin: 'https://attacker.example',
        Cookie: `${CSRF_COOKIE_NAME}=${token}`,
        'x-csrf-token': token,
      },
    });
    expect(validateCsrfAndOrigin(badOriginReq, undefined, 'https://atlasgg-4te.pages.dev')).toEqual({
      valid: false,
      reason: 'ORIGIN_MISMATCH',
    });

    const badCsrfReq = new Request('https://atlasgg-4te.pages.dev/api/sync', {
      method: 'PUT',
      headers: {
        Origin: 'https://atlasgg-4te.pages.dev',
        Cookie: `${CSRF_COOKIE_NAME}=${token}`,
        'x-csrf-token': 'b'.repeat(32),
      },
    });
    expect(validateCsrfAndOrigin(badCsrfReq, undefined, 'https://atlasgg-4te.pages.dev')).toEqual({
      valid: false,
      reason: 'CSRF_TOKEN_MISMATCH',
    });
  });

  it('defines strict security headers including CSP frame-ancestors none and HSTS preload', () => {
    expect(SECURITY_HEADERS['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    expect(SECURITY_HEADERS['Content-Security-Policy']).toContain("object-src 'none'");
    expect(SECURITY_HEADERS['Strict-Transport-Security']).toContain('preload');
    expect(SECURITY_HEADERS['X-Frame-Options']).toBe('DENY');
    expect(SECURITY_HEADERS['X-Content-Type-Options']).toBe('nosniff');
    expect(SECURITY_HEADERS['Cross-Origin-Opener-Policy']).toBe('same-origin');
  });
});

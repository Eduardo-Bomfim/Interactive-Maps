/**
 * GET /api/security/posture
 * Public, non-sensitive summary of AtlasGG's active cybersecurity architecture.
 */
import type { AppPagesFunction } from '../../_lib/env';
import { getConfiguredProviders } from '../../_lib/oauth';
import { jsonResponse, SECURITY_HEADERS } from '../../_lib/security';

export const onRequestGet: AppPagesFunction = async ({ env }) => {
  return jsonResponse({
    framework: 'OWASP ASVS / NIST SP 800-63B',
    passwordKdf: 'PBKDF2-SHA256-100k + HMAC-SHA256 Pepper',
    mfa: 'TOTP RFC 6238 + AES-GCM-256',
    sso: getConfiguredProviders(env),
    recovery: 'Email 256-bit token + 10 Offline Codes',
    csrf: 'Double-Submit + Origin',
    rateLimit: 'Cloudflare D1 Sliding Window',
    headers: Object.keys(SECURITY_HEADERS),
  });
};

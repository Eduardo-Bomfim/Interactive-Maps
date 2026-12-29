# Security Policy — AtlasGG

AtlasGG treats user security, account integrity, and data privacy as core engineering requirements. Our backend authentication and cloud sync layer runs on **Cloudflare Pages Functions** and **Cloudflare D1**, aligned with **OWASP ASVS Level 2** and **NIST SP 800-63B**.

## Supported Versions

| Version / Branch | Security Support |
| ---------------- | ---------------- |
| `main` (production) | Supported |
| `develop` (staging) | Supported |
| Older snapshots / forks | Unsupported |

## Reporting a Vulnerability

If you discover a security vulnerability in AtlasGG, please report it privately via **Responsible Disclosure**:

- **Email:** [eduardo.a.junior.dev@gmail.com](mailto:eduardo.a.junior.dev@gmail.com)
- **RFC 9116 metadata:** `/.well-known/security.txt`
- **Do NOT** open public GitHub issues for unpatched vulnerabilities.

Please include:
1. Affected endpoint, component, or file path.
2. Clear reproduction steps or minimal proof-of-concept.
3. Expected vs. actual security impact.

### Response SLAs

- **Initial acknowledgment:** within **48 hours**
- **Triage & severity assessment:** within **5 business days**
- **Critical / High patch target:** within **7 days**
- **Medium / Low patch target:** within **30 days**

## Cryptographic Architecture & ADR

### Password Hashing — Workers PBKDF2 100k ADR

- **Algorithm:** `pbkdf2-sha256-100k-pepper`
- **Flow:** `PBKDF2-SHA256(HMAC-SHA256(AUTH_PEPPER, password), random_16B_salt, 100_000 iterations, 256 bits)`
- **Constraint / ADR:** The Cloudflare Workers Web Crypto runtime caps `PBKDF2` at **100,000 iterations** (requests above 100k throw runtime errors). To maintain strong offline resistance within this platform limit, AtlasGG pairs the maximum permitted iteration count (`100_000`) with a per-user 16-byte CSPRNG salt, a secret server-side HMAC-SHA256 pepper (`AUTH_PEPPER` stored solely as a Cloudflare Pages secret binding), and constant-time digest verification.
- **Policy:** NIST SP 800-63B (minimum 12 characters, max 128, breached/common denylist, email substring rejection).

### Multi-Factor Authentication (MFA)

- **Standard:** TOTP **RFC 6238** (HMAC-SHA1, 6 digits, 30-second step, ±1 window skew) with **RFC 4648** Base32 secrets.
- **Encryption at Rest:** TOTP secrets are encrypted with **AES-GCM-256** using a random 12-byte IV and a key derived via **HKDF-SHA256** from `AUTH_PEPPER`.
- **Backup Recovery Codes:** 10 single-use `XXXX-XXXX` codes generated with unbiased CSPRNG sampling (alphabet excludes ambiguous `0/O/1/I`), stored exclusively as HMAC-SHA256 hashes.

### Sessions, CSRF & SSO

- **Sessions:** 256-bit opaque CSPRNG tokens stored only as **SHA-256 hashes** in D1 (`HttpOnly; Secure; SameSite=Lax; Path=/`, 7-day TTL).
- **CSRF Protection:** Double-submit token (`x-csrf-token` header matched in constant time against `atlasgg_csrf` cookie) combined with strict `Origin` validation on all mutating routes.
- **SSO / OAuth 2.0:** Google (OIDC), GitHub, and Discord using **PKCE S256**, single-use SHA-256-hashed `state` (10 min TTL), nonce (Google), and verified email enforcement.
- **Anti-Abuse:** Atomic D1-backed rate limiting, account lockout after 5 consecutive failed logins (15 minutes), anti-enumeration password reset responses, HMAC-pseudonymized client IPs, and immutable `audit_logs`.

### Cloud Sync Isolation (Zero IDOR)

- `/api/sync` derives `user_id` exclusively from the validated server-side session token, ignores client-supplied identifiers, enforces a 512 KB JSON payload cap, and versions updates atomically.

## Security Headers

All responses enforce hardened headers via both `public/_headers` and `functions/_middleware.ts`:
- `Content-Security-Policy` (strict `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`)
- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cross-Origin-Opener-Policy: same-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`

## Client-Side Save Files

GTA III: The Definitive Edition save files (`.sav` / `.b`) are parsed locally in the browser and never uploaded in binary form unless explicitly synced as structured JSON progress by an authenticated user.

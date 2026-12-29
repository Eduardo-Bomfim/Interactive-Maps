/**
 * Official FIRST.org CVSS v3.1 Base Score calculator, threat matrix,
 * and client-side NIST SP 800-63B password strength evaluator for AtlasGG.
 */

export type CvssAttackVector = 'N' | 'A' | 'L' | 'P';
export type CvssAttackComplexity = 'L' | 'H';
export type CvssPrivilegesRequired = 'N' | 'L' | 'H';
export type CvssUserInteraction = 'N' | 'R';
export type CvssScope = 'U' | 'C';
export type CvssImpact = 'N' | 'L' | 'H';

export interface CvssMetrics {
  AV: CvssAttackVector;
  AC: CvssAttackComplexity;
  PR: CvssPrivilegesRequired;
  UI: CvssUserInteraction;
  S: CvssScope;
  C: CvssImpact;
  I: CvssImpact;
  A: CvssImpact;
}

export type CvssSeverity = 'None' | 'Low' | 'Medium' | 'High' | 'Critical';

export interface CvssResult {
  score: number;
  severity: CvssSeverity;
  vector: string;
  impact: number;
  exploitability: number;
}

const AV_WEIGHTS: Readonly<Record<CvssAttackVector, number>> = {
  N: 0.85,
  A: 0.62,
  L: 0.55,
  P: 0.2,
};

const AC_WEIGHTS: Readonly<Record<CvssAttackComplexity, number>> = {
  L: 0.77,
  H: 0.44,
};

const PR_WEIGHTS_UNCHANGED: Readonly<Record<CvssPrivilegesRequired, number>> = {
  N: 0.85,
  L: 0.62,
  H: 0.27,
};

const PR_WEIGHTS_CHANGED: Readonly<Record<CvssPrivilegesRequired, number>> = {
  N: 0.85,
  L: 0.68,
  H: 0.5,
};

const UI_WEIGHTS: Readonly<Record<CvssUserInteraction, number>> = {
  N: 0.85,
  R: 0.62,
};

const IMPACT_WEIGHTS: Readonly<Record<CvssImpact, number>> = {
  N: 0,
  L: 0.22,
  H: 0.56,
};

/**
 * Official FIRST.org CVSS v3.1 Roundup function (Appendix A).
 * Rounds up to the nearest tenth (0.1) using integer arithmetic to avoid IEEE-754 drift.
 */
function roundupCvss(input: number): number {
  const intInput = Math.round(input * 100000);
  if (intInput % 10000 === 0) {
    return intInput / 100000;
  }
  return (Math.floor(intInput / 10000) + 1) / 10;
}

export function severityFromScore(score: number): CvssSeverity {
  if (score === 0) return 'None';
  if (score < 4.0) return 'Low';
  if (score < 7.0) return 'Medium';
  if (score < 9.0) return 'High';
  return 'Critical';
}

export function formatCvssVector(metrics: CvssMetrics): string {
  return `CVSS:3.1/AV:${metrics.AV}/AC:${metrics.AC}/PR:${metrics.PR}/UI:${metrics.UI}/S:${metrics.S}/C:${metrics.C}/I:${metrics.I}/A:${metrics.A}`;
}

export function parseCvssV31Vector(vector: string): CvssMetrics | null {
  const match =
    /^CVSS:3\.1\/AV:([NALP])\/AC:([LH])\/PR:([NLH])\/UI:([NR])\/S:([UC])\/C:([NLH])\/I:([NLH])\/A:([NLH])$/.exec(
      vector.trim()
    );
  if (!match) return null;
  const [, av, ac, pr, ui, s, c, i, a] = match;
  if (!av || !ac || !pr || !ui || !s || !c || !i || !a) return null;
  return {
    AV: av as CvssAttackVector,
    AC: ac as CvssAttackComplexity,
    PR: pr as CvssPrivilegesRequired,
    UI: ui as CvssUserInteraction,
    S: s as CvssScope,
    C: c as CvssImpact,
    I: i as CvssImpact,
    A: a as CvssImpact,
  };
}

/**
 * Calculates the exact FIRST.org CVSS v3.1 Base Score and sub-scores.
 */
export function calculateCvssV31(metrics: CvssMetrics): CvssResult {
  const av = AV_WEIGHTS[metrics.AV];
  const ac = AC_WEIGHTS[metrics.AC];
  const pr =
    metrics.S === 'C'
      ? PR_WEIGHTS_CHANGED[metrics.PR]
      : PR_WEIGHTS_UNCHANGED[metrics.PR];
  const ui = UI_WEIGHTS[metrics.UI];

  const c = IMPACT_WEIGHTS[metrics.C];
  const i = IMPACT_WEIGHTS[metrics.I];
  const a = IMPACT_WEIGHTS[metrics.A];

  const iss = 1 - (1 - c) * (1 - i) * (1 - a);

  const impact =
    metrics.S === 'U'
      ? 6.42 * iss
      : 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15);

  const exploitability = 8.22 * av * ac * pr * ui;

  let score = 0;
  if (impact > 0) {
    const raw =
      metrics.S === 'U'
        ? Math.min(impact + exploitability, 10)
        : Math.min(1.08 * (impact + exploitability), 10);
    score = roundupCvss(raw);
  }

  return {
    score,
    severity: severityFromScore(score),
    vector: formatCvssVector(metrics),
    impact: Math.max(0, Number(impact.toFixed(1))),
    exploitability: Number(exploitability.toFixed(1)),
  };
}

export interface LocalizedText {
  ptBR: string;
  en: string;
}

export type ResidualRiskLevel = 'Muito Baixo' | 'Residual Mínimo' | 'Baixo';

export interface ThreatMatrixEntry {
  id: string;
  title: LocalizedText;
  cwe: string;
  owasp: string;
  vector: string;
  metrics: CvssMetrics;
  inherentScore: number;
  inherentSeverity: CvssSeverity;
  controls: LocalizedText;
  residualRisk: LocalizedText;
  residualLevel: 'minimal' | 'very-low' | 'low';
}

function buildThreatEntry(input: {
  id: string;
  title: LocalizedText;
  cwe: string;
  owasp: string;
  vector: string;
  controls: LocalizedText;
  residualRisk: LocalizedText;
  residualLevel: 'minimal' | 'very-low' | 'low';
}): ThreatMatrixEntry {
  const metrics = parseCvssV31Vector(input.vector);
  if (!metrics) {
    throw new Error(`Invalid CVSS v3.1 vector for ${input.id}: ${input.vector}`);
  }
  const result = calculateCvssV31(metrics);
  return {
    ...input,
    metrics,
    inherentScore: result.score,
    inherentSeverity: result.severity,
  };
}

/**
 * The 10 verified AtlasGG threats matching `05 - Seguranca/Matriz de Ameacas e CVSS.md`.
 */
export const ATLASGG_THREAT_MATRIX: readonly ThreatMatrixEntry[] = [
  buildThreatEntry({
    id: 'T1',
    title: {
      ptBR: 'Credential Stuffing & Brute Force',
      en: 'Credential Stuffing & Brute Force',
    },
    cwe: 'CWE-307',
    owasp: 'A07:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N',
    controls: {
      ptBR: 'Rate-limit sliding-window no D1, lockout progressivo (5 falhas / 15 min), PBKDF2-SHA256 (100k) + AUTH_PEPPER e MFA TOTP (RFC 6238).',
      en: 'D1 sliding-window rate limit, progressive lockout (5 failures / 15 min), PBKDF2-SHA256 (100k) + AUTH_PEPPER, and TOTP MFA (RFC 6238).',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
  buildThreatEntry({
    id: 'T2',
    title: {
      ptBR: 'XSS & Session Hijacking',
      en: 'XSS & Session Hijacking',
    },
    cwe: 'CWE-79 / CWE-384',
    owasp: 'A03:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:L/A:N',
    controls: {
      ptBR: 'CSP estrita, renderização React segura, cookies HttpOnly; Secure; SameSite=Lax e tokens opacos com hash SHA-256 no D1.',
      en: 'Strict CSP, safe React rendering, HttpOnly; Secure; SameSite=Lax cookies, and opaque tokens stored as SHA-256 hashes in D1.',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
  buildThreatEntry({
    id: 'T3',
    title: {
      ptBR: 'SQL Injection na API de Auth/Sync',
      en: 'SQL Injection in Auth/Sync API',
    },
    cwe: 'CWE-89',
    owasp: 'A03:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H',
    controls: {
      ptBR: '100% das queries ao Cloudflare D1 via prepared statements parametrizados (.bind(...)), zero concatenação de SQL.',
      en: '100% parameterized Cloudflare D1 prepared statements (.bind(...)), zero SQL string concatenation.',
    },
    residualRisk: {
      ptBR: 'Residual Mínimo',
      en: 'Minimal Residual',
    },
    residualLevel: 'minimal',
  }),
  buildThreatEntry({
    id: 'T4',
    title: {
      ptBR: 'CSRF em Endpoints Mutáveis',
      en: 'CSRF on Mutating Endpoints',
    },
    cwe: 'CWE-352',
    owasp: 'A01:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:H/A:N',
    controls: {
      ptBR: 'Double-Submit CSRF token (x-csrf-token vs cookie) em todas as rotas mutáveis + SameSite=Lax + validação de Origin.',
      en: 'Double-submit CSRF token (x-csrf-token vs cookie) on all mutating routes + SameSite=Lax + strict Origin validation.',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
  buildThreatEntry({
    id: 'T5',
    title: {
      ptBR: 'Interceptação OAuth / CSRF no Callback',
      en: 'OAuth Code Interception / CSRF',
    },
    cwe: 'CWE-352 / CWE-345',
    owasp: 'A07:2021',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:R/S:U/C:H/I:H/A:N',
    controls: {
      ptBR: 'PKCE S256 obrigatório + state CSPRNG de uso único (hash SHA-256 no D1, TTL 10 min) + nonce OIDC.',
      en: 'Mandatory PKCE S256 + single-use CSPRNG state (SHA-256 hash in D1, 10 min TTL) + OIDC nonce.',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
  buildThreatEntry({
    id: 'T6',
    title: {
      ptBR: 'Account Takeover / Enumeração em Reset',
      en: 'Account Takeover / Reset Enumeration',
    },
    cwe: 'CWE-640 / CWE-204',
    owasp: 'A07:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N',
    controls: {
      ptBR: 'Tokens 256-bit de uso único (TTL 30 min), resposta constante anti-enumeração, códigos XXXX-XXXX hasheados e revogação de todas as sessões.',
      en: 'Single-use 256-bit tokens (30 min TTL), constant anti-enumeration response, hashed XXXX-XXXX recovery codes, and full session revocation.',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
  buildThreatEntry({
    id: 'T7',
    title: {
      ptBR: 'Senhas Fracas / Cracking de Dump',
      en: 'Weak Passwords / Dump Cracking',
    },
    cwe: 'CWE-521 / CWE-916',
    owasp: 'A02:2021',
    vector: 'CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:N/A:N',
    controls: {
      ptBR: 'Política NIST SP 800-63B (mín. 12 chars + denylist) + PBKDF2-SHA256 100k + salt 16B + pepper AUTH_PEPPER fora do D1.',
      en: 'NIST SP 800-63B policy (min 12 chars + denylist) + PBKDF2-SHA256 100k + 16B salt + off-DB AUTH_PEPPER.',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
  buildThreatEntry({
    id: 'T8',
    title: {
      ptBR: 'Parsing de Save Malicioso (Client-Side)',
      en: 'Malicious Save File Parsing',
    },
    cwe: 'CWE-20 / CWE-125',
    owasp: 'A04:2021',
    vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:N/I:N/A:L',
    controls: {
      ptBR: 'Parse 100% client-side read-only em DataView com bounds checking estrito lançando SaveParserError.',
      en: '100% client-side read-only DataView parsing with strict bounds checking throwing SaveParserError.',
    },
    residualRisk: {
      ptBR: 'Muito Baixo',
      en: 'Very Low',
    },
    residualLevel: 'very-low',
  }),
  buildThreatEntry({
    id: 'T9',
    title: {
      ptBR: 'Clickjacking & MIME Sniffing',
      en: 'Clickjacking & MIME Sniffing',
    },
    cwe: 'CWE-1021 / CWE-16',
    owasp: 'A05:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:L/I:L/A:N',
    controls: {
      ptBR: "X-Frame-Options: DENY, CSP frame-ancestors 'none' e X-Content-Type-Options: nosniff em todas as respostas.",
      en: "X-Frame-Options: DENY, CSP frame-ancestors 'none', and X-Content-Type-Options: nosniff on all responses.",
    },
    residualRisk: {
      ptBR: 'Residual Mínimo',
      en: 'Minimal Residual',
    },
    residualLevel: 'minimal',
  }),
  buildThreatEntry({
    id: 'T10',
    title: {
      ptBR: 'Broken Access Control / IDOR no Sync',
      en: 'Broken Access Control / Sync IDOR',
    },
    cwe: 'CWE-639',
    owasp: 'A01:2021',
    vector: 'CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N',
    controls: {
      ptBR: 'user_id derivado exclusivamente da sessão server-side verificada no D1, ignorando qualquer identificador enviado pelo cliente.',
      en: 'user_id derived exclusively from the verified server-side D1 session, ignoring any client-supplied identifier.',
    },
    residualRisk: {
      ptBR: 'Baixo',
      en: 'Low',
    },
    residualLevel: 'low',
  }),
] as const;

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

export interface PasswordCheck {
  id: 'length' | 'denylist' | 'noRepeat' | 'noEmail';
  passed: boolean;
}

export interface PasswordStrengthResult {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  reasons: string[];
  checks: PasswordCheck[];
}

/**
 * Mirrors backend `functions/_lib/security.ts` NIST SP 800-63B rules
 * for instant live strength meter feedback.
 */
export function evaluatePasswordStrength(
  password: string,
  email?: string
): PasswordStrengthResult {
  const reasons: string[] = [];

  const lengthOk =
    password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;
  if (password.length < PASSWORD_MIN_LENGTH) {
    reasons.push(`Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`);
  } else if (password.length > PASSWORD_MAX_LENGTH) {
    reasons.push(`Password must be at most ${PASSWORD_MAX_LENGTH} characters long.`);
  }

  const lower = password.toLowerCase();
  const compact = lower.replace(/[\s_\-.]/g, '');
  const denylistOk =
    password.length === 0 ||
    (!COMMON_PASSWORD_DENYLIST.has(lower) && !COMMON_PASSWORD_DENYLIST.has(compact));
  if (!denylistOk) {
    reasons.push('Password is too common and appears in breach denylists.');
  }

  const noRepeatOk = password.length === 0 || !/^(.)\1{5,}$/.test(password);
  if (!noRepeatOk) {
    reasons.push('Password cannot consist of repeated characters.');
  }

  let noEmailOk = true;
  if (email && password.length > 0) {
    const normEmail = email.trim().toLowerCase();
    const localPart = normEmail.split('@')[0] ?? '';
    if (normEmail.length >= 3 && lower.includes(normEmail)) {
      noEmailOk = false;
      reasons.push('Password cannot contain your email address.');
    } else if (localPart.length >= 3 && lower.includes(localPart)) {
      noEmailOk = false;
      reasons.push('Password cannot contain your email username.');
    }
  }

  if (password.length === 0) {
    return {
      valid: false,
      score: 0,
      reasons,
      checks: [
        { id: 'length', passed: false },
        { id: 'denylist', passed: true },
        { id: 'noRepeat', passed: true },
        { id: 'noEmail', passed: true },
      ],
    };
  }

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
  const score = (valid
    ? Math.min(4, Math.max(1, rawScore))
    : Math.min(2, rawScore)) as 0 | 1 | 2 | 3 | 4;

  return {
    valid,
    score,
    reasons,
    checks: [
      { id: 'length', passed: lengthOk },
      { id: 'denylist', passed: denylistOk },
      { id: 'noRepeat', passed: noRepeatOk },
      { id: 'noEmail', passed: noEmailOk },
    ],
  };
}

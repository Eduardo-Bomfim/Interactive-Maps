/**
 * Client-side NIST SP 800-63B password strength evaluator for AtlasGG.
 */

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

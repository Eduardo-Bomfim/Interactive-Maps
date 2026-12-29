import { describe, expect, it } from 'vitest';
import {
  ATLASGG_THREAT_MATRIX,
  calculateCvssV31,
  evaluatePasswordStrength,
  parseCvssV31Vector,
} from '@/core/security/cvss';

describe('CVSS v3.1 (FIRST.org) calculator', () => {
  it('computes exact base scores for canonical vectors', () => {
    const cases: ReadonlyArray<{
      vector: string;
      score: number;
      severity: string;
    }> = [
      {
        vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H',
        score: 9.8,
        severity: 'Critical',
      },
      {
        vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N',
        score: 9.1,
        severity: 'Critical',
      },
      {
        vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:H/I:L/A:N',
        score: 8.2,
        severity: 'High',
      },
      {
        vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:U/C:N/I:H/A:N',
        score: 6.5,
        severity: 'Medium',
      },
      {
        vector: 'CVSS:3.1/AV:L/AC:L/PR:N/UI:R/S:U/C:N/I:N/A:L',
        score: 3.3,
        severity: 'Low',
      },
      {
        vector: 'CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N',
        score: 0.0,
        severity: 'None',
      },
    ];

    for (const tc of cases) {
      const parsed = parseCvssV31Vector(tc.vector);
      expect(parsed, `Failed to parse ${tc.vector}`).not.toBeNull();
      const result = calculateCvssV31(parsed!);
      expect(result.score).toBe(tc.score);
      expect(result.severity).toBe(tc.severity);
      expect(result.vector).toBe(tc.vector);
    }
  });

  it('rejects malformed vectors', () => {
    expect(parseCvssV31Vector('CVSS:3.0/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H')).toBeNull();
    expect(parseCvssV31Vector('not-a-vector')).toBeNull();
  });

  it('matches all 10 verified AtlasGG threat matrix scores', () => {
    const expectedScores: readonly number[] = [
      9.1, 8.2, 9.8, 6.5, 6.8, 9.1, 5.9, 3.3, 5.4, 8.1,
    ];

    expect(ATLASGG_THREAT_MATRIX).toHaveLength(10);

    ATLASGG_THREAT_MATRIX.forEach((entry, index) => {
      const computed = calculateCvssV31(entry.metrics);
      expect(computed.score, `${entry.id} (${entry.vector})`).toBe(expectedScores[index]);
      expect(entry.inherentScore).toBe(expectedScores[index]);
      expect(computed.vector).toBe(entry.vector);
    });
  });

  it('evaluates password strength according to NIST SP 800-63B rules', () => {
    expect(evaluatePasswordStrength('short1!').valid).toBe(false);
    expect(evaluatePasswordStrength('password1234').valid).toBe(false);
    expect(evaluatePasswordStrength('aaaaaaaaaaaa').valid).toBe(false);
    expect(evaluatePasswordStrength('my-eduardo-secret-2026', 'eduardo@example.com').valid).toBe(
      false
    );

    const strong = evaluatePasswordStrength('Liberty-Nocturne!2026#Safe', 'player@atlasgg.dev');
    expect(strong.valid).toBe(true);
    expect(strong.score).toBe(4);
  });
});

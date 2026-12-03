// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tooltipTextDerivation.test.ts
 * @input Core's colour defaults and two theme fixtures: a dark inverted
 *   surface on a light page, and a light one on a dark page
 * @output Proves architecture:theme-tokens INV15: each derived text role on
 *   the inverted surface meets 4.5:1 in light and dark, and a role the theme
 *   sets is kept
 * @position Unit test for the generation step in tooltipTextDerivation.ts
 */

import {describe, expect, it} from 'vitest';
import {
  coreTooltipTextValues,
  deriveTooltipTextTokens,
  TOOLTIP_TEXT_TOKENS,
} from './tooltipTextDerivation';
import {contrastRatio, parseConcreteColor} from './statusColor';
import {resolveModes} from './statusRoleDerivation';
import {colorDefaults} from './tokens.stylex';

function ratiosOn(
  roles: Record<string, string>,
  tokens: Record<string, string>,
): number[] {
  const resolved = resolveModes({...tokens, ...roles});
  return (['light', 'dark'] as const).flatMap(mode => {
    const fill = parseConcreteColor(
      resolved[mode]['--color-background-inverted'],
    );
    return TOOLTIP_TEXT_TOKENS.map(token => {
      const ink = parseConcreteColor(resolved[mode][token]);
      if (fill === null || ink === null) {
        throw new Error(`${token} or the inverted surface is not a colour`);
      }
      return contrastRatio(ink, fill);
    });
  });
}

describe('tooltip text roles (architecture:theme-tokens INV15)', () => {
  it("holds Core's computed values in Core's defaults", () => {
    const computed = coreTooltipTextValues();
    for (const token of TOOLTIP_TEXT_TOKENS) {
      expect(colorDefaults[token as keyof typeof colorDefaults]).toBe(
        computed[token],
      );
    }
    for (const ratio of ratiosOn({}, {})) {
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  });

  // Pale secondary text and a dark accent on a near-black inverted surface,
  // and the reverse: each role has to move to reach 4.5:1.
  const fixtures: Record<string, Record<string, string>> = {
    'dark inverted surface': {
      '--color-background-surface': 'light-dark(#f7f4ee, #101314)',
      '--color-background-inverted': 'light-dark(#101314, #f0ede6)',
      '--color-text-secondary': 'light-dark(#5b6168, #b9bec4)',
      '--color-accent': 'light-dark(#2e3a1c, #c9d6a8)',
    },
    'light inverted surface': {
      '--color-background-surface': 'light-dark(#1a1c14, #ffffff)',
      '--color-background-inverted': 'light-dark(#e8eddc, #2f3826)',
      '--color-text-secondary': 'light-dark(#a9b39a, #6d7564)',
      '--color-accent': 'light-dark(#aab788, #4d5638)',
    },
    // A mid-tone fill where white misses the solve target.
    'mid-tone inverted surface': {
      '--color-background-surface': 'light-dark(#ffffff, #101314)',
      '--color-background-inverted': 'light-dark(#0078d0, #0078d0)',
      '--color-text-secondary': 'light-dark(#5b6168, #b9bec4)',
      '--color-accent': 'light-dark(#2e3a1c, #c9d6a8)',
    },
  };
  for (const [name, tokens] of Object.entries(fixtures)) {
    it(`meets 4.5:1 on a ${name}, light and dark`, () => {
      const derived = Object.fromEntries(deriveTooltipTextTokens(tokens));
      expect(Object.keys(derived).sort()).toEqual(
        [...TOOLTIP_TEXT_TOKENS].sort(),
      );
      for (const ratio of ratiosOn(derived, tokens)) {
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('gives an accent equal to the inverted surface the secondary value', () => {
    const derived = Object.fromEntries(
      deriveTooltipTextTokens({
        '--color-background-surface': '#101314',
        '--color-background-inverted': '#e8f1f6',
        '--color-text-secondary': '#96a0ab',
        '--color-accent': '#e8f1f6',
      }),
    );
    expect(derived['--color-text-accent-inverted']).toBe(
      derived['--color-text-secondary-inverted'],
    );
  });

  it('keeps a role the theme sets', () => {
    const derived = deriveTooltipTextTokens({
      '--color-background-inverted': '#101010',
      '--color-text-secondary-inverted': '#abcdef',
    });
    expect(derived.map(([token]) => token)).not.toContain(
      '--color-text-secondary-inverted',
    );
  });
});

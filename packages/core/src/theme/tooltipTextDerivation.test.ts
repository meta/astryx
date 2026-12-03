// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tooltipTextDerivation.test.ts
 * @input Core's colour defaults and the Gothic and Matcha theme tokens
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
import {gothicTheme} from '../../../themes/gothic/src/gothicTheme';
import {matchaTheme} from '../../../themes/matcha/src/matchaTheme';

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

  for (const theme of [gothicTheme, matchaTheme]) {
    it(`meets 4.5:1 on the inverted surface in ${theme.name}, light and dark`, () => {
      const tokens = (theme.tokens ?? {}) as Record<string, string>;
      const derived = Object.fromEntries(deriveTooltipTextTokens(tokens));
      expect(Object.keys(derived).sort()).toEqual(
        [...TOOLTIP_TEXT_TOKENS].sort(),
      );
      for (const ratio of ratiosOn(derived, tokens)) {
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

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

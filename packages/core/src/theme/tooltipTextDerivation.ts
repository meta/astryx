// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tooltipTextDerivation.ts
 * @input A theme's portable and local token maps
 * @output Concrete values for the tooltip text roles the theme does not set
 * @position Theme generation step, called with the status-role derivation for
 *   the theme root. It reads the theme's resolved colours once, at
 *   generation, so a page measures nothing at runtime.
 *
 * The tooltip surface is `--color-background-inverted`. Its content gets:
 * - `--color-text-primary-inverted`: the surface's own text colour
 *   (`--color-background-surface`), or pure white or black when that misses
 *   4.5:1;
 * - `--color-text-secondary-inverted`: the page's secondary text at the
 *   nearest lightness that reaches 4.5:1 on the surface;
 * - `--color-text-accent-inverted`: the accent at the nearest lightness that
 *   reaches 4.5:1 on the surface.
 */

import {
  composite,
  contrastRatio,
  parseConcreteColor,
  solveLightness,
  toHex,
} from './statusColor';
import {resolveModes} from './statusRoleDerivation';
import type {RGBA} from '../utils/color';

const TEXT_RATIO = 4.5;
// Solve slightly above the floor so rounding to #RRGGBB never lands below it.
const SOLVE_RATIO = TEXT_RATIO + 0.08;
const WHITE: RGBA = {r: 255, g: 255, b: 255, a: 1};
const BLACK: RGBA = {r: 0, g: 0, b: 0, a: 1};

export const TOOLTIP_TEXT_TOKENS = [
  '--color-text-primary-inverted',
  '--color-text-secondary-inverted',
  '--color-text-accent-inverted',
] as const;

/** Colours the tooltip text roles are measured against or start from. */
const MEASURED = [
  '--color-background-inverted',
  '--color-background-surface',
  '--color-text-secondary',
  '--color-accent',
];

function opaqueOver(color: RGBA, under: RGBA): RGBA {
  return color.a < 1 ? composite(color, under) : {...color, a: 1};
}

function deriveForMode(resolved: Record<string, string>): RGBA[] | null {
  const surface = parseConcreteColor(resolved['--color-background-surface']);
  const inverted = parseConcreteColor(resolved['--color-background-inverted']);
  const secondary = parseConcreteColor(resolved['--color-text-secondary']);
  const accent = parseConcreteColor(resolved['--color-accent']);
  if (
    surface === null ||
    inverted === null ||
    secondary === null ||
    accent === null
  ) {
    return null;
  }
  const page = opaqueOver(surface, WHITE);
  const fill = opaqueOver(inverted, page);
  const ink = opaqueOver(surface, fill);
  const primary =
    contrastRatio(ink, fill) >= TEXT_RATIO
      ? ink
      : contrastRatio(WHITE, fill) >= contrastRatio(BLACK, fill)
        ? WHITE
        : BLACK;
  const muted = solveLightness(
    opaqueOver(secondary, page),
    [fill],
    SOLVE_RATIO,
  );
  const accentText = solveLightness(
    opaqueOver(accent, page),
    [fill],
    SOLVE_RATIO,
  );
  if (muted === null || accentText === null) {
    return null;
  }
  return [primary, muted, accentText];
}

/**
 * Concrete `light-dark()` values for the tooltip text roles a theme leaves
 * unset. Authored roles are never overridden. Nothing is derived when a
 * colour cannot be read; the roles then keep Core's values.
 */
export function deriveTooltipTextTokens(
  tokens: Record<string, string>,
  localTokens: Record<string, string> = {},
): [string, string][] {
  const authored = new Set(Object.keys(tokens));
  if (!MEASURED.some(token => authored.has(token))) {
    return [];
  }
  const resolved = resolveModes({...localTokens, ...tokens});
  const light = deriveForMode(resolved.light);
  const dark = deriveForMode(resolved.dark);
  if (light === null || dark === null) {
    return [];
  }
  return TOOLTIP_TEXT_TOKENS.filter(token => !authored.has(token)).map(
    token => {
      const index = TOOLTIP_TEXT_TOKENS.indexOf(token);
      return [
        token,
        `light-dark(${toHex(light[index])}, ${toHex(dark[index])})`,
      ];
    },
  );
}

/** Core's own tooltip text roles, from Core's colour defaults. */
export function coreTooltipTextValues(): Record<string, string> {
  const resolved = resolveModes({});
  const light = deriveForMode(resolved.light);
  const dark = deriveForMode(resolved.dark);
  if (light === null || dark === null) {
    return {};
  }
  return Object.fromEntries(
    TOOLTIP_TEXT_TOKENS.map((token, index) => [
      token,
      `light-dark(${toHex(light[index])}, ${toHex(dark[index])})`,
    ]),
  );
}

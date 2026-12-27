// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The charts' series colors: the theme's categorical data colors in core charts' order (`getChartColors().categorical`:
 * blue, orange, purple, green, pink, cyan, red, teal, brown, indigo), or one named per series.
 */
import type {Astryx} from '../../theme/useAstryx';

export type ChartColor =
  | 'blue'
  | 'orange'
  | 'green'
  | 'purple'
  | 'red'
  | 'teal'
  | 'pink'
  | 'brown'
  | 'indigo'
  | 'cyan'
  | 'neutral';

export const CHART_COLORS: readonly ChartColor[] = [
  'blue',
  'orange',
  'purple',
  'green',
  'pink',
  'cyan',
  'red',
  'teal',
  'brown',
  'indigo',
];

export function chartColor(
  a: Astryx,
  color: ChartColor | undefined,
  index: number,
): string {
  const c = a.tokens.color;
  const name = color ?? CHART_COLORS[index % CHART_COLORS.length]!;
  switch (name) {
    case 'blue':
      return c.dataCategoricalBlue;
    case 'orange':
      return c.dataCategoricalOrange;
    case 'green':
      return c.dataCategoricalGreen;
    case 'purple':
      return c.dataCategoricalPurple;
    case 'red':
      return c.dataCategoricalRed;
    case 'teal':
      return c.dataCategoricalTeal;
    case 'pink':
      return c.dataCategoricalPink;
    case 'brown':
      return c.dataCategoricalBrown;
    case 'indigo':
      return c.dataCategoricalIndigo;
    case 'cyan':
      return c.dataCategoricalCyan;
    default:
      return c.dataNeutral;
  }
}

/** A color with an alpha (0–1), for `#rrggbb` / `#rrggbbaa` token values (others are returned as they are, warned). */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
  if (!hex) {
    if (__DEV__) {
      console.warn(
        `Charts: the color ${color} has no hex form, so its translucent uses are drawn opaque`,
      );
    }
    return color;
  }
  const base = hex[2] ? parseInt(hex[2], 16) / 255 : 1;
  const a = Math.round(Math.max(0, Math.min(1, alpha * base)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${hex[1]}${a}`;
}

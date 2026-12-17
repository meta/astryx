// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartSwatch.tsx
 * @input Caller-owned CSS color and optional square or line shape
 * @output Color swatch primitive for legends, tooltips, and standalone use
 * @position Composable primitive — used by ChartLegend and ChartTooltip, or
 *           independently anywhere a series indicator is needed.
 *
 * @example
 * ```
 * <ChartSwatch color="#3b82f6" variant="square" />
 * <ChartSwatch color="#f59e0b" variant="line" />
 * ```
 */

import {memo} from 'react';
import * as stylex from '@stylexjs/stylex';

/**
 * Visual variant — drives shape.
 * - `'square'` — square chip (bar series)
 * - `'line'` — short stroke (line, dot, area, and other non-bar series)
 */
export type ChartSwatchVariant = 'square' | 'line';

export interface ChartSwatchProps {
  /** Fill color — typically a series color token */
  color: string;
  /** Visual variant. Default: `'square'`. */
  variant?: ChartSwatchVariant;
}

const styles = stylex.create({
  base: {
    flexShrink: 0,
  },
  square: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  paddedSquare: {
    marginInline: 1,
  },
  line: {
    width: 10,
    height: 3,
    borderRadius: 1.5,
  },
  // Runtime color → dynamic StyleX (not an inline style), per repo convention.
  fill: (color: string) => ({
    backgroundColor: color,
  }),
});

/**
 * Color swatch primitive.
 *
 * Used by ChartLegend (and ChartTooltip) to render the colored
 * indicator next to a series label. Exported as a primitive so consumers
 * can build their own custom legend/tooltip layouts while keeping visuals
 * consistent.
 */
function renderSwatch(
  {color, variant = 'square'}: ChartSwatchProps,
  alignSquareToLine: boolean,
) {
  return (
    <div
      aria-hidden
      {...stylex.props(
        styles.base,
        styles[variant],
        alignSquareToLine && variant === 'square' && styles.paddedSquare,
        styles.fill(color),
      )}
    />
  );
}

function ChartSwatchImpl(props: ChartSwatchProps) {
  return renderSwatch(props, true);
}

/** The legend measures its item gaps from each painted swatch edge. */
export function LegendSwatch(props: ChartSwatchProps) {
  return renderSwatch(props, false);
}

/**
 * Memoized — swatches are static for a given (color, variant) tuple
 * and can render many times in a tooltip/legend with several series.
 */
export const ChartSwatch = memo(ChartSwatchImpl);

/**
 * Map a SeriesDef.type string to its swatch variant.
 *
 * Bar series get a square chip; everything else (line, dot, area, and any
 * other non-bar mark) gets a short stroke. Centralized so legend, tooltip,
 * and any custom chrome stay consistent.
 */
export function swatchVariantForType(
  type: string | undefined,
): ChartSwatchVariant {
  return type === 'bar' ? 'square' : 'line';
}

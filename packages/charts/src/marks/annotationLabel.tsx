// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/annotationLabel.tsx
 * @input A label's text and its box in the plot
 * @output The annotation label that reference lines and trend lines draw, as
 *   secondary supporting text, and the estimate of its box
 * @position Shared by `referenceLine()` and `trendLine()`
 */

import * as stylex from '@stylexjs/stylex';
import {characterCount} from '@astryxdesign/core/utils';
import {colorVars, typeScaleVars} from '@astryxdesign/core/theme/tokens.stylex';

/** A box in plot coordinates. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The measured type and spacing that place an annotation label. */
export interface AnnotationLabelMetrics {
  /** Font size of the supporting text style, in CSS px. */
  readonly fontSize: number;
  /** Line box of the supporting text style: the label's height, in CSS px. */
  readonly lineBox: number;
  /** `--spacing-1` in CSS px. */
  readonly gap: number;
}

// An average advance for the supporting font, in em. The box is an estimate,
// so a long label or wide glyphs can overflow it.
const CHAR_ADVANCE_EM = 0.6;

/** Estimated width of a label's box (0 when there's no label). */
export function annotationLabelWidth(
  label: string | undefined,
  metrics: AnnotationLabelMetrics,
): number {
  return label ? characterCount(label) * CHAR_ADVANCE_EM * metrics.fontSize : 0;
}

export const clamp = (v: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(v, hi));

const styles = stylex.create({
  text: {
    fill: colorVars['--color-text-secondary'],
    fontSize: typeScaleVars['--text-supporting-size'],
    fontWeight: typeScaleVars['--text-supporting-weight'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    // A halo in the surface color keeps the label readable over marks
    // without a measured backing box. The text's paint-order puts it under
    // the glyphs.
    stroke: colorVars['--color-background-surface'],
    strokeWidth: 3,
    strokeLinejoin: 'round',
  },
});

/** An annotation label, centered in its box, on a halo in the surface color. */
export function AnnotationLabel({box, text}: {box: Box; text: string}) {
  return (
    <g transform={`translate(${box.x},${box.y})`} pointerEvents="none">
      <text
        x={box.width / 2}
        y={box.height / 2}
        dominantBaseline="central"
        textAnchor="middle"
        paintOrder="stroke"
        {...stylex.props(styles.text)}>
        {text}
      </text>
    </g>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/annotationLabel.tsx
 * @output The label badge that annotation marks draw beside their line, and
 *   the helpers that size and clamp it inside the plot
 * @position Shared by `referenceLine()` and `trendLine()`
 */

// Badge dimensions — matches crosshair label style.
export const BADGE_H = 14;
const BADGE_RX = 3;
const LABEL_FONT_SIZE = 10;
// Rough per-glyph advance + horizontal padding for width estimation.
const LABEL_CHAR_W = 6.5;
const LABEL_PAD = 12;

export const clamp = (v: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(v, hi));

/** Estimated badge width for a label (0 when there's no label). */
export function labelWidth(label: string | undefined): number {
  return label ? label.length * LABEL_CHAR_W + LABEL_PAD : 0;
}

/**
 * The label badge, positioned by its top-left corner so callers can clamp it
 * into the plot uniformly regardless of orientation.
 */
export function AnnotationLabel({
  x,
  topY,
  width,
  color,
  text,
}: {
  x: number;
  topY: number;
  width: number;
  color: string;
  text: string;
}) {
  return (
    <g transform={`translate(${x},${topY})`} pointerEvents="none">
      <rect
        x={0}
        y={0}
        width={width}
        height={BADGE_H}
        rx={BADGE_RX}
        fill="var(--color-background-popover)"
        fillOpacity={0.85}
        stroke={color}
        strokeWidth={0.5}
      />
      <text
        x={width / 2}
        y={BADGE_H / 2}
        dy="0.35em"
        textAnchor="middle"
        fontSize={LABEL_FONT_SIZE}
        fontWeight={500}
        fill={color}>
        {text}
      </text>
    </g>
  );
}

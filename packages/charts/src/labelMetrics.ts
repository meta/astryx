// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file labelMetrics.ts
 * @input A hidden probe whose first child is a gap wide and one line high,
 *   and whose second child is 1em wide, in a label's text style
 * @output The label metrics it resolves to, and their comparison, for
 *   `useProbeMetric`
 * @position Read by ChartAxis through `useProbeMetric`; other chart parts
 *   that place labels from the theme's type and spacing can pass it too
 */

import type {LabelMetrics} from './categoryLabelFit';

function cssPixels(value: string): number {
  return value.endsWith('px') ? Number.parseFloat(value) : Number.NaN;
}

/** The label metrics `probe` resolves to, or undefined when they do not. */
export function readLabelMetrics(probe: Element): LabelMetrics | undefined {
  const [gapAndLeading, size] = probe.children;
  const box = getComputedStyle(gapAndLeading);
  const gap = cssPixels(box.width);
  const lineHeight = cssPixels(box.height);
  const fontSize = cssPixels(getComputedStyle(size).width);
  return Number.isFinite(gap) && fontSize > 0 && lineHeight > 0
    ? {gap, fontSize, lineHeight}
    : undefined;
}

export function sameLabelMetrics(a: LabelMetrics, b: LabelMetrics): boolean {
  return (
    a.gap === b.gap &&
    a.fontSize === b.fontSize &&
    a.lineHeight === b.lineHeight
  );
}

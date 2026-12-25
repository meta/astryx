// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/annotationLabel.tsx
 * @input A label's text, its box in the plot, and whether it covers a mark
 * @output The annotation label that reference lines and trend lines draw:
 *   secondary supporting text, on a surface backing when it covers a mark.
 *   Also the box-size estimate, the marker a mark with a label carries, and
 *   the render-context entry through which Chart gives utility marks the
 *   label metrics and the covered-mark test.
 * @position Shared by `referenceLine()` and `trendLine()`; Chart measures the
 *   metrics and draws the label pass
 */

import * as stylex from '@stylexjs/stylex';
import {characterCount} from '@astryxdesign/core/utils';
import {colorVars, typeScaleVars} from '@astryxdesign/core/theme/tokens.stylex';
import type {SeriesContext, SeriesDef} from '../types';
import {chartsKey} from '../sharedSlot';
import type {Box} from './markFootprint';

/** The measured type and spacing that place an annotation label. */
export interface AnnotationLabelMetrics {
  /** Font size of the supporting text style, in CSS px. */
  readonly fontSize: number;
  /** Line box of the supporting text style: the label's height, in CSS px. */
  readonly lineBox: number;
  /** `--spacing-1` in CSS px. */
  readonly gap: number;
}

/** Core's supporting style and `--spacing-1`, before the browser measures. */
export const DEFAULT_ANNOTATION_LABEL_METRICS: AnnotationLabelMetrics = {
  fontSize: 12,
  lineBox: 20,
  gap: 4,
};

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

/**
 * What Chart gives a utility mark for its annotation label: which pass is
 * drawing, the label metrics, and whether a box covers a mark of a series
 * that is not a utility mark.
 */
export interface AnnotationScene {
  /** `marks` draws lines and fills; `labels` draws only labels. */
  readonly phase: 'marks' | 'labels';
  readonly metrics: AnnotationLabelMetrics;
  readonly covers: (box: Box) => boolean;
}

// A registered key, so a copied Chart and the package's marks agree on it.
const ANNOTATION_SCENE = /* @__PURE__ */ chartsKey('annotation-scene', 1);

// A registered key, so a copied Chart and the package's marks agree on it.
const ANNOTATION_LABEL = /* @__PURE__ */ chartsKey('annotation-label', 1);

/**
 * Marks `def` as drawing an annotation label when `label` has text, and
 * returns `def`. Chart gives only marked marks the label pass and the metrics
 * probe, so a reference or trend line without a label costs nothing extra.
 */
export function withAnnotationLabel<T extends SeriesDef>(
  def: T,
  label: string | undefined,
): T {
  if (label) {
    (def as unknown as Record<symbol, string>)[ANNOTATION_LABEL] = def.type;
  }
  return def;
}

/** Whether `def` draws an annotation label, for its own type. */
export function hasAnnotationLabel(def: SeriesDef): boolean {
  return (
    Object.hasOwn(def, ANNOTATION_LABEL) &&
    (def as unknown as Record<symbol, string>)[ANNOTATION_LABEL] === def.type
  );
}

/** The render context for one pass of a utility mark. */
export function withAnnotationScene(
  ctx: SeriesContext,
  scene: AnnotationScene,
): SeriesContext {
  const next: SeriesContext & Record<symbol, unknown> = {
    ...ctx,
    [ANNOTATION_SCENE]: scene,
  };
  return next;
}

/**
 * The scene Chart put on a render context. A context without one, such as a
 * direct render call, draws lines and labels in one pass with Core's metrics,
 * and no label gets a backing.
 */
export function annotationSceneOf(ctx: SeriesContext): {
  readonly drawLines: boolean;
  readonly drawLabels: boolean;
  readonly metrics: AnnotationLabelMetrics;
  readonly covers: (box: Box) => boolean;
} {
  const scene = (ctx as unknown as Record<symbol, AnnotationScene | undefined>)[
    ANNOTATION_SCENE
  ];
  return {
    drawLines: scene?.phase !== 'labels',
    drawLabels: scene?.phase !== 'marks',
    metrics: scene?.metrics ?? DEFAULT_ANNOTATION_LABEL_METRICS,
    covers: scene?.covers ?? (() => false),
  };
}

const styles = stylex.create({
  text: {
    fill: colorVars['--color-text-secondary'],
    fontSize: typeScaleVars['--text-supporting-size'],
    fontWeight: typeScaleVars['--text-supporting-weight'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  backing: {
    fill: colorVars['--color-background-surface'],
  },
});

/**
 * An annotation label in its box. A label that covers a mark draws on a
 * borderless surface backing the size of its box.
 */
export function AnnotationLabel({
  box,
  text,
  backed,
}: {
  box: Box;
  text: string;
  backed: boolean;
}) {
  return (
    <g transform={`translate(${box.x},${box.y})`} pointerEvents="none">
      {backed && (
        <rect
          x={0}
          y={0}
          width={box.width}
          height={box.height}
          {...stylex.props(styles.backing)}
        />
      )}
      <text
        x={box.width / 2}
        y={box.height / 2}
        dominantBaseline="central"
        textAnchor="middle"
        {...stylex.props(styles.text)}>
        {text}
      </text>
    </g>
  );
}

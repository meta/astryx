// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/annotationLabelMetrics.tsx
 * @input A render function that draws a mark from its annotation label's
 *   metrics
 * @output That drawing, with the metrics as the browser resolves the theme,
 *   and the hidden probe that reads them
 * @position Client-only; `referenceLine()` and `trendLine()` render it only
 *   when they have a label
 */

'use client';

import {useMemo, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  spacingVars,
  typeScaleVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {readLabelMetrics, sameLabelMetrics} from '../labelMetrics';
import {useProbeMetric} from '../probeMetric';
import type {AnnotationLabelMetrics} from './annotationLabel';

const styles = stylex.create({
  metricProbe: {
    visibility: 'hidden',
  },
  supportingType: {
    fontSize: typeScaleVars['--text-supporting-size'],
    fontWeight: typeScaleVars['--text-supporting-weight'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  gapAndLeading: {
    width: spacingVars['--spacing-1'],
    height: '1lh',
  },
  fontSize: {
    width: '1em',
    height: 1,
  },
});

// Core's supporting text style and `--spacing-1`, before the first read.
const DEFAULT_METRICS = {gap: 4, fontSize: 12, lineHeight: 20};

/**
 * Draws `children` with the supporting text style's font size and line height
 * and `--spacing-1`, as the browser resolves them for the chart, starting
 * from Core's values.
 */
export function WithAnnotationLabelMetrics({
  children,
}: {
  children: (metrics: AnnotationLabelMetrics) => ReactNode;
}) {
  const {value, probeRef} = useProbeMetric(
    DEFAULT_METRICS,
    readLabelMetrics,
    sameLabelMetrics,
  );
  const metrics = useMemo(
    () => ({
      gap: value.gap,
      fontSize: value.fontSize,
      lineBox: value.lineHeight,
    }),
    [value],
  );
  return (
    <>
      {children(metrics)}
      <g
        ref={probeRef}
        aria-hidden="true"
        {...stylex.props(styles.metricProbe, styles.supportingType)}>
        <rect {...stylex.props(styles.gapAndLeading)} />
        <rect {...stylex.props(styles.fontSize)} />
      </g>
    </>
  );
}

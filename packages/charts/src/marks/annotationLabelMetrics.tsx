// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/annotationLabelMetrics.tsx
 * @input The theme's supporting text style and `--spacing-1`, read from a
 *   hidden probe in the chart's SVG
 * @output The measured annotation label metrics, and the probe that Chart
 *   renders to read them
 * @position Client-only; Chart uses it when a series draws an annotation label
 */

'use client';

import {useCallback, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {observeResize} from '@astryxdesign/core/utils';
import {
  spacingVars,
  typeScaleVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {DEFAULT_ANNOTATION_LABEL_METRICS} from './annotationLabel';

const styles = stylex.create({
  probe: {
    visibility: 'hidden',
  },
  type: {
    fontSize: typeScaleVars['--text-supporting-size'],
    fontWeight: typeScaleVars['--text-supporting-weight'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
  gapAndLineBox: {
    width: spacingVars['--spacing-1'],
    height: '1lh',
  },
  fontSize: {
    width: '1em',
    height: 1,
  },
});

function cssPixels(value: string): number {
  return value.endsWith('px') ? Number.parseFloat(value) : Number.NaN;
}

/**
 * The label metrics as the browser resolves the theme, read from a hidden
 * probe that `probeRef` attaches to. Until the first read, and where the
 * browser does not lay out the probe, Core's values apply.
 */
export function useAnnotationLabelMetrics() {
  const [metrics, setMetrics] = useState(DEFAULT_ANNOTATION_LABEL_METRICS);
  const probeRef = useCallback((node: SVGGElement | null) => {
    if (!node) {
      return;
    }
    const [gapAndLineBox, size] = node.children;
    const read = () => {
      const box = getComputedStyle(gapAndLineBox);
      const gap = cssPixels(box.width);
      const lineBox = cssPixels(box.height);
      const fontSize = cssPixels(getComputedStyle(size).width);
      if (!Number.isFinite(gap) || !(fontSize > 0) || !(lineBox > 0)) {
        return;
      }
      setMetrics(previous =>
        gap === previous.gap &&
        lineBox === previous.lineBox &&
        fontSize === previous.fontSize
          ? previous
          : {gap, fontSize, lineBox},
      );
    };
    const stopBox = observeResize(gapAndLineBox, read);
    const stopSize = observeResize(size, entry => {
      if (entry.contentRect) {
        read();
      }
    });
    return () => {
      stopBox();
      stopSize();
    };
  }, []);
  return {metrics, probeRef};
}

/** The hidden probe that `useAnnotationLabelMetrics` reads. */
export function AnnotationLabelProbe({
  probeRef,
}: {
  probeRef: (node: SVGGElement | null) => void;
}) {
  return (
    <g
      ref={probeRef}
      aria-hidden="true"
      {...stylex.props(styles.probe, styles.type)}>
      <rect {...stylex.props(styles.gapAndLineBox)} />
      <rect {...stylex.props(styles.fontSize)} />
    </g>
  );
}

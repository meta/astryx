// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file categoryLabelTargets.tsx
 * @input The targets of shortened category labels and the svg's anchor name
 * @output Exports `CategoryLabelTargetLayer`, the targets after the svg, and
 *   `CategoryLabelTargetsInSvg`, the same targets inside an axis for browsers
 *   without CSS anchor positioning
 * @position Rendered by Chart after its svg and by ChartAxis inside its
 *   group. Each draws a target for every shortened label that draws a glyph,
 *   in the first render that draws the label.
 */

import {
  SvgTruncationTarget,
  TruncationTarget,
} from './internal/TruncationTarget';
import type {LabelTarget} from './labelRoom';

export function CategoryLabelTargetLayer({
  targets,
  anchorName,
}: {
  targets: readonly LabelTarget[];
  anchorName: string;
}) {
  return (
    <>
      {targets.map(target => (
        <TruncationTarget
          key={target.key}
          anchorName={anchorName}
          box={target.box}
          rotation={target.rotation}
          text={target.text}
        />
      ))}
    </>
  );
}

export function CategoryLabelTargetsInSvg({
  targets,
}: {
  targets: readonly LabelTarget[];
}) {
  return (
    <>
      {targets.map(target => (
        <SvgTruncationTarget
          key={target.key}
          box={target.box}
          rotation={target.rotation}
          text={target.text}
        />
      ))}
    </>
  );
}

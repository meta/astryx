// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ProgressBarMarkTooltip.tsx
 * @input Uses React, Tooltip, a mark's ref and its label
 * @output Default-exports the Tooltip for a labeled mark, attached beside it
 * @position Split out of ProgressBar so the Tooltip only loads when a mark is
 *   actually rendered — a ProgressBar with no marks never bundles the Tooltip
 *   chunk. It attaches to the mark through its ref, so the mark stays mounted
 *   and keeps its focus when this module loads.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/ProgressBar/ProgressBarMarkTick.tsx (the module loader and the mark)
 * - /packages/core/src/ProgressBar/ProgressBar.test.tsx
 */

import type {ReactElement, RefObject} from 'react';
import {Tooltip} from '../Tooltip/Tooltip';
import {
  TooltipPresentInterestContext,
  type TooltipPresentInterestState,
} from '../Tooltip/tooltipPresentInterest';

export interface ProgressBarMarkTooltipProps {
  /** The mark's accessible name / visible tooltip text. */
  content: string;
  /** The mark the tooltip anchors to. */
  anchorRef: RefObject<HTMLElement | null>;
  /** The hover, tap or focus made before this module loaded, answered once. */
  interestRef: RefObject<TooltipPresentInterestState>;
}

export default function ProgressBarMarkTooltip({
  content,
  anchorRef,
  interestRef,
}: ProgressBarMarkTooltipProps): ReactElement {
  return (
    <TooltipPresentInterestContext value={interestRef}>
      <Tooltip
        content={content}
        placement="above"
        focusTrigger="always"
        anchorRef={anchorRef}
      />
    </TooltipPresentInterestContext>
  );
}

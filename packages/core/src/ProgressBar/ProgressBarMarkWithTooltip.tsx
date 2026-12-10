// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ProgressBarMarkWithTooltip.tsx
 * @input A mark's label, a function that renders its tick element, and the
 *   lazy Tooltip
 * @output Exports ProgressBarMarkWithTooltip, a mark with its lazy Tooltip
 * @position Internal to ProgressBar. It keeps the state that remembers a
 *   tooltip that did not load, so ProgressBar itself stays presentational.
 */

import {
  useState,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import {LazySurfaceBoundary} from '../utils/lazySurface';

/**
 * A mark with its lazy tooltip. When the tooltip does not load, the bare mark
 * stays, and the next hover or focus on it loads the tooltip again.
 */
export function ProgressBarMarkWithTooltip({
  label,
  renderMark,
  Tooltip,
}: {
  label: string;
  renderMark: (retryTooltip?: () => void) => ReactElement;
  Tooltip: ComponentType<{content: string; children: ReactElement}>;
}) {
  const [isTooltipUnavailable, setIsTooltipUnavailable] = useState(false);
  const markEl = renderMark(
    isTooltipUnavailable ? () => setIsTooltipUnavailable(false) : undefined,
  );
  return (
    <LazySurfaceBoundary
      component="ProgressBar"
      fallback={markEl}
      resetKey={!isTooltipUnavailable}
      onLoadFailure={() => setIsTooltipUnavailable(true)}>
      <Tooltip content={label}>{markEl}</Tooltip>
    </LazySurfaceBoundary>
  );
}

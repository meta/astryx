// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TooltipMediaContent.tsx
 * @input The tooltip's content, its surface element, and whether it shows
 * @output Exports `TooltipMediaContent`: the content with the tokens of the
 *   media side that reads on the tooltip surface
 * @position Internal to Tooltip. It reads no resolved theme tokens.
 */

import type {ReactNode, RefObject} from 'react';
import {TooltipMediaSide} from './tooltipSurfaceSide';

/**
 * Content on the tooltip surface, with the tokens of the media side that
 * reads on it. Token-colored content, such as `Text`, otherwise resolves
 * against the page theme and can take the surface's own color. Inherited
 * text keeps the `tooltip` surface's color, and a MediaTheme inside the
 * content sets its own side for what it holds.
 *
 * Until a side is measured, text and icon tokens take the surface's own text
 * color, which reads on the surface in every theme.
 */
export function TooltipMediaContent({
  surfaceRef,
  isShown,
  children,
}: {
  surfaceRef: RefObject<HTMLElement | null>;
  isShown: boolean;
  children: ReactNode;
}): ReactNode {
  return (
    <TooltipMediaSide surfaceRef={surfaceRef} isShown={isShown}>
      {children}
    </TooltipMediaSide>
  );
}

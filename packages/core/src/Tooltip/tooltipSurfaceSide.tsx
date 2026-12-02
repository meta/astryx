// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tooltipSurfaceSide.tsx
 * @input The tooltip's surface element, whether it shows, and the content
 * @output Exports `TooltipMediaSide`: the content with the tokens of the media
 *   side that reads on the tooltip surface
 * @position Internal to Tooltip. The page's tooltips load this module after
 *   the first paint, so the color measurement adds no code to a page's first
 *   load. It does not resolve theme tokens: the resolver's modules are also
 *   reachable from the first load, so a bundler would keep them there.
 */

import type {ReactNode, RefObject} from 'react';
import {useSurfaceMediaMode} from '../hooks/useAutoMediaMode';
import {pickInvertedSide, type MediaSidePicker} from '../hooks/mediaSide';
import {TooltipMediaTokens} from './TooltipMediaTokens';

/**
 * The page's primary text is not the color this surface uses. So only the two
 * on-colors compete, and the content always gets a media side.
 */
const pickTooltipSide: MediaSidePicker = (
  background,
  _ambient,
  onDark,
  onLight,
) => pickInvertedSide(background, null, onDark, onLight);

/**
 * The content with the media side that reads on the tooltip surface. When
 * the tooltip shows, the side is measured on its surface in a layout Effect,
 * so the shown frame paints with it. Before a measurement, text and icon
 * tokens take the surface's own text color.
 */
export function TooltipMediaSide({
  surfaceRef,
  isShown,
  children,
}: {
  surfaceRef: RefObject<HTMLElement | null>;
  isShown: boolean;
  children: ReactNode;
}): ReactNode {
  const measured = useSurfaceMediaMode(surfaceRef, isShown, pickTooltipSide);
  const side =
    measured === 'dark' || measured === 'light' ? measured : 'surface';
  return <TooltipMediaTokens mode={side}>{children}</TooltipMediaTokens>;
}

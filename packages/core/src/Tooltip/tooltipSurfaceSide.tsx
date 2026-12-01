// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tooltipSurfaceSide.tsx
 * @input The tooltip's surface element, whether it shows, the side to use
 *   when the theme gives none, and the content
 * @output Exports `TooltipMediaSide`: the content with the tokens of the media
 *   side that reads on the tooltip surface
 * @position Internal to Tooltip. The page's tooltips load this module after
 *   the first paint, so the theme resolver and the color measurement add no
 *   code to a page's first load.
 */

import type {ReactNode, RefObject} from 'react';
import {useSurfaceMediaMode} from '../hooks/useAutoMediaMode';
import {pickInvertedSide, type MediaSidePicker} from '../hooks/mediaSide';
import {invertedSideIn} from '../theme/invertedSurfaceSide';
import {useTheme} from '../theme/useTheme';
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
 * The content with the media side that reads on the tooltip surface. Before
 * a measurement, the side comes from the theme's inverted surface in the
 * scheme the page draws in, by the measurement's rule, else `fallback`. Once
 * the tooltip shows, the side is measured on the painted surface before that
 * frame paints.
 */
export function TooltipMediaSide({
  surfaceRef,
  isShown,
  fallback,
  children,
}: {
  surfaceRef: RefObject<HTMLElement | null>;
  isShown: boolean;
  fallback: 'dark' | 'light';
  children: ReactNode;
}): ReactNode {
  const {tokens} = useTheme();
  const measured = useSurfaceMediaMode(surfaceRef, isShown, pickTooltipSide);
  const side =
    measured === 'dark' || measured === 'light'
      ? measured
      : (invertedSideIn(tokens, '--color-background-inverted') ?? fallback);
  return <TooltipMediaTokens mode={side}>{children}</TooltipMediaTokens>;
}

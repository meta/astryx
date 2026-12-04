// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TooltipSurfaceMedia.tsx
 * @input The tooltip content element and its children
 * @output The children in the MediaTheme side that reads on the tooltip's
 *   inverted surface, with one text color
 * @position Tooltip's use of Toast's building blocks: the painted surface's
 *   side (`useSurfaceMediaMode` with `pickInvertedSide`) in a MediaTheme,
 *   and, until it is measured, the dark side with the light side named for a
 *   dark page (MediaDarkPage), so the theme's CSS draws either page right.
 */

import type {ReactNode, RefObject} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import {MediaDarkPage} from '../theme/MediaDarkPage';
import {MediaTheme} from '../theme/MediaTheme';
import {useSurfaceMediaMode} from '../hooks/useAutoMediaMode';
import {pickInvertedSide} from '../hooks/mediaSide';

// As Toast's text: restate the tokens as well as the color, so a caller's
// text follows the side too. Secondary and accent take the one color.
const styles = stylex.create({
  side: {
    display: 'contents',
  },
  onDark: {
    '--color-text-primary': colorVars['--color-on-dark'],
    '--color-text-secondary': colorVars['--color-on-dark'],
    '--color-text-accent': colorVars['--color-on-dark'],
    '--color-icon-primary': colorVars['--color-on-dark'],
    '--color-icon-secondary': colorVars['--color-on-dark'],
    '--color-icon-accent': colorVars['--color-on-dark'],
    color: colorVars['--color-on-dark'],
  },
  onLight: {
    '--color-text-primary': colorVars['--color-on-light'],
    '--color-text-secondary': colorVars['--color-on-light'],
    '--color-text-accent': colorVars['--color-on-light'],
    '--color-icon-primary': colorVars['--color-on-light'],
    '--color-icon-secondary': colorVars['--color-on-light'],
    '--color-icon-accent': colorVars['--color-on-light'],
    color: colorVars['--color-on-light'],
  },
});

export function TooltipSurfaceMedia({
  contentRef,
  children,
}: {
  contentRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}): ReactNode {
  // The measurement runs before the tooltip first paints.
  const measured = useSurfaceMediaMode(contentRef, true, pickInvertedSide);
  const side = measured ?? 'dark';
  return (
    <MediaDarkPage side={measured == null ? 'light' : null}>
      <MediaTheme mode={side}>
        <div
          {...stylex.props(
            styles.side,
            side === 'dark' ? styles.onDark : styles.onLight,
          )}>
          {children}
        </div>
      </MediaTheme>
    </MediaDarkPage>
  );
}

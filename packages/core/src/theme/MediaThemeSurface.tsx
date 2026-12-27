// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file theme/MediaThemeSurface.tsx
 * @input A side ("dark" | "light" | "off"), the side it takes on a dark page
 *   when that differs, an optional ref, and children
 * @output The element that applies one media side's theme scope to its
 *   children: the surface marker, the dark-page side, the side's text
 *   color, and the StyleX marker inline code reads
 * @position Internal fixed-mode theme application, used by MediaTheme and
 *   Toast. It measures nothing. Not exported from the theme barrel or
 *   the package.
 */

import type {ReactNode, Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from './tokens.stylex';
import {dataAttr} from '../naming';
import {mediaDarkPageAttribute} from '../privateAttributes/mediaDarkPage';
import {mediaSurfaceMarker} from './mediaSurface.stylex';

const styles = stylex.create({
  root: {
    display: 'contents',
  },
  active: {
    color: colorVars['--color-text-primary'],
  },
});

export interface MediaThemeSurfaceProps {
  side: 'dark' | 'light' | 'off';
  /** The side the surface takes on a dark page, where it differs. */
  darkPageSide?: 'dark' | 'light' | null;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

export function MediaThemeSurface({
  side,
  darkPageSide = null,
  ref,
  children,
}: MediaThemeSurfaceProps): ReactNode {
  // "off" keeps the element — and therefore the React tree and the DOM
  // structure — identical, so a surface can switch its media context on and
  // off without remounting its children.
  return (
    <div
      ref={ref}
      {...(side === 'off' ? null : {[dataAttr('media')]: side})}
      {...(side === 'off' || darkPageSide == null
        ? null
        : mediaDarkPageAttribute(darkPageSide))}
      {...stylex.props(
        // Inline code inside the surface styles itself for it through
        // stylex.when.ancestor('[data-astryx-media]', mediaSurfaceMarker).
        mediaSurfaceMarker,
        styles.root,
        side !== 'off' && styles.active,
      )}>
      {children}
    </div>
  );
}

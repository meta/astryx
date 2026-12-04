// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file theme/MediaThemeSurface.tsx
 * @input A side ("dark" | "light" | "off"), an optional ref, and children
 * @output The element that applies one media side's theme scope to its
 *   children: the surface marker, the dark-page side MediaDarkPage names,
 *   and the side's text color
 * @position Internal fixed-mode theme application, used by MediaTheme and
 *   Toast. It measures nothing. Not exported from the theme barrel or
 *   the package.
 */

import type {ReactNode, Ref} from 'react';
import * as stylex from '@stylexjs/stylex';
import {colorVars} from './tokens.stylex';
import {dataAttr} from '../naming';
import {MediaDarkPage, useMediaDarkPageAttribute} from './MediaDarkPage';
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
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

export function MediaThemeSurface({
  side,
  ref,
  children,
}: MediaThemeSurfaceProps): ReactNode {
  // A surface whose side differs on a dark page names that side too, until
  // it knows the page's scheme.
  const darkPage = useMediaDarkPageAttribute();

  // "off" keeps the element — and therefore the React tree and the DOM
  // structure — identical, so a surface can switch its media context on and
  // off without remounting its children.
  return (
    <div
      ref={ref}
      {...(side === 'off' ? null : {[dataAttr('media')]: side})}
      {...(side === 'off' ? null : darkPage)}
      {...stylex.props(
        mediaSurfaceMarker,
        styles.root,
        side !== 'off' && styles.active,
      )}>
      {/* Surfaces nested inside take their own sides. Always rendered, so
          the children keep their place in the tree when the side clears. */}
      <MediaDarkPage side={null}>{children}</MediaDarkPage>
    </div>
  );
}

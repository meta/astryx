// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TooltipMediaTokens.tsx
 * @input A media side and the tooltip's content
 * @output Exports `TooltipMediaTokens`: the content with that side's tokens
 * @position Internal to Tooltip. The tooltip's own text color is a theme
 *   target, so its content takes a side's tokens but not MediaTheme's text
 *   color, and the surface's text color before a side is known. It imports
 *   no theme resolver, so the wrapper adds little code.
 */

import type {ReactElement, ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {dataAttr} from '../naming';
import {colorVars} from '../theme/tokens.stylex';

const styles = stylex.create({
  root: {
    display: 'contents',
  },
  // The theme's tooltip text roles, which read on the tooltip surface.
  tooltipColor: {
    [colorVars['--color-text-primary']]: colorVars['--color-tooltip-text'],
    [colorVars['--color-text-secondary']]:
      colorVars['--color-tooltip-text-secondary'],
    [colorVars['--color-text-accent']]:
      colorVars['--color-tooltip-text-accent'],
    [colorVars['--color-icon-primary']]: colorVars['--color-tooltip-text'],
    [colorVars['--color-icon-secondary']]:
      colorVars['--color-tooltip-text-secondary'],
    [colorVars['--color-icon-accent']]:
      colorVars['--color-tooltip-text-accent'],
    [colorVars['--color-accent']]: colorVars['--color-tooltip-text-accent'],
  },
  // Before a side is known, the content colors take the surface's own text
  // color, which the theme sets to read on the surface.
  surfaceColor: {
    [colorVars['--color-text-primary']]: 'currentColor',
    [colorVars['--color-text-secondary']]: 'currentColor',
    [colorVars['--color-text-accent']]: 'currentColor',
    [colorVars['--color-icon-primary']]: 'currentColor',
    [colorVars['--color-icon-secondary']]: 'currentColor',
    [colorVars['--color-icon-accent']]: 'currentColor',
    [colorVars['--color-accent']]: 'currentColor',
  },
});

/**
 * A media side's tokens without MediaTheme's text color. Children that read
 * tokens, such as `Text`, take the side's values, and inherited text keeps
 * the color of the surface around it. With `surface`, text and icon tokens
 * take the surface's own text color instead, for the time before a side is
 * known.
 */
export function TooltipMediaTokens({
  mode,
  children,
}: {
  mode: 'dark' | 'light' | 'surface' | 'tooltip';
  children: ReactNode;
}): ReactElement {
  return (
    <div
      {...(mode === 'surface' || mode === 'tooltip'
        ? null
        : {[dataAttr('media')]: mode})}
      {...stylex.props(
        styles.root,
        mode === 'surface' && styles.surfaceColor,
        mode === 'tooltip' && styles.tooltipColor,
      )}>
      {children}
    </div>
  );
}

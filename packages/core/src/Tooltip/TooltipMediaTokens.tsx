// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TooltipMediaTokens.tsx
 * @input A media side and the tooltip's content
 * @output Exports `TooltipMediaTokens`: the content with that side's tokens
 * @position Internal to Tooltip. The tooltip's own text color is a theme
 *   target, so its content takes a side's tokens but not MediaTheme's text
 *   color. It imports no theme resolver, so the wrapper adds little code.
 */

import type {ReactElement, ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {dataAttr} from '../naming';

const styles = stylex.create({
  root: {
    display: 'contents',
  },
});

/**
 * A media side's tokens without MediaTheme's text color. Children that read
 * tokens, such as `Text`, take the side's values, and inherited text keeps
 * the color of the surface around it.
 */
export function TooltipMediaTokens({
  mode,
  children,
}: {
  mode: 'dark' | 'light' | 'off';
  children: ReactNode;
}): ReactElement {
  return (
    <div
      {...(mode === 'off' ? null : {[dataAttr('media')]: mode})}
      {...stylex.props(styles.root)}>
      {children}
    </div>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file fieldBox.ts
 * @input A control box's own theme props
 * @output withFieldBox, which adds the shared `field-box` theme target and the
 *   box's forced-colors focus edge, and fieldBoxStyles, that edge alone
 * @position Internal helper; the inputs apply it to the box they paint
 */

import * as stylex from '@stylexjs/stylex';
import {themeProps, type ThemeProps} from '../utils/themeProps';

export const fieldBoxStyles = stylex.create({
  // Forced colors drop the focus ring, so the border is the only focus paint
  // there, and a theme can remove it. This draws the same line over the
  // border's outer pixel. The variable is `initial` while the box draws no
  // focus paint, which makes the outline `none`.
  focusEdge: {
    outline: {
      default: null,
      '@media (forced-colors: active)': '1px solid var(--_field-focus-border)',
    },
    outlineOffset: {
      default: null,
      '@media (forced-colors: active)': -1,
    },
  },
});

/**
 * Add the `field-box` target beside an input's own target. The box reflects
 * `size` and `status` through its own theme props. `isBox` is false where the
 * control paints no input box.
 */
export function withFieldBox(own: ThemeProps, isBox = true): ThemeProps {
  return isBox
    ? {
        ...own,
        className: `${own.className} ${themeProps('field-box').className} ${stylex.props(fieldBoxStyles.focusEdge).className}`,
      }
    : own;
}

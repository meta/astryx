// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file fieldBox.ts
 * @input A control box's own theme props
 * @output withFieldBox, which adds the shared `field-box` theme target
 * @position Internal helper; the inputs apply it to the box they paint
 */

import {themeProps, type ThemeProps} from '../utils/themeProps';

/**
 * Add the `field-box` target beside an input's own target. The box reflects
 * `size` and `status` through its own theme props. `isBox` is false where the
 * control paints no input box.
 */
export function withFieldBox(own: ThemeProps, isBox = true): ThemeProps {
  return isBox
    ? {
        ...own,
        className: `${own.className} ${themeProps('field-box').className}`,
      }
    : own;
}

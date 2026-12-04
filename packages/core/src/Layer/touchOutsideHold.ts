// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchOutsideHold.ts
 * @input The input hold's `'outside'` scope, the outside pan test and the
 *   outside dismissal count
 * @output holdMenuTouchOutside, which an anchored menu passes to
 *   usePopoverInternal's `touchOutsideHold`
 * @position Layer runtime helper for menus. It keeps the input hold out of
 *   the module graph of a popover that is not a menu.
 */

import {holdInput} from './inputHold';
import {hasPanBegun, noteOutsideDismissal} from './outsidePress';

/**
 * Holds input outside `layer` while it is shown, and returns the release.
 * `owner` is the control that opens it; `onOutside` closes it.
 */
export type TouchOutsideHold = (
  layer: Element,
  owner: Element | null,
  onOutside: () => void,
) => () => void;

/**
 * A finger's or a pen's tap outside the menu closes it at its lift, as a
 * native menu's does, and no control beneath it that acts on a click gets the
 * tap. A pan still scrolls the page. A native control that acts on the touch
 * itself, such as a range input, still can. A press inside a closed shadow
 * root that holds the menu counts as inside.
 */
export const holdMenuTouchOutside: TouchOutsideHold = (
  layer,
  owner,
  onOutside,
) =>
  holdInput(layer, {
    scope: 'outside',
    owner,
    hasPanBegun,
    onOutside: () => {
      noteOutsideDismissal(layer.ownerDocument);
      onOutside();
    },
  });

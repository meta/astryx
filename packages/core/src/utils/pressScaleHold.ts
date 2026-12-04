// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pressScaleHold.ts
 * @input A control that scales on a press, such as a Button
 * @output holdPressScaleAtRest, a counted hold that keeps the control's press
 *   scale at 1 until every holder releases it
 * @position The one writer of `--_astryx-press-scale` on a control at run
 *   time. An open popover holds its anchor (Popover/usePopover.tsx), and a
 *   row holds its delegated control for a pointer press
 *   (hooks/useClickableContainer.ts).
 */

import {sharedWeakMap} from './sharedRealm';

/**
 * The factor a control scales by on a press. Button and the selector
 * triggers fall back to their own scale. Each sets it to `initial` on
 * itself, so a value on a control around it does not reach it.
 */
const PRESS_SCALE_PROPERTY = '--_astryx-press-scale';

// The popover's registered name, so a copy of Core that holds an anchor
// through its own popover module shares the same count.
const holds = sharedWeakMap<HTMLElement, number>(
  'popover/use-popover/anchor-holds',
  1,
);

/**
 * Keeps `control`'s press scale at 1 until the returned release runs. More
 * than one holder can hold the same control; the scale comes back when the
 * last one releases. A release runs once.
 */
export function holdPressScaleAtRest(control: HTMLElement): () => void {
  const count = holds.get(control) ?? 0;
  holds.set(control, count + 1);
  if (count === 0) {
    control.style.setProperty(PRESS_SCALE_PROPERTY, '1');
  }
  let isHeld = true;
  return () => {
    if (!isHeld) {
      return;
    }
    isHeld = false;
    const left = (holds.get(control) ?? 1) - 1;
    if (left > 0) {
      holds.set(control, left);
      return;
    }
    holds.delete(control);
    control.style.removeProperty(PRESS_SCALE_PROPERTY);
  };
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file takeMousePressInFlight.ts
 * @input A menu press model's trigger context and the gesture counter's
 *   record of the mouse press in flight
 * @output Takes a mouse press that began before the menu showed into the
 *   state that the trigger's own press-open reaches
 * @position Imported only by DropdownMenu, so the other users of the press
 *   model load none of it
 */

import {unclaimedMousePressInFlight} from '../Layer/gestureCounter';
import type {MenuTriggerContext} from '../hooks/useMenuPress';

/**
 * Takes the mouse press in flight that no layer claimed, as the trigger's
 * own press-open would, when the menu shows under it. The press model then
 * calls the menu's `onTriggerPress`, which must report the menu open without
 * toggling it.
 */
export function takeMousePressInFlight(ctx: MenuTriggerContext): void {
  const {isEnabled = true} = ctx.optionsRef.current;
  if (!isEnabled || ctx.gestureRef.current.phase !== 'idle') {
    return;
  }
  const down = unclaimedMousePressInFlight();
  // The checks of the trigger's own press-open. Control-click is the context
  // menu's on macOS.
  if (
    down == null ||
    down.button !== 0 ||
    down.ctrlKey ||
    ctx.takeIgnoredPointer(down.pointerId)
  ) {
    return;
  }
  ctx.setTriggerPress('mouse');
  ctx.attach(down.pointerId);
  ctx.setLastPointerEvent(down);
  ctx.step(
    {
      type: 'down',
      target: 'trigger',
      pointerType: 'mouse',
      row: null,
      time: Date.now(),
    },
    down,
  );
}

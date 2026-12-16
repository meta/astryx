// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file buttonHold.ts
 * @input A finger's or a pen's contact on a Button that the shared press
 *   controller (utils/pressFeedback.ts) follows. A long press that fires
 *   claims the contact (utils/pressClaim.ts). The window's contextmenu.
 * @output registerButtonHold and markHoldButton
 * @position Button calls registerButtonHold as it loads, and marks the
 *   element it renders with markHoldButton. Its stand-in click is
 *   utils/browserClickWait.ts's clickForLift, which arms the shared click
 *   guard (utils/clickGuard.ts).
 */

import {clickForLift} from '../utils/browserClickWait';
import {watchPressClaims} from '../utils/pressClaim';
import {installBoxHold} from '../utils/pressFeedback';
import {isPrimaryClick} from '../utils/primaryClick';

const buttons = new WeakSet<Element>();

/** A ref for the element each Button renders. */
export function markHoldButton(element: Element | null): void {
  if (element != null) {
    buttons.add(element);
  }
}

/**
 * The `<button>` Button that a press on `target` lands on: `surface` itself,
 * or one inside it that the surface delegates its press to, such as an Item
 * row's end-content Button. A link Button keeps the browser's own long press.
 */
function holdButtonAt(
  target: EventTarget | null,
  surface: HTMLElement,
): HTMLElement | null {
  const button = (target as Element | null)?.closest?.('button') ?? null;
  return button != null && buttons.has(button) && surface.contains(button)
    ? button
    : null;
}

/**
 * Starts the hold of the contact that lands on a Button. Returns the call
 * for the contact's end, or null.
 */
function holdButton(
  surface: HTMLElement,
  target: EventTarget | null,
  press: PointerEvent,
): ((isStillLift: boolean) => void) | null {
  const button = holdButtonAt(target, surface);
  const view = surface.ownerDocument.defaultView;
  // A pen's barrel or eraser button is not a press.
  if (button == null || !isPrimaryClick(press) || view == null) {
    return null;
  }
  let isClaimed = false;
  const stopClaims = watchPressClaims(() => {
    isClaimed = true;
  });
  // Android Chrome opens its menu on a long press and sends no click. The
  // window hears the menu after every element around the Button, so a menu
  // that one of them handled stays theirs. Only a touch's or a pen's menu
  // inside the Button is this hold's: a mouse's or a keyboard's is not.
  let isMenuOurs = false;
  const onMenu = (menu: Event) => {
    const {pointerType} = menu as Partial<PointerEvent>;
    if (
      !menu.defaultPrevented &&
      (pointerType === 'touch' || pointerType === 'pen') &&
      button.contains(menu.target as Node | null)
    ) {
      menu.preventDefault();
      isMenuOurs = true;
    }
  };
  view.addEventListener('contextmenu', onMenu);
  return isStillLift => {
    view.removeEventListener('contextmenu', onMenu);
    stopClaims();
    // A long press around the Button that acted, such as a row's, is what
    // the hold did. Its detector cancels the lift's touchend, so iOS sends
    // no click either.
    if (isClaimed || !isStillLift || !isMenuOurs) {
      return;
    }
    // The browser sends no click after a long press's contextmenu, so the
    // Button clicks now. The shared click guard swallows a late click from
    // the browser for this lift.
    if (button.isConnected) {
      clickForLift(button);
    }
  };
}

/**
 * Installs Button's hold into the shared press controller. Button calls it
 * as its module loads.
 */
export function registerButtonHold(): void {
  installBoxHold({start: holdButton, endWaits: () => {}});
}

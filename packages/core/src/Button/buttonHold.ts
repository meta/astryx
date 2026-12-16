// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file buttonHold.ts
 * @input A finger's or a pen's contact on a Button that the shared press
 *   controller (utils/pressFeedback.ts) follows. A long press that fires
 *   claims the contact (utils/pressClaim.ts). The window's contextmenu.
 * @output registerButtonHold and markHoldButton
 * @position Button calls registerButtonHold as it loads, and marks the
 *   element it renders with markHoldButton. Its click is utils/liftClick.ts,
 *   so a page of Buttons loads neither utils/clickGuard.ts nor
 *   utils/browserClickWait.ts.
 */

import {clickOnceForLift} from '../utils/liftClick';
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
 * Starts the hold of the contact on `surface`, when it is a Button. Returns
 * the call for the contact's end, or null.
 */
function holdButton(
  surface: HTMLElement,
  _target: EventTarget | null,
  press: PointerEvent,
): ((isStillLift: boolean) => void) | null {
  const view = surface.ownerDocument.defaultView;
  // A link Button keeps the browser's own long press. A pen's barrel or
  // eraser button is not a press.
  if (
    !buttons.has(surface) ||
    surface.tagName !== 'BUTTON' ||
    !isPrimaryClick(press) ||
    view == null
  ) {
    return null;
  }
  let isClaimed = false;
  const stopClaims = watchPressClaims(() => {
    isClaimed = true;
  });
  // Android Chrome opens its menu on a long press and sends no click. The
  // window hears the menu after every element around the Button, so a menu
  // that one of them handled stays theirs. A mouse's menu, and a menu
  // outside the Button, are not this hold's.
  let isMenuOurs = false;
  const onMenu = (menu: Event) => {
    if (
      !menu.defaultPrevented &&
      (menu as Partial<PointerEvent>).pointerType !== 'mouse' &&
      surface.contains(menu.target as Node | null)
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
    // Button clicks now. A late click from the browser for this lift is
    // swallowed.
    if (surface.isConnected) {
      clickOnceForLift(surface);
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

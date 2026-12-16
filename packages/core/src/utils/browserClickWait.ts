// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file browserClickWait.ts
 * @input An element a tap's lift released on, and the control that acts on
 *   its click
 * @output BROWSER_CLICK_WAIT_MS, awaitBrowserClick, clickForLift and
 *   clickAndReport
 * @position The wait for the browser's click after a tap, shared by
 *   Switch/useSwitchTouch.ts and SegmentedControl/useSegmentedTouchTracking.ts.
 *   The wait itself lives in utils/liftClick.ts. clickForLift arms
 *   utils/clickGuard.ts for a late click.
 *
 * SYNC: When modified, update browserClickWait.test.ts.
 */

import {armClickGuard, withoutClickGuard} from './clickGuard';

export {
  BROWSER_CLICK_WAIT_MS,
  awaitBrowserClick,
  type BrowserClickWaitHandlers,
} from './liftClick';

/**
 * Click `element` (its own `click()`, so its activation behavior and every
 * handler run as for any click) and report whether a handler cancelled it.
 * The event is read from a capture listener that exists only for the call.
 */
export function clickAndReport(element: HTMLElement): boolean {
  const view = element.ownerDocument.defaultView;
  let clicked: Event | null = null;
  const grab = (event: Event) => {
    if (clicked == null && event.target === element) {
      clicked = event;
    }
  };
  view?.addEventListener('click', grab, true);
  try {
    element.click();
  } finally {
    view?.removeEventListener('click', grab, true);
  }
  return (clicked as Event | null)?.defaultPrevented === true;
}

/**
 * Clicks `element` for a lift the control decided itself, and reports
 * whether a handler cancelled the click. The shared click guard swallows the
 * browser's own click for the same lift, if it comes later, so the lift
 * activates once.
 */
export function clickForLift(element: HTMLElement): boolean {
  armClickGuard(element.ownerDocument);
  return withoutClickGuard(() => clickAndReport(element));
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file liftClick.ts
 * @input A lift that a control activates itself, and the browser's events
 *   after it
 * @output BROWSER_CLICK_WAIT_MS, CLICK_GUARD_WINDOW_MS, awaitBrowserClick,
 *   clickOnceForLift, isLiftClick, isUserAgentEvent and __setEventTrustForTest
 * @position The lean shared late-click core under utils/browserClickWait.ts
 *   and utils/clickGuard.ts: the one trust read, the late-click window and
 *   the rule for which click a guard may take. Button's hold (Button/buttonHold.ts) clicks
 *   through it, so a page of Buttons loads neither of those two modules.
 *
 * SYNC: When modified, update liftClick.test.ts.
 */

import {subscribeInput} from './inputStream';
import {realmValue, sharedKey} from './sharedRealm';

const readIsTrusted = (event: Event): boolean => event.isTrusted;

// The one trust read, registered like shared state. jsdom never sends a
// trusted event, so the unit tests name the events that stand in for the
// browser's own.
const trust = realmValue(sharedKey('click-guard-trust', 1), () => ({
  read: readIsTrusted,
}));

/** Whether the browser sent `event`, not a page's `dispatchEvent` or `click()`. */
export function isUserAgentEvent(event: Event): boolean {
  return trust.read(event);
}

/**
 * Whether `click` is the browser's own click for a pointer's lift. A click
 * with `detail` 0 is a keyboard's, a screen reader's or the page's, so no
 * late-click guard takes it.
 */
export function isLiftClick(click: MouseEvent): boolean {
  return click.detail !== 0 && isUserAgentEvent(click);
}

/**
 * Tests only: names the events that stand in for the browser's own; `null`
 * restores the real read.
 */
export function __setEventTrustForTest(
  read: ((event: Event) => boolean) | null,
): void {
  trust.read = read ?? readIsTrusted;
}

/**
 * How long a tap's lift waits for the browser's own click, ms. The browser
 * sends that click with the lift when the page has no double-tap delay. The
 * wait runs out for a lift that the browser does not count as a click, such
 * as a hold. It also runs out when a busy main thread holds the click back.
 */
export const BROWSER_CLICK_WAIT_MS = 300;

/** What a control does when the browser's click comes, or does not. */
export interface BrowserClickWaitHandlers {
  /** The browser's click ran its handlers. `isCancelled`: one cancelled it. */
  readonly onClicked: (isCancelled: boolean) => void;
  /** No browser click came in time. */
  readonly onNoClick: () => void;
}

/**
 * Waits for the browser's own click inside `target` after a tap's lift. That
 * click is the activation: `onClicked` runs once its handlers have run. With
 * no click in time, `onNoClick` runs. The returned call ends the wait at once
 * and leaves no listener or timer behind.
 */
export function awaitBrowserClick(
  target: Element,
  {onClicked, onNoClick}: BrowserClickWaitHandlers,
): () => void {
  const view = target.ownerDocument.defaultView;
  if (view == null) {
    // A document with no window gets no click: the wait runs out at once.
    let isEnded = false;
    queueMicrotask(() => {
      if (!isEnded) {
        onNoClick();
      }
    });
    return () => {
      isEnded = true;
    };
  }
  let isDone = false;
  let report: number | null = null;
  let timer: number | null = null;
  let stopListening: (() => void) | null = null;
  const stop = () => {
    isDone = true;
    stopListening?.();
    stopListening = null;
    if (timer != null) {
      view.clearTimeout(timer);
      timer = null;
    }
  };
  stopListening = subscribeInput(view, 'click', event => {
    if (
      isDone ||
      !event.isTrusted ||
      !target.contains(event.target as Node | null)
    ) {
      return;
    }
    stop();
    // After every handler has run: was it cancelled?
    report = view.setTimeout(() => {
      report = null;
      onClicked(event.defaultPrevented);
    }, 0);
  });
  timer = view.setTimeout(() => {
    if (isDone) {
      return;
    }
    stop();
    onNoClick();
  }, BROWSER_CLICK_WAIT_MS);
  return () => {
    stop();
    if (report != null) {
      view.clearTimeout(report);
      report = null;
    }
  };
}

/**
 * How long after a release the browser's click is still swallowed, in ms.
 * Browsers report it right after the release; the next `pointerdown`
 * disarms the guard first, so this bounds only a click that never comes.
 */
export const CLICK_GUARD_WINDOW_MS = 400;

/**
 * Clicks `element` for a lift the control decided itself. The browser's own
 * click for the same lift, if it comes later, is swallowed, so the lift
 * activates once. The next press ends the swallow.
 */
export function clickOnceForLift(element: HTMLElement): void {
  element.click();
  const view = element.ownerDocument.defaultView;
  if (view == null) {
    return;
  }
  const stops = [
    subscribeInput(
      view,
      'click',
      event => {
        if (
          isLiftClick(event) &&
          element.contains(event.target as Node | null)
        ) {
          event.preventDefault();
          event.stopImmediatePropagation();
          end();
        }
      },
      {cancels: true},
    ),
    subscribeInput(view, 'pointerdown', () => end()),
  ];
  const timer = view.setTimeout(() => end(), CLICK_GUARD_WINDOW_MS);
  function end() {
    view?.clearTimeout(timer);
    for (const stop of stops) {
      stop();
    }
  }
}

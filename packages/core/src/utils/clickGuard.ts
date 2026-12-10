// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file clickGuard.ts
 * @input A document whose gesture already acted (a menu row's release, a
 *   touch a gesture recognizer claimed)
 * @output armClickGuard (and its ClickGuardOptions), disarmClickGuard,
 *   isClickGuardArmed, withoutClickGuard, endsTouch and CLICK_GUARD_WINDOW_MS
 * @position The one guard for the browser's click after a gesture that
 *   already acted, shared by hooks/useMenuPress.ts, gestures/GestureHost.ts,
 *   utils/boxHold.ts and the keyboard module's tap route
 *   (keyboard/keyboardHeight.ts). Its state and next-click arm live in
 *   utils/clickGuardCore.ts, which utils/browserClickWait.ts arms alone.
 *
 * SYNC: When modified, update clickGuard.test.ts, hooks/useMenuPress.ts,
 * gestures/GestureHost.ts and utils/boxHold.ts.
 */

// Armed at a tracked release, the guard swallows the next click on the
// window's capture phase (utils/inputStream.ts), so no framework sees it. It
// disarms on that click, at the next `pointerdown`, or after
// {@link CLICK_GUARD_WINDOW_MS}. After the menu press model arms it, its click
// listener stays, so it keeps its place ahead of window listeners that the
// page adds later (AST-057, AST-094). If only the gesture host arms it, the
// click listener stays only while the guard is armed.
//
// An arm at a claimed touch's lift also takes that touch's late `mousedown`
// and `mouseup`. WebKit sends them a few ms after a held tap's cancelled
// `touchend`, aimed at whatever is under the finger by then. They go with
// the click, the next `pointerdown` or the window, as the guard does.
//
// The menu press model's arm at a finger's release also cancels that touch's
// `touchend`, so the browser creates no click and no compatibility mouse
// events. A busy main thread can otherwise hold that click past the window,
// when a drill-in has put another row under the finger. When the menu names
// the touch by its identifier, another finger's `touchend` passes; a touch it
// could not name keeps the old rule, and the next `touchend` is cancelled.
// It also listens on the node the touch began on. A pick that closes the menu
// takes that node out of the document. Its `touchend` then never reaches the
// window.
//
// In a Home Screen web app, WebKit can still send the `mousedown`, `mouseup`
// and click after a cancelled `touchend`, where the touch began. It does so
// whether or not the touch's `touchstart` was cancelable. So the menu press
// model's arm stays armed after that `touchend` and takes them, as at a
// claimed touch's lift. Its window then starts again at that `touchend`.
// From then on it takes only the browser's own events: a page's
// `dispatchEvent` or `click()` has no tracked gesture behind it, and it acts.
//
// Some clicks always pass:
// - a click with `detail` 0: a keyboard's, a screen reader's, or one that the
//   page dispatches;
// - a click dispatched inside {@link withoutClickGuard};
// - the hidden haptic switch's click (gestures/haptics.ts).

import {
  CLICK_GUARD_WINDOW_MS,
  disarmClickGuard,
  isClickGuardArmed,
  isExempt,
  isUserAgentEvent,
  startClickGuard,
  withoutClickGuard,
  __resetClickGuardForTest,
  __setEventTrustForTest,
} from './clickGuardCore';
import {subscribeInput} from './inputStream';
import {markTouchEndCancelled} from './touchEndMark';

export {
  CLICK_GUARD_WINDOW_MS,
  disarmClickGuard,
  isClickGuardArmed,
  withoutClickGuard,
  __resetClickGuardForTest,
  __setEventTrustForTest,
};

/** Options for {@link armClickGuard}. */
export interface ClickGuardOptions {
  /**
   * The menu press model's arm: the window's click listener stays from then
   * on. Any other arm keeps it only while the guard is armed.
   * @default false
   */
  readonly staysInstalled?: boolean;
  /**
   * The gesture host's arm at a claimed touch's lift: the guard also takes
   * that touch's late `mousedown` and `mouseup` while it is armed.
   * @default false
   */
  readonly takesLateMouse?: boolean;
  /**
   * The menu press model's arm at a finger's release: the guard also cancels
   * that touch's `touchend`, so the browser creates no click for it. A
   * cancelled `touchend` disarms the guard.
   * @default false
   */
  readonly cancelsTouchEnd?: boolean;
  /**
   * With `cancelsTouchEnd`: the `Touch.identifier` of the touch that lifted.
   * The guard cancels only a `touchend` that ends this touch. Another finger's
   * `touchend` passes, and the guard stays armed for this touch. Without it,
   * the next `touchend` counts as this touch's own.
   */
  readonly touchIdentifier?: number;
  /**
   * With `cancelsTouchEnd`: the node the touch began on (the touchstart's
   * target). The guard also cancels the touch's `touchend` there, so it
   * still cancels it after a pick takes that node out of the document.
   */
  readonly touchTarget?: EventTarget;
  /**
   * With `cancelsTouchEnd`: stay armed after the cancelled `touchend` for
   * the late `mousedown`, `mouseup` and click that WebKit can still send.
   * @default false
   */
  readonly staysArmedAfterTouchEnd?: boolean;
}

/** Swallow the browser's next click on `doc` (see the file header). */
export function armClickGuard(
  doc: Document,
  {
    staysInstalled = false,
    takesLateMouse = false,
    cancelsTouchEnd = false,
    touchIdentifier,
    touchTarget,
    staysArmedAfterTouchEnd = false,
  }: ClickGuardOptions = {},
): void {
  const view = doc.defaultView;
  const guard = startClickGuard(doc, staysInstalled);
  if (view == null || guard == null) {
    return;
  }
  const {restartWindow} = guard;
  const takeLateMouse = () => {
    for (const type of ['mousedown', 'mouseup'] as const) {
      guard.unsubscribers.push(
        subscribeInput(
          view,
          type,
          event => {
            if (guard.fromBrowserOnly && !isUserAgentEvent(event)) {
              return;
            }
            swallowLateMouse(event);
          },
          {cancels: true},
        ),
      );
    }
  };
  if (takesLateMouse) {
    takeLateMouse();
  }
  if (cancelsTouchEnd) {
    // The release of the gesture in flight then brings no light dismiss.
    markTouchEndCancelled();
    // A touch sends its pointerup before its touchend, so without an
    // identifier the next touchend counts as that touch's own. The next
    // pointerdown disarms the guard first.
    const listeners: (() => void)[] = [];
    const stopTouchEnd = () => {
      for (const stop of listeners.splice(0)) {
        stop();
      }
    };
    const onTouchEnd = (event: Event) => {
      if (
        touchIdentifier != null &&
        !endsTouch(event as Partial<TouchEvent>, touchIdentifier)
      ) {
        // Another finger lifted: leave its touchend.
        return;
      }
      stopTouchEnd();
      // A touchend that the browser took for a scroll is not cancelable.
      // The guard stays armed for a click that may follow it.
      if (event.cancelable) {
        event.preventDefault();
        if (!staysArmedAfterTouchEnd) {
          // No click follows a cancelled touchend.
          disarmClickGuard(doc);
          return;
        }
        // The late mouse events and click can still come: see the file
        // header. Only the browser's own are the pick's.
        guard.fromBrowserOnly = true;
        if (!takesLateMouse) {
          takeLateMouse();
        }
        restartWindow();
      }
    };
    listeners.push(
      subscribeInput(view, 'touchend', onTouchEnd, {cancels: true}),
    );
    if (touchTarget != null) {
      // The browser sends the touchend to the node the touch began on, also
      // after a pick took that node out of the document. The window does not
      // receive it then.
      touchTarget.addEventListener('touchend', onTouchEnd, {passive: false});
      listeners.push(() =>
        touchTarget.removeEventListener('touchend', onTouchEnd),
      );
    }
    guard.unsubscribers.push(stopTouchEnd);
  }
  restartWindow();
}

/**
 * Whether `event` ends the touch `identifier`. A `touchend` without
 * `changedTouches` counts as that touch's own.
 */
export function endsTouch(
  event: {readonly changedTouches?: ArrayLike<{readonly identifier?: number}>},
  identifier: number,
): boolean {
  const changed = event.changedTouches;
  if (changed == null) {
    return true;
  }
  return Array.from(changed).some(touch => touch.identifier === identifier);
}

/** Swallows a claimed touch's late `mousedown` or `mouseup`. */
function swallowLateMouse(event: MouseEvent): void {
  if (isExempt(event)) {
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
}

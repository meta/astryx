// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file clickGuardCore.ts
 * @input A document whose next browser click must not act a second time
 * @output startClickGuard, armNextClickGuard, disarmClickGuard,
 *   isClickGuardArmed, withoutClickGuard, isUserAgentEvent, isExempt and
 *   CLICK_GUARD_WINDOW_MS
 * @position The guard's state and its next-click arm. utils/clickGuard.ts
 *   builds every other arm on it; utils/browserClickWait.ts arms the
 *   next-click guard alone, so a page of Buttons loads only this part.
 *
 * SYNC: When modified, update clickGuard.ts and clickGuard.test.ts.
 */

import {isHapticSwitch} from '../privateAttributes/hapticSwitch.stylex';
import {subscribeInput} from './inputStream';
import {realmValue, sharedKey} from './sharedRealm';

const readIsTrusted = (event: Event): boolean => event.isTrusted;

// The guard's one trust read, registered like its state. jsdom never sends a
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
 * How long after a release the browser's click is still swallowed, in ms.
 * Browsers report it right after the release; the next `pointerdown`
 * disarms the guard first, so this bounds only a click that never comes.
 */
export const CLICK_GUARD_WINDOW_MS = 400;

/** One armed guard. */
export interface Guard {
  readonly unsubscribers: (() => void)[];
  timer: ReturnType<typeof setTimeout> | null;
  /**
   * After a cancelled touchend, the guard takes only the browser's own late
   * events: a page's dispatched click still acts.
   */
  fromBrowserOnly: boolean;
  /** Starts the guard's window again. */
  readonly restartWindow: () => void;
}

/**
 * The click guard's state, registered, so a swizzled copy guards the same
 * clicks as the package.
 */
const guardState = realmValue(sharedKey('click-guard', 1), () => ({
  guards: new Map<Document, Guard>(),
  /** The click listeners that stay, by window: the menu press model's. */
  stayingClickListeners: new WeakMap<Window, () => void>(),
  unguardedDepth: 0,
}));
const {guards, stayingClickListeners} = guardState;

/** Listen for the next click on `view`'s capture phase; returns the stop. */
function listenForClicks(view: Window): () => void {
  return subscribeInput(
    view,
    'click',
    event => {
      const doc = view.document;
      const guard = guards.get(doc);
      if (guard == null || isExempt(event)) {
        return;
      }
      if (guard.fromBrowserOnly && !isUserAgentEvent(event)) {
        // A page's own click after a cancelled touchend: no tracked gesture
        // is behind it, so it acts.
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      disarmClickGuard(doc);
    },
    {cancels: true},
  );
}

/**
 * Arms a new guard on `doc` that swallows the next browser click there: one
 * click, the next `pointerdown` or the window ends it. The caller adds its
 * own listeners to `unsubscribers` and starts the window.
 */
export function startClickGuard(
  doc: Document,
  staysInstalled: boolean,
): Guard | null {
  const view = doc.defaultView;
  if (view == null) {
    return null;
  }
  disarmClickGuard(doc);
  const guard: Guard = {
    unsubscribers: [],
    timer: null,
    fromBrowserOnly: false,
    restartWindow: () => {
      if (guard.timer != null) {
        clearTimeout(guard.timer);
      }
      guard.timer = setTimeout(
        () => disarmClickGuard(doc),
        CLICK_GUARD_WINDOW_MS,
      );
    },
  };
  if (staysInstalled && !stayingClickListeners.has(view)) {
    stayingClickListeners.set(view, listenForClicks(view));
  }
  if (!stayingClickListeners.has(view)) {
    // The click listener lasts while this guard does.
    guard.unsubscribers.push(listenForClicks(view));
  }
  guards.set(doc, guard);
  guard.unsubscribers.push(
    // The next press is a new gesture: its click must never be eaten.
    subscribeInput(view, 'pointerdown', () => disarmClickGuard(doc)),
  );
  return guard;
}

/** Swallow the browser's next click on `doc`, and nothing else. */
export function armNextClickGuard(doc: Document): void {
  startClickGuard(doc, false)?.restartWindow();
}

/** Stop swallowing on `doc`; idempotent. */
export function disarmClickGuard(doc: Document): void {
  const guard = guards.get(doc);
  if (guard == null) {
    return;
  }
  guards.delete(doc);
  if (guard.timer != null) {
    clearTimeout(guard.timer);
  }
  for (const unsubscribe of guard.unsubscribers) {
    unsubscribe();
  }
}

/** Whether the guard on `doc` would swallow the next click. */
export function isClickGuardArmed(doc: Document): boolean {
  return guards.has(doc);
}

/**
 * Run `dispatch`, letting through every click it dispatches: a click the
 * caller reports itself after the gesture (a row's activation, a replayed or
 * retargeted click).
 */
export function withoutClickGuard<T>(dispatch: () => T): T {
  guardState.unguardedDepth++;
  try {
    return dispatch();
  } finally {
    guardState.unguardedDepth--;
  }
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
 * Test-only: disarm every guard between cases, and drop the current window's
 * staying click listener, as on a fresh page.
 */
export function __resetClickGuardForTest(): void {
  for (const doc of [...guards.keys()]) {
    disarmClickGuard(doc);
  }
  if (typeof window !== 'undefined') {
    stayingClickListeners.get(window)?.();
    stayingClickListeners.delete(window);
  }
}

/** Whether `event` always passes the guard. */
export function isExempt(event: MouseEvent): boolean {
  if (event.detail === 0 || guardState.unguardedDepth > 0) {
    return true;
  }
  return isHapticSwitch(event.target);
}

// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Android back, router-free. The registry is the ONE
 * subscriber to React Native's `BackHandler`, so the order never depends on which effect registered first:
 * 1. consumers, most recent first — the library's sheets, drawers, popovers and menus (`useBackDismiss`) and app code
 *    (`useBackHandler`); a consumer returning false passes the press on;
 * 2. then navigation roots, innermost first (a root nested in another root's screen before the outer one); a root
 *    returns false when it cannot go back;
 * 3. nothing handled it: the system finishes (the app moves to the background).
 * Before all of them, the keyboard: a press while the software keyboard is up, or within `KEYBOARD_BACK_WINDOW_MS` after
 * it went down, only hides the keyboard (`Keyboard.dismiss()` while it is still up; already down, nothing: the dismiss
 * would blur the focused field, which the IME's own back never does) and reaches no consumer or root, as a native field's
 * first back does. One press can otherwise do both: React Native's Modal (a dialog, so a modal route's window) answers the
 * key's release with onRequestClose while the IME hid itself on the press, and the activity's callback can be asked
 * before the IME's when it was registered after the keyboard showed. Android only (iOS's escape is not a back press).
 * A router reads `BackRegistry.size()` (and subscribes) to publish `backEnabled = canPop ∧ no consumer` to its native
 * stack ahead of any gesture. The registry is global: any enabled consumer turns `backEnabled` off app-wide (its press
 * still reaches the consumer first). Known window: a consumer registered between that prop's commit and a gesture's
 * start is not honoured (as Flutter's `canPop`). Listeners added to `BackHandler` directly, outside the registry, run
 * before it when added later and after it when added earlier.
 *
 * The root back gate (Android 16): the registry also tells the shell activity (AstryxReactActivity, through the
 * platform's AstryxBack module) whether JavaScript can consume a back press at the root at all — a consumer, a direct
 * `BackHandler` listener under either event name (counted by wrapping `BackHandler.addEventListener`, installed by the
 * shell's pre-entry before the app's entry and when this module loads on Android), or a
 * navigation root that can go back (its `canGoBack`, which counts a removal a `usePreventRemove` guard would hold, so
 * back reaches the guard instead of leaving the app). With nothing to consume, the activity's back callback is off and
 * the system plays its back-to-home animation. It turns on at once (consumers register in a layout effect, before the
 * screen paints them) and off only after the change that removed the last one (a timer after the commit). A gesture
 * already in progress when a consumer registers keeps the system's animation. A listener that only observes (always
 * returns false) keeps the gate on, so the root shows no back-to-home animation while it is registered; development
 * warns once when nobody handled a press and a listener has returned false for every one of 3 or more presses it heard.
 */
import React from 'react';
import {BackHandler, Keyboard, Platform} from 'react-native';
import {publishRootBackEnabled} from '../../platform/src/back/rootBack';
import {keyboardFrame, keyboardOwnsBack, retainKeyboardFrame} from './keyboard';

type Consumer = () => boolean | void;
type Root = {depth: number; handle: () => boolean; canGoBack: () => boolean};
type Subscription = {remove(): void};
type BackListener = (...args: unknown[]) => boolean | null | undefined;
/** The names React Native 0.88's `BackHandler.addEventListener` takes for the back press (both reach the same listeners). */
const BACK_EVENTS: ReadonlySet<string> = new Set([
  'hardwareBackPress',
  'backPress',
]);

const consumers: Consumer[] = [];
const roots: Root[] = [];
const listeners = new Set<() => void>();
let subscription: Subscription | null = null;
/** Keeps the shared keyboard frame live while the registry listens for back (the keyboard rule reads it). */
let releaseKeyboard: (() => void) | null = null;
/** A `BackHandler` listener added outside the registry (the wrap below counts it): presses it heard, and whether it ever handled one. */
type DirectListener = {heard: number; everHandled: boolean};
const directListeners = new Set<DirectListener>();
/** Presses a direct listener must hear, all returning false, before the dev warning names it observe-only. */
const OBSERVE_ONLY_PRESSES = 3;
/** True while the registry adds its own `BackHandler` listener (the wrap does not count it). */
let addingOwn = false;
let gateOffTimer: ReturnType<typeof setTimeout> | null = null;
let warnedObserveOnly = false;
/** The back press being dispatched to `BackHandler` listeners: whether any handled it (checked once, after the press). */
let press: {handled: boolean} | null = null;

function changed(): void {
  for (const listener of [...listeners]) {
    listener();
  }
}

/** Whether JavaScript can consume a back press at the root now (the root back gate's one rule). */
export function canConsumeBack(): boolean {
  return (
    consumers.length > 0 ||
    directListeners.size > 0 ||
    roots.some(root => root.canGoBack())
  );
}

/** Publishes the root back gate: on at once, off after the current change has committed (and only if still off). */
function publishGate(): void {
  if (Platform.OS !== 'android') {
    return;
  }
  if (canConsumeBack()) {
    if (gateOffTimer !== null) {
      clearTimeout(gateOffTimer);
      gateOffTimer = null;
    }
    publishRootBackEnabled(true);
    return;
  }
  if (gateOffTimer !== null) {
    return;
  }
  gateOffTimer = setTimeout(() => {
    gateOffTimer = null;
    if (!canConsumeBack()) {
      publishRootBackEnabled(false);
    }
  }, 0);
}

/** A navigation root's `canGoBack` may have changed (its state committed, its outer screen's focus moved). */
export function rootsChanged(): void {
  publishGate();
}

/** Records one `BackHandler` listener's answer for the press in flight; after the press, warns about observe-only listeners. */
function observe(handled: boolean): void {
  if (!press) {
    const current = {handled: false};
    press = current;
    Promise.resolve().then(() => {
      if (press === current) {
        press = null;
      }
      if (!__DEV__ || warnedObserveOnly || current.handled) {
        return;
      }
      if (consumers.length > 0 || roots.some(root => root.canGoBack())) {
        return;
      }
      // Only a listener that has never handled a press (a navigator that returns false at its root handles the others).
      if (
        ![...directListeners].some(
          entry => !entry.everHandled && entry.heard >= OBSERVE_ONLY_PRESSES,
        )
      ) {
        return;
      }
      warnedObserveOnly = true;
      console.warn(
        `Android back: a BackHandler listener returned false for every back press it heard (${OBSERVE_ONLY_PRESSES} or more). While it is registered the root's back gate stays on, so the system's back-to-home animation never plays. Return true only when it handles back, and remove it when it has nothing to do (useBackHandler(handler, enabled) does both).`,
      );
    });
  }
  if (handled) {
    press.handled = true;
  }
}

function dispatch(): boolean {
  // The keyboard's press (see the file comment): it hides the keyboard and goes no further.
  if (Platform.OS === 'android' && keyboardOwnsBack()) {
    // Only while it is still up: `Keyboard.dismiss()` also blurs the focused field, which the IME's own back never does
    // (an edited search would end on this press instead of the next). Already down (the IME hid itself on the press),
    // the press is only taken. The activity hides a showing IME itself, keeping the focus (AstryxImeBack), before
    // JavaScript hears the press; this is the fallback for a window it does not own and an older binary.
    if (keyboardFrame().height > 0) {
      Keyboard.dismiss();
    }
    observe(true);
    return true;
  }
  for (let i = consumers.length - 1; i >= 0; i -= 1) {
    if (consumers[i]!() !== false) {
      observe(true);
      return true;
    }
  }
  // Innermost roots first; among equals, the most recently mounted.
  const ordered = roots
    .map((root, index) => ({root, index}))
    .sort((a, b) => b.root.depth - a.root.depth || b.index - a.index);
  for (const {root} of ordered) {
    if (root.handle()) {
      observe(true);
      return true;
    }
  }
  observe(false);
  return false;
}

function sync(): void {
  const wanted = consumers.length + roots.length > 0;
  if (wanted && !subscription) {
    addingOwn = true;
    try {
      subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        dispatch,
      );
    } finally {
      addingOwn = false;
    }
    if (Platform.OS === 'android') {
      releaseKeyboard = retainKeyboardFrame();
    }
  } else if (!wanted && subscription) {
    subscription.remove();
    subscription = null;
    releaseKeyboard?.();
    releaseKeyboard = null;
  }
}

/**
 * Counts `BackHandler` listeners added outside the registry, for the root back gate (Android), under either of React
 * Native 0.88's names for the press (`hardwareBackPress`, `backPress`). Installed when this module loads on Android
 * (idempotent) and by the shell's pre-entry (`@astryxdesign/react-native/shell`, before the app's entry), so an app's
 * own listener is counted however early it is added; a listener added before either is not.
 */
export function countDirectBackHandlerListeners(): void {
  const handler = BackHandler as {
    addEventListener: (event: string, listener: BackListener) => Subscription;
  };
  const original = handler.addEventListener;
  if ((original as {astryxCounted?: boolean}).astryxCounted) {
    return;
  }
  const counted = (event: string, listener: BackListener): Subscription => {
    if (addingOwn || !BACK_EVENTS.has(event)) {
      return original.call(BackHandler, event, listener);
    }
    const entry: DirectListener = {heard: 0, everHandled: false};
    const inner = original.call(BackHandler, event, (...args: unknown[]) => {
      // React Native passes the press event (HardwareBackPressEvent); the listener gets it as it would unwrapped.
      const result = listener(...args);
      entry.heard += 1;
      if (result === true) {
        entry.everHandled = true;
      }
      observe(result === true);
      return result;
    });
    directListeners.add(entry);
    publishGate();
    let removed = false;
    return {
      remove() {
        inner.remove();
        if (removed) {
          return;
        }
        removed = true;
        directListeners.delete(entry);
        publishGate();
      },
    };
  };
  (counted as {astryxCounted?: boolean}).astryxCounted = true;
  handler.addEventListener = counted;
}

if (Platform.OS === 'android') {
  countDirectBackHandlerListeners();
}

export const BackRegistry = {
  /** Registers a consumer (asked before every navigation root, most recent first); returns the removal. */
  add(consumer: Consumer): () => void {
    const entry: Consumer = () => consumer();
    consumers.push(entry);
    sync();
    changed();
    publishGate();
    return () => {
      const index = consumers.indexOf(entry);
      if (index !== -1) {
        consumers.splice(index, 1);
      }
      sync();
      changed();
      publishGate();
    };
  },
  /**
   * For navigation roots: `handle` goes back and returns true, or returns false; deeper (nested) roots are asked first.
   * `canGoBack` answers whether `handle` would go back now — counting a removal a guard would hold — without doing it
   * (the root back gate); call `rootsChanged()` when its answer may have changed. Without it the root never keeps the
   * gate on by itself.
   */
  addRoot(
    handle: () => boolean,
    depth: number,
    canGoBack: () => boolean = () => false,
  ): () => void {
    const entry: Root = {depth, handle, canGoBack};
    roots.push(entry);
    sync();
    publishGate();
    return () => {
      const index = roots.indexOf(entry);
      if (index !== -1) {
        roots.splice(index, 1);
      }
      sync();
      publishGate();
    };
  },
  /**
   * Delivers one back press as the system's would reach the registry (consumers most recent first, then the navigation
   * roots innermost first, a keyboard's press only hiding the keyboard); returns whether anything took it. For a window that takes the press itself (React Native's
   * Modal on Android is a dialog: the activity hears no back while it is up), so what is inside it still gets the press.
   */
  dispatch(): boolean {
    return dispatch();
  },
  /** Active consumers (0 = the navigator may let the system animate a back). */
  size(): number {
    return consumers.length;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/**
 * Takes the Android back press while `enabled` (before navigation, most recent first); return false from the handler
 * to pass the press on to the next consumer and then the navigator. Registered in a layout effect, so the root back
 * gate is on before the screen that wants back paints.
 */
export function useBackHandler(handler: Consumer, enabled = true): void {
  const latest = React.useRef(handler);
  React.useLayoutEffect(() => {
    latest.current = handler;
  });
  React.useLayoutEffect(() => {
    if (!enabled) {
      return undefined;
    }
    return BackRegistry.add(() => latest.current());
  }, [enabled]);
}

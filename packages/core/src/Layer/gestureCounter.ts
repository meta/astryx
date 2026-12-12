// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file gestureCounter.ts
 * @input Pointer and context-menu events through the shared input stream;
 *   keydown and click on the document, and on each other document a control
 *   lives in (listenForGestures)
 * @output Exports the gesture identity, the element the input in hand landed
 *   on (currentInputTarget), whether its click has run, whether a
 *   press is down or being released (afterRelease runs a callback once that
 *   release is handled), whether that release brings no click
 *   (isReleaseWithoutClick, afterPressEnd), a callback after the gesture's click
 *   (afterGestureClick) or after the next browser click in a window
 *   (afterNextBrowserClick), the press claims (claimPress,
 *   claimContextMenuPress), counting in another document (listenForGestures),
 *   and the touch tap recognizer (useTapRecognizer, TOUCH_POINTER_TYPES)
 * @position Internal to the package, not exported. useLayer reads it to tell
 *   a click that belongs to a dismissing press from a fresh one.
 *   useTouchTrigger, useMenuPress, ContextMenu and DropdownMenu read the
 *   gesture too. A layer or a menu that opens on a press claims that press
 *   here. The tap recognizer lives here, so a trigger that only waits for a
 *   tap does not carry useTouchTrigger
 *
 * A browser light-dismiss and the trigger's own click come from ONE press, and
 * which of them React sees first is a race. Comparing timestamps against a
 * window guesses; counting gestures does not. The counter advances on every
 * new press or keystroke, so "the click from the gesture that dismissed the
 * layer" is exactly "the click while the counter still reads what it read at
 * the dismissal", no matter how long the main thread was blocked in between.
 */

import {useEffect, useState} from 'react';
import {subscribeInput} from '../utils/inputStream';
import {sharedState} from '../utils/sharedRealm';
import {clearTouchEndMark, isTouchEndCancelled} from '../utils/touchEndMark';

// How far a touch or pen may lift from where it landed and still bring a
// click: UIKit's tap allowable movement, 45 px, which the UIKit gestures
// table records with its source. Kept here, not imported from that table,
// so a component that counts gestures does not load the table.
// gestureCounter.test.ts checks that the two agree.
const TAP_ALLOWABLE_MOVEMENT_PX = 45;

/** A callback that waits for the click of its gesture (see afterGestureClick). */
interface ClickWaiter {
  readonly gesture: number;
  readonly run: () => void;
  isCancelled: boolean;
}

const state = sharedState('layer/gesture-counter/state', 1, () => ({
  gesture: 0,
  clickedGesture: null as number | null,
  contextMenuGesture: null as number | null,
  pressPointerId: null as number | null,
  // The gesture whose release is being handled: from its pointerup until
  // its click, or the next task when no click comes.
  releasingGesture: null as number | null,
  // Whether a pointerup is being dispatched now: from the window's capture
  // phase to its bubble phase.
  isDispatchingRelease: false,
  // The pointer type of the release in flight.
  releasingPointerType: '',
  // Where the press in flight landed, and how far its release ended from it.
  pressPoint: null as {x: number; y: number} | null,
  releaseTravel: 0,
  // Called once when the press in flight ends (see afterPressEnd).
  pressEndWaiters: new Set<(bringsNoClick: boolean) => void>(),
  // Called once after the click of their gesture (see afterGestureClick).
  clickWaiters: new Set<ClickWaiter>(),
  claimedPress: null as {
    layer: HTMLElement;
    pointerId: number;
    gesture: number;
  } | null,
  isListening: false,
  // The other documents (a frame, a pop-out window) whose presses count.
  listenedDocuments: new WeakSet<Document>(),
  unsubscribePress: null as (() => void) | null,
  // The press, keystroke or click last seen, and the element it landed on.
  inputEvent: null as Event | null,
  inputTarget: null as EventTarget | null,
}));

/**
 * Adds the fields an older copy of Core may have made the shared slot
 * without, so a page with both copies does not throw.
 */
function ensureFields(): void {
  if (state.releasingGesture === undefined) {
    state.releasingGesture = null;
  }
  if (state.isDispatchingRelease === undefined) {
    state.isDispatchingRelease = false;
  }
  if (state.releasingPointerType === undefined) {
    state.releasingPointerType = '';
  }
  if (state.listenedDocuments === undefined) {
    state.listenedDocuments = new WeakSet();
  }
  if (state.inputTarget === undefined) {
    state.inputTarget = null;
  }
  if (state.inputEvent === undefined) {
    state.inputEvent = null;
  }
  if (state.pressPoint === undefined) {
    state.pressPoint = null;
  }
  if (state.releaseTravel === undefined) {
    state.releaseTravel = 0;
  }
  if (state.pressEndWaiters === undefined) {
    state.pressEndWaiters = new Set();
  }
  if (state.clickWaiters === undefined) {
    state.clickWaiters = new Set();
  }
}

// The input in hand counts for as long as its own dispatch runs, which
// includes a controlled open's synchronous effects.
function noteInputTarget(event: Event): void {
  ensureFields();
  state.inputEvent = event;
  state.inputTarget = event.composedPath()[0] ?? event.target;
}

function advance(event?: Event) {
  ensureFields();
  state.gesture += 1;
  // A waiter for an earlier gesture's click never hears a later one.
  state.clickWaiters.clear();
  if (event != null) {
    noteInputTarget(event);
  }
}

// The page listens for a press's end and its context menu only while a press
// is down. At rest it keeps one window pointerup listener, which ends the
// release's dispatch.
function startPress(event: PointerEvent) {
  ensureFields();
  state.isDispatchingRelease = false;
  // A mark from an earlier press never reaches this one.
  clearTouchEndMark();
  advance(event);
  state.pressPointerId = event.pointerId;
  state.pressPoint = {x: event.clientX, y: event.clientY};
  const view = event.view ?? document.defaultView;
  if (state.unsubscribePress != null || view == null) {
    return;
  }
  const unsubscribes = [
    subscribeInput(view, 'pointerup', endPress, {first: true}),
    subscribeInput(view, 'pointercancel', endPress, {first: true}),
    subscribeInput(view, 'contextmenu', markContextMenu, {first: true}),
  ];
  state.unsubscribePress = () => {
    for (const unsubscribe of unsubscribes) {
      unsubscribe();
    }
  };
}

function endPress(event: PointerEvent) {
  ensureFields();
  if (event.type === 'pointerup') {
    const gesture = state.gesture;
    state.releasingGesture = gesture;
    state.releasingPointerType = event.pointerType;
    state.releaseTravel =
      state.pressPoint == null
        ? 0
        : Math.hypot(
            event.clientX - state.pressPoint.x,
            event.clientY - state.pressPoint.y,
          );
    state.isDispatchingRelease = true;
    // A release that brings no click (a touch whose touchend was cancelled)
    // ends at the next task.
    setTimeout(() => {
      if (state.releasingGesture === gesture) {
        state.releasingGesture = null;
      }
    }, 0);
  }
  state.pressPointerId = null;
  state.unsubscribePress?.();
  state.unsubscribePress = null;
  const bringsNoClick =
    event.type === 'pointercancel' || isReleaseWithoutClick();
  const waiters = [...state.pressEndWaiters];
  state.pressEndWaiters.clear();
  for (const waiter of waiters) {
    waiter(bringsNoClick);
  }
}

function markContextMenu() {
  state.contextMenuGesture = state.gesture;
}

function markClicked(event: MouseEvent) {
  ensureFields();
  noteInputTarget(event);
  state.clickedGesture = state.gesture;
  // A click the page dispatches while the release itself is dispatched (a
  // menu row's activation) comes before the release's light dismiss, so it
  // does not end the release. Any other click does.
  if (
    state.releasingGesture === state.gesture &&
    !(state.isDispatchingRelease && event.detail === 0)
  ) {
    state.releasingGesture = null;
  }
  // A click a script dispatches has `detail` 0 and ends no press.
  if (event.detail > 0) {
    runAfterClick(state.gesture);
  }
}

// Runs the gesture's waiters in the next task. The click's own handlers have
// run by then, so focus that they move has moved. A press or keystroke in
// between is a new gesture, and the waiters do not run for it.
function runAfterClick(gesture: number) {
  const due = [...state.clickWaiters].filter(
    waiter => waiter.gesture === gesture,
  );
  if (due.length === 0) {
    return;
  }
  for (const waiter of due) {
    state.clickWaiters.delete(waiter);
  }
  setTimeout(() => {
    for (const waiter of due) {
      if (!waiter.isCancelled && state.gesture === gesture) {
        waiter.run();
      }
    }
  }, 0);
}

function endReleaseDispatch() {
  state.isDispatchingRelease = false;
}

function listen() {
  ensureFields();
  // An older copy of Core may have installed these listeners first. Its
  // listeners open no release window, so a show during a release is not
  // deferred, as before.
  if (state.isListening || typeof document === 'undefined') {
    return;
  }
  state.isListening = true;
  listenIn(document);
}

function listenIn(doc: Document) {
  // Capture phase: the count must advance before any handler reads it.
  const view = doc.defaultView;
  if (view != null) {
    subscribeInput(view, 'pointerdown', startPress, {first: true});
    // The window's bubble phase comes after every handler of the release.
    view.addEventListener('pointerup', endReleaseDispatch);
  }
  doc.addEventListener('keydown', advance, true);
  // Capture phase observes the click even when a consumer stops propagation.
  doc.addEventListener('click', markClicked, true);
}

/**
 * Counts the presses and keystrokes in `doc` too, from now on. A control in
 * another document (a frame, a pop-out window) calls it before its first
 * press. Calling it again, or for the page's own document, does nothing more.
 */
export function listenForGestures(doc: Document | null | undefined): void {
  listen();
  if (doc == null || doc === document || state.listenedDocuments.has(doc)) {
    return;
  }
  state.listenedDocuments.add(doc);
  listenIn(doc);
}

/**
 * Identifies the user gesture in flight. Two reads returning the same value
 * happened within one press (or one keystroke).
 */
export function currentGesture(): number {
  listen();
  return state.gesture;
}

/**
 * The element the press, keystroke or click being handled landed on, or null
 * once its dispatch is over.
 */
export function currentInputTarget(): EventTarget | null {
  listen();
  ensureFields();
  const {inputEvent} = state;
  // An event's phase is none again once its dispatch is over.
  return inputEvent != null && inputEvent.eventPhase !== 0
    ? state.inputTarget
    : null;
}

/** Whether the click belonging to the current gesture already bubbled. */
export function currentGestureHasClicked(): boolean {
  listen();
  return state.clickedGesture === state.gesture;
}

/**
 * Whether the page is handling a press's release that will light-dismiss:
 * from its `pointerup` until the browser's click for it, or the next task when
 * no click comes. The browser's light dismiss for that release has not run
 * yet. A click the page dispatches while the release is dispatched does not
 * end it. A touch whose touchend the click guard cancels brings no light
 * dismiss, so its release is not in flight here.
 */
export function isReleaseInFlight(): boolean {
  listen();
  if (
    state.releasingGesture === null ||
    state.releasingGesture !== state.gesture
  ) {
    return false;
  }
  return !(state.releasingPointerType === 'touch' && isTouchEndCancelled());
}

/**
 * Runs `callback` once, after the release in flight: at its click, or at the
 * next task when no click comes, whichever is first. Returns the cancel.
 */
export function afterRelease(doc: Document, callback: () => void): () => void {
  let isDone = false;
  const run = () => {
    if (isDone) {
      return;
    }
    isDone = true;
    cancel();
    callback();
  };
  // First on the window's capture phase: the browser's light dismiss for the
  // release ran before the click, and the callback runs inside the click, so
  // focus it moves counts as made during the click. A click dispatched while
  // the release is dispatched is not the release's own.
  const view = doc.defaultView;
  const stopClick =
    view == null
      ? () => {}
      : subscribeInput(
          view,
          'click',
          event => {
            if (state.isDispatchingRelease && event.detail === 0) {
              return;
            }
            // The release ends at its click, before the callback runs, so a
            // show the callback asks for is not held again.
            if (state.releasingGesture === state.gesture) {
              state.releasingGesture = null;
            }
            run();
          },
          {first: true},
        );
  const timer = setTimeout(run, 0);
  function cancel() {
    isDone = true;
    stopClick();
    clearTimeout(timer);
  }
  return cancel;
}

/**
 * Whether the release in flight brings no click: a touch or pen release that
 * ended further from where it landed than a tap may travel, or a touch whose
 * touchend the click guard cancels. Any other release can bring its click
 * later than the next task, as a touch's click does in iOS Safari.
 */
export function isReleaseWithoutClick(): boolean {
  listen();
  if (
    state.releasingGesture === null ||
    state.releasingGesture !== state.gesture ||
    !TOUCH_POINTER_TYPES.has(state.releasingPointerType)
  ) {
    return false;
  }
  return (
    state.releaseTravel > TAP_ALLOWABLE_MOVEMENT_PX ||
    (state.releasingPointerType === 'touch' && isTouchEndCancelled())
  );
}

/**
 * Calls `callback` once, in the task after the click of the gesture in
 * flight. By then the press and the click's handlers have moved focus, also
 * on a touch, whose click follows the lift. Only the browser's click for a
 * press counts, not one a script dispatches (`detail` 0). The next press or
 * keystroke drops it: a gesture that brings no click never calls it, and no
 * click after that press or keystroke does. When the gesture's click has
 * already run, nothing is called. Returns the cancel.
 */
export function afterGestureClick(callback: () => void): () => void {
  listen();
  if (currentGestureHasClicked()) {
    return () => {};
  }
  const waiter: ClickWaiter = {
    gesture: state.gesture,
    run: callback,
    isCancelled: false,
  };
  state.clickWaiters.add(waiter);
  return () => {
    waiter.isCancelled = true;
    state.clickWaiters.delete(waiter);
  };
}

/**
 * Calls `callback` once, in the task after the next browser click in `view`,
 * whichever gesture it belongs to. Use it when `afterGestureClick` registers
 * nothing because the counted gesture already clicked. Then a press in a
 * document the counter does not count yet still ends at its own click. A
 * click a script dispatches (`detail` 0) does not count. Returns the cancel.
 */
export function afterNextBrowserClick(
  view: Window,
  callback: () => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stop: (() => void) | null = null;
  stop = subscribeInput(
    view,
    'click',
    event => {
      if (event.detail === 0) {
        return;
      }
      stop?.();
      stop = null;
      timer = setTimeout(callback, 0);
    },
    {first: true},
  );
  return () => {
    stop?.();
    stop = null;
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

/**
 * Calls `callback` once, when the press in flight ends: `true` when its end
 * brings no click (a cancel, or a release `isReleaseWithoutClick` reads so).
 * With no press in flight, the callback runs at once with whether the release
 * in flight brings no click. Returns the cancel.
 */
export function afterPressEnd(
  callback: (bringsNoClick: boolean) => void,
): () => void {
  ensureFields();
  if (!isPressInFlight()) {
    callback(isReleaseInFlight() && isReleaseWithoutClick());
    return () => {};
  }
  state.pressEndWaiters.add(callback);
  return () => {
    state.pressEndWaiters.delete(callback);
  };
}

/** Whether a press is down, its release not yet seen by the page. */
export function isPressInFlight(): boolean {
  listen();
  return state.pressPointerId !== null;
}

/**
 * The pointerdown of the mouse press in flight, when no layer claimed that
 * press and no other input came after it; otherwise null. A menu that shows
 * under that press can take it as its own.
 */
export function unclaimedMousePressInFlight(): PointerEvent | null {
  ensureFields();
  const {pressPointerId, inputEvent, claimedPress, gesture} = state;
  if (pressPointerId === null || inputEvent?.type !== 'pointerdown') {
    return null;
  }
  const down = inputEvent as PointerEvent;
  if (down.pointerId !== pressPointerId || down.pointerType !== 'mouse') {
    return null;
  }
  return claimedPress?.gesture === gesture ? null : down;
}

/**
 * Keeps the release of the press in flight from dismissing `layer`. The
 * browser's light dismiss reads a release outside every open popover as a
 * dismissal, also the release of the press that opened the popover. While the
 * pointer is outside the layer, the layer captures it, so a release there
 * lands on the layer. Over the layer the capture lets go, so hover works and a
 * release there is inside anyway. The claim ends at that press's release, or
 * when the layer closes, or when another control takes the pointer; a later
 * press dismisses as usual. A second claim of the same press for the same
 * layer does nothing.
 *
 * `releaseTarget` is the control the caller keeps as the popover's invoker:
 * the trigger the press began on, or the trigger of a menu that took a press
 * already down at its show. It holds the pointer while the pointer is over
 * it, so its own pointerup and click still reach it. It still gets them when
 * it moves away under a pointer that stays still.
 *
 * `onRelease` runs at the release of a claim that is still held then.
 */
export function claimPress(
  layer: HTMLElement,
  {
    releaseTarget = null,
    onRelease,
  }: {releaseTarget?: HTMLElement | null; onRelease?: () => void} = {},
): void {
  listen();
  const pointerId = state.pressPointerId;
  const view = layer.ownerDocument.defaultView;
  if (pointerId === null || view == null) {
    return;
  }
  if (
    state.claimedPress !== null &&
    state.claimedPress.layer === layer &&
    state.claimedPress.pointerId === pointerId &&
    state.claimedPress.gesture === state.gesture
  ) {
    return;
  }
  const claim = {layer, pointerId, gesture: state.gesture};
  state.claimedPress = claim;
  // Gives the pointer to `holder`, or lets it go when `holder` is null.
  const holdCapture = (holder: HTMLElement | null) => {
    try {
      if (holder !== null) {
        holder.setPointerCapture(pointerId);
        return;
      }
      for (const element of [layer, releaseTarget]) {
        if (element?.hasPointerCapture(pointerId) === true) {
          element.releasePointerCapture(pointerId);
        }
      }
    } catch {
      // The pointer is no longer active (its release did not reach the
      // page), so no release can dismiss the layer.
    }
  };
  // The release target holds the pointer first, as the press began on it.
  // After a menu took a press already down at its show, the pointer can be
  // elsewhere; its first move then gives the pointer to the right holder.
  holdCapture(releaseTarget ?? layer);
  // A move of the pointer reads no layout. The claim reads the layer's box,
  // and the box of each popover open in it (a sub-menu), once. It reads them
  // again only after a scroll, a resize or a toggle in the layer.
  let boxes: DOMRect[] | null = null;
  const readBoxes = (): DOMRect[] => {
    let nested: HTMLElement[] = [];
    try {
      nested = [...layer.querySelectorAll<HTMLElement>(':popover-open')];
    } catch {
      // An engine without `:popover-open` has no nested popover to read.
    }
    return [layer, ...nested].map(el => el.getBoundingClientRect());
  };
  const isOverLayer = (x: number, y: number): boolean => {
    boxes ??= readBoxes();
    return boxes.some(
      box => x >= box.left && x < box.right && y >= box.top && y < box.bottom,
    );
  };
  let targetBox: DOMRect | null = null;
  const isOverTarget = (x: number, y: number): boolean => {
    targetBox ??= releaseTarget?.getBoundingClientRect() ?? null;
    if (targetBox === null) {
      return false;
    }
    return (
      x >= targetBox.left &&
      x < targetBox.right &&
      y >= targetBox.top &&
      y < targetBox.bottom
    );
  };
  const invalidate = () => {
    boxes = null;
    targetBox = null;
  };
  const followPointer = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      const {clientX: x, clientY: y} = event;
      if (isOverLayer(x, y)) {
        holdCapture(null);
      } else if (releaseTarget !== null && isOverTarget(x, y)) {
        holdCapture(releaseTarget);
      } else {
        holdCapture(layer);
      }
    }
  };
  const unsubscribes: (() => void)[] = [];
  const stop = () => {
    for (const unsubscribe of unsubscribes) {
      unsubscribe();
    }
    unsubscribes.length = 0;
    if (state.claimedPress === claim) {
      state.claimedPress = null;
    }
  };
  // A control that takes the pointer during the press keeps it, for example
  // a row that a swipe moves. The claim then ends, and it neither takes the
  // pointer back nor cancels the tap.
  const yieldToTaker = (event: PointerEvent) => {
    if (
      event.pointerId === pointerId &&
      event.target !== layer &&
      event.target !== releaseTarget
    ) {
      stop();
    }
  };
  const endClaim = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      stop();
      if (event.type === 'pointerup') {
        onRelease?.();
      }
    }
  };
  // A layer that closes while the button is still down lets the pointer go,
  // so the page under it hovers again.
  const onToggle = (event: Event) => {
    if (
      event.target === layer &&
      (event as Event & {newState?: string}).newState === 'closed'
    ) {
      holdCapture(null);
      stop();
      return;
    }
    invalidate();
  };
  layer.addEventListener('toggle', onToggle, true);
  unsubscribes.push(
    subscribeInput(view, 'pointermove', followPointer),
    subscribeInput(view, 'gotpointercapture', yieldToTaker),
    subscribeInput(view, 'pointerup', endClaim),
    subscribeInput(view, 'pointercancel', endClaim),
    subscribeInput(view, 'scroll', invalidate),
    subscribeInput(view, 'resize', invalidate),
    () => layer.removeEventListener('toggle', onToggle, true),
  );
}

/**
 * Claims the press in flight for `layer` (`claimPress`) when that press opened
 * a context menu (a right click).
 */
export function claimContextMenuPress(layer: HTMLElement): void {
  listen();
  if (state.contextMenuGesture === state.gesture) {
    claimPress(layer);
  }
}

/**
 * Pointer types whose *press* is a tap rather than a click.
 *
 * A pen belongs here but not in the arrival path: in detection range it hovers
 * — firing `pointerenter`/`pointermove` with no contact, exactly as a mouse
 * does, on a device where `(hover: hover)` matches — and only becomes a tap
 * once it lands. See `handlePointerEnter` in useTouchTrigger.
 */
export const TOUCH_POINTER_TYPES = new Set(['touch', 'pen']);

/** Waits for the tap that a touch or pen press may become. Internal. */
export interface TapRecognizer {
  /**
   * Call on every press. A touch or pen press on `trigger` waits for its tap:
   * the press's own `click`. A touch the browser takes for a scroll or a
   * pinch (`pointercancel`) is no tap, and a new press replaces one still
   * waiting. Returns whether the press is touch or pen.
   */
  press(
    event: PointerEvent,
    trigger: Element | null,
    onTap: (tapEvent: Event) => void,
  ): boolean;
  /** Stops waiting for a press still waiting for its tap. */
  forget(): void;
  /**
   * Whether a touch or pen press still waits for its tap, with no key press
   * or new press since. A focus at that time is the press's own focus.
   */
  isTouchPressCurrent(): boolean;
}

/** One tap recognizer for a trigger, released on unmount. Internal. */
export function useTapRecognizer(): TapRecognizer {
  const [recognizer] = useState(createTapRecognizer);
  // Syncs the trigger's tap listeners (click, pointercancel) with its
  // lifetime: a tap still waiting is released on unmount.
  useEffect(() => () => recognizer.forget(), [recognizer]);
  return recognizer;
}

function createTapRecognizer(): TapRecognizer {
  let stopWaiting: (() => void) | null = null;
  let waitingGesture: number | null = null;
  const forget = () => {
    stopWaiting?.();
    stopWaiting = null;
  };
  return {
    press(event, trigger, onTap) {
      forget();
      if (!TOUCH_POINTER_TYPES.has(event.pointerType)) {
        return false;
      }
      if (trigger == null) {
        return true;
      }
      // The tap must belong to this press. A key press or a new pointer press
      // advances the gesture, so a keyboard activation that later fires
      // `click` on the trigger (Enter on a button) is not mistaken for it.
      const gesture = currentGesture();
      waitingGesture = gesture;
      const stop = () => {
        trigger.removeEventListener('click', handleTap);
        trigger.removeEventListener('pointercancel', stop);
        if (stopWaiting === stop) {
          stopWaiting = null;
        }
      };
      const handleTap = (tapEvent: Event) => {
        stop();
        if (currentGesture() === gesture) {
          onTap(tapEvent);
        }
      };
      trigger.addEventListener('click', handleTap);
      trigger.addEventListener('pointercancel', stop);
      stopWaiting = stop;
      return true;
    },
    forget,
    isTouchPressCurrent: () =>
      stopWaiting != null && waitingGesture === currentGesture(),
  };
}

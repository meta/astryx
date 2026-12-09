// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useToastGesture.ts
 * @input Uses a resolved Toast edge direction, timer pause/resume hooks,
 *   dismissal callback, enabled state, and interactive-descendant policy
 * @output Returns the Toast card root ref, a callback ref that holds a
 *   finger's touch, and touch/pen gesture bindings
 * @position Internal Toast gesture unit; attached to the Toast card root
 */

import {useCallback, useRef} from 'react';
import type {
  PointerEvent as ReactPointerEvent,
  RefObject,
  Touch as ReactTouch,
  TouchEvent as ReactTouchEvent,
} from 'react';
import {holdsTouch} from '../Layer/inputHold';

const DRAG_PROMOTION_SLOP = 8;
const SWIPE_DISMISS_RATIO = 0.4;
/** The dismiss distance of a card too short for its height ratio to reach it. */
const SWIPE_DISMISS_MIN_DISTANCE = 48;
/** Average speed, px/ms, at which a release dismisses whatever its travel. */
const FLICK_VELOCITY = 1.2;
const VERTICAL_INTENT_RATIO = 1.2;
const SWIPE_EXIT_DISTANCE = '120%';
const SWIPE_ACTIVE_FADE_MAX = 0.4;
const SWIPE_ACTIVE_SCALE_MAX = 0.02;

export type ToastGestureDirection = 1 | -1;

interface GesturePoint {
  source: 'touch' | 'pen';
  pointerId: number;
  clientX: number;
  clientY: number;
  /**
   * The input event's `timeStamp`, which is when the finger was there.
   * Browsers can run a move's handler a frame or two later.
   */
  time: number;
}

interface GestureState {
  source: GesturePoint['source'];
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  direction: ToastGestureDirection;
  intent: 'pending' | 'vertical' | 'opposite';
  pausedTimer: boolean;
  surfaceSize: number;
  dismissThreshold: number;
}

interface UseToastGestureOptions {
  direction: ToastGestureDirection;
  enabled: boolean;
  canPauseTimer: boolean;
  isTimerPaused: () => boolean;
  pauseTimer: () => void;
  resumeTimer: () => void;
  dismiss: () => void;
  shouldIgnoreTarget: (
    target: EventTarget | null,
    root: HTMLElement,
  ) => boolean;
}

interface ToastGestureBindings {
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onLostPointerCapture: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onTouchStart: (event: ReactTouchEvent<HTMLDivElement>) => void;
  onTouchMove: (event: ReactTouchEvent<HTMLDivElement>) => void;
  onTouchEnd: (event: ReactTouchEvent<HTMLDivElement>) => void;
  onTouchCancel: (event: ReactTouchEvent<HTMLDivElement>) => void;
}

interface UseToastGestureResult {
  rootRef: RefObject<HTMLDivElement | null>;
  /** Puts the root in `rootRef` and holds a finger's touch on it. */
  setRoot: (node: HTMLDivElement | null) => (() => void) | undefined;
  bindings: ToastGestureBindings;
}

/**
 * How a finger's first move reads the touch, as a one-way pan toward the
 * dismiss edge reads it: a move mostly toward the edge holds the touch, a
 * move mostly across or away from it leaves the touch to the page, and a
 * move exactly between them decides nothing.
 */
function firstMoveVerdict(
  dx: number,
  dy: number,
  direction: ToastGestureDirection,
): 'hold' | 'release' | 'undecided' {
  const along = dy * direction;
  const across = Math.abs(dx);
  if (Math.abs(dy) > across) {
    return along > 0 ? 'hold' : 'release';
  }
  return across > Math.abs(dy) ? 'release' : 'undecided';
}

/** One finger's touch on the card, from its start. */
interface TouchHold {
  identifier: number;
  startX: number;
  startY: number;
  verdict: 'hold' | 'release' | 'undecided' | null;
}

function swipeProgressValue(travel: number, surfaceSize: number): number {
  return Math.min(Math.max(travel / surfaceSize, 0), 1);
}

function clearTransientStyles(root: HTMLElement): void {
  root.style.removeProperty('transition-duration');
  root.style.removeProperty('--_toast-swipe-y');
  root.style.removeProperty('--_toast-swipe-exit-y');
  root.style.removeProperty('--_toast-swipe-opacity');
  root.style.removeProperty('--_toast-swipe-scale');
}

export function useToastGesture({
  direction,
  enabled,
  canPauseTimer,
  isTimerPaused,
  pauseTimer,
  resumeTimer,
  dismiss,
  shouldIgnoreTarget,
}: UseToastGestureOptions): UseToastGestureResult {
  const rootRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<GestureState | null>(null);
  const shouldIgnoreTargetRef = useRef(shouldIgnoreTarget);
  shouldIgnoreTargetRef.current = shouldIgnoreTarget;

  // The card holds a finger's touch itself: a first move toward the dismiss
  // edge keeps the page from scrolling for the rest of that touch. Any other
  // first move leaves the touch to the page, and the swipe ends. The
  // listener is non-passive and sits on the card before any touch starts,
  // because Safari honours a blocking listener only when it was there first.
  const holdRef = useRef<TouchHold | null>(null);
  const directionRef = useRef(direction);
  directionRef.current = direction;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const setRoot = useCallback((node: HTMLDivElement | null) => {
    rootRef.current = node;
    if (node == null) {
      return undefined;
    }
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      holdRef.current =
        enabledRef.current &&
        event.touches.length === 1 &&
        touch != null &&
        !(event.target instanceof Node && holdsTouch(event.target)) &&
        !shouldIgnoreTargetRef.current(event.target, node)
          ? {
              identifier: touch.identifier,
              startX: touch.clientX,
              startY: touch.clientY,
              verdict: null,
            }
          : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      const hold = holdRef.current;
      if (hold == null) {
        return;
      }
      if (event.touches.length !== 1) {
        holdRef.current = null;
        return;
      }
      const touch = Array.from(event.changedTouches).find(
        candidate => candidate.identifier === hold.identifier,
      );
      if (touch == null) {
        return;
      }
      if (hold.verdict == null) {
        const dx = touch.clientX - hold.startX;
        const dy = touch.clientY - hold.startY;
        if (dx === 0 && dy === 0) {
          return;
        }
        hold.verdict = firstMoveVerdict(dx, dy, directionRef.current);
      }
      if (hold.verdict !== 'hold') {
        return;
      }
      if (event.cancelable) {
        event.preventDefault();
      } else {
        // An uncancelable move means the browser took the touch.
        hold.verdict = 'release';
      }
    };
    // Chromium sends a finger's pointermoves inside its touch slop and holds
    // back the touchmoves, so the first pointermove can be the first move.
    let fingerStart: {pointerId: number; x: number; y: number} | null = null;
    const onPointerDown = (event: PointerEvent) => {
      fingerStart =
        event.pointerType === 'touch' && event.isPrimary
          ? {pointerId: event.pointerId, x: event.clientX, y: event.clientY}
          : null;
    };
    const onPointerMove = (event: PointerEvent) => {
      const hold = holdRef.current;
      if (
        hold == null ||
        hold.verdict != null ||
        fingerStart == null ||
        event.pointerId !== fingerStart.pointerId
      ) {
        return;
      }
      const dx = event.clientX - fingerStart.x;
      const dy = event.clientY - fingerStart.y;
      if (dx !== 0 || dy !== 0) {
        hold.verdict = firstMoveVerdict(dx, dy, directionRef.current);
      }
    };
    const onTouchEnd = () => {
      holdRef.current = null;
      fingerStart = null;
    };
    // The browser taking the finger ends its hold, and so the swipe.
    const onPointerCancel = (event: PointerEvent) => {
      const hold = holdRef.current;
      if (hold != null && fingerStart?.pointerId === event.pointerId) {
        hold.verdict = 'release';
      }
    };
    node.addEventListener('pointerdown', onPointerDown, {passive: true});
    node.addEventListener('pointermove', onPointerMove, {passive: true});
    node.addEventListener('pointercancel', onPointerCancel, {passive: true});
    node.addEventListener('touchstart', onTouchStart, {passive: true});
    node.addEventListener('touchmove', onTouchMove, {passive: false});
    node.addEventListener('touchend', onTouchEnd, {passive: true});
    node.addEventListener('touchcancel', onTouchEnd, {passive: true});
    return () => {
      node.removeEventListener('pointerdown', onPointerDown);
      node.removeEventListener('pointermove', onPointerMove);
      node.removeEventListener('pointercancel', onPointerCancel);
      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', onTouchEnd);
      node.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  const resetGesture = useCallback(
    (shouldResume: boolean) => {
      const root = rootRef.current;
      const state = gestureRef.current;
      gestureRef.current = null;
      if (root) {
        clearTransientStyles(root);
      }
      if (shouldResume && state?.pausedTimer) {
        resumeTimer();
      }
    },
    [resumeTimer],
  );

  const beginGesture = useCallback(
    (point: GesturePoint, target: EventTarget | null): boolean => {
      const root = rootRef.current;
      if (
        !root ||
        !enabled ||
        gestureRef.current != null ||
        shouldIgnoreTarget(target, root)
      ) {
        return false;
      }
      const pausedTimer = canPauseTimer && !isTimerPaused();
      if (pausedTimer) {
        pauseTimer();
      }
      const surfaceSize = Math.max(root.getBoundingClientRect().height, 1);
      gestureRef.current = {
        source: point.source,
        pointerId: point.pointerId,
        startX: point.clientX,
        startY: point.clientY,
        startTime: point.time,
        direction,
        intent: 'pending',
        pausedTimer,
        surfaceSize,
        dismissThreshold: Math.max(
          surfaceSize * SWIPE_DISMISS_RATIO,
          SWIPE_DISMISS_MIN_DISTANCE,
        ),
      };
      return true;
    },
    [
      canPauseTimer,
      direction,
      enabled,
      isTimerPaused,
      pauseTimer,
      shouldIgnoreTarget,
    ],
  );

  const moveGesture = useCallback(
    (
      point: GesturePoint,
      preventDefault?: () => void,
      releaseCapture?: () => void,
    ) => {
      const state = gestureRef.current;
      const root = rootRef.current;
      if (
        !state ||
        !root ||
        point.source !== state.source ||
        point.pointerId !== state.pointerId
      ) {
        return;
      }
      const deltaX = point.clientX - state.startX;
      const deltaY = point.clientY - state.startY;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);
      if (state.intent === 'pending') {
        if (absX > DRAG_PROMOTION_SLOP && absX > absY) {
          releaseCapture?.();
          resetGesture(true);
          return;
        }
        if (
          absY <= DRAG_PROMOTION_SLOP ||
          absY <= absX * VERTICAL_INTENT_RATIO
        ) {
          return;
        }
        state.intent = deltaY * state.direction > 0 ? 'vertical' : 'opposite';
        if (state.intent === 'opposite') {
          releaseCapture?.();
          resetGesture(true);
          return;
        }
        root.style.setProperty('transition-duration', '0s');
      }
      preventDefault?.();
      const travel = Math.max(0, deltaY * state.direction);
      const progress = swipeProgressValue(travel, state.surfaceSize);
      root.style.setProperty(
        '--_toast-swipe-y',
        `${travel * state.direction}px`,
      );
      root.style.setProperty(
        '--_toast-swipe-opacity',
        (1 - progress * SWIPE_ACTIVE_FADE_MAX).toFixed(3),
      );
      root.style.setProperty(
        '--_toast-swipe-scale',
        (1 - progress * SWIPE_ACTIVE_SCALE_MAX).toFixed(3),
      );
    },
    [resetGesture],
  );

  const endGesture = useCallback(
    (point: GesturePoint) => {
      const state = gestureRef.current;
      const root = rootRef.current;
      if (
        !state ||
        !root ||
        point.source !== state.source ||
        point.pointerId !== state.pointerId
      ) {
        return;
      }
      const travel = Math.max(
        0,
        (point.clientY - state.startY) * state.direction,
      );
      const elapsed = Math.max(1, point.time - state.startTime);
      // A flick needs no travel floor. Intent turns vertical only past the 8 px
      // slop toward the edge.
      const isDismissed =
        state.intent === 'vertical' &&
        (travel >= state.dismissThreshold || travel / elapsed > FLICK_VELOCITY);

      gestureRef.current = null;
      root.style.removeProperty('transition-duration');
      if (isDismissed) {
        // The exit animation owns the final translation. Clear the live-drag
        // transform/fade/scale first so a standalone Toast does not remain
        // partially translated or faded after its dismiss callback fires.
        clearTransientStyles(root);
        root.style.setProperty(
          '--_toast-swipe-exit-y',
          state.direction === 1
            ? SWIPE_EXIT_DISTANCE
            : `calc(-1 * ${SWIPE_EXIT_DISTANCE})`,
        );
        dismiss();
        return;
      }
      clearTransientStyles(root);
      if (state.pausedTimer) {
        resumeTimer();
      }
    },
    [dismiss, resumeTimer],
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        event.pointerType === 'pen' &&
        (event.button == null || event.button === 0) &&
        beginGesture(
          {
            source: 'pen',
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            time: event.timeStamp,
          },
          event.target,
        )
      ) {
        rootRef.current?.setPointerCapture?.(event.pointerId);
      }
    },
    [beginGesture],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== 'pen') {
        return;
      }
      moveGesture(
        {
          source: 'pen',
          pointerId: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          time: event.timeStamp,
        },
        () => event.preventDefault(),
        () => rootRef.current?.releasePointerCapture?.(event.pointerId),
      );
    },
    [moveGesture],
  );

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== 'pen') {
        return;
      }
      rootRef.current?.releasePointerCapture?.(event.pointerId);
      endGesture({
        source: 'pen',
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        time: event.timeStamp,
      });
    },
    [endGesture],
  );

  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        event.pointerType === 'pen' &&
        gestureRef.current?.source === 'pen' &&
        gestureRef.current?.pointerId === event.pointerId
      ) {
        resetGesture(true);
      }
    },
    [resetGesture],
  );

  // A finger's swipe is drawn from React's touch events. The card's own
  // listener holds the touch (setRoot), so nothing here prevents a default.
  const touchPoint = useCallback(
    (
      touch: ReactTouch,
      event: ReactTouchEvent<HTMLDivElement>,
    ): GesturePoint => ({
      source: 'touch',
      pointerId: touch.identifier,
      clientX: touch.clientX,
      clientY: touch.clientY,
      time: event.timeStamp,
    }),
    [],
  );

  const changedTouch = useCallback(
    (event: ReactTouchEvent<HTMLDivElement>): ReactTouch | undefined => {
      const state = gestureRef.current;
      const pointerId = state?.source === 'touch' ? state.pointerId : null;
      return pointerId == null
        ? undefined
        : Array.from(event.changedTouches).find(
            touch => touch.identifier === pointerId,
          );
    },
    [],
  );

  const handleTouchStart = useCallback(
    (event: ReactTouchEvent<HTMLDivElement>) => {
      if (!enabled) {
        return;
      }
      if (event.touches.length !== 1) {
        // A second contact means the browser may be handling pinch zoom or
        // two-finger scrolling. Abandon any accepted one-finger swipe before
        // touchmove can suppress that native gesture.
        resetGesture(true);
        return;
      }
      const touch = event.changedTouches[0];
      if (touch != null) {
        beginGesture(touchPoint(touch, event), event.target);
      }
    },
    [beginGesture, enabled, resetGesture, touchPoint],
  );

  const handleTouchMove = useCallback(
    (event: ReactTouchEvent<HTMLDivElement>) => {
      if (!enabled) {
        return;
      }
      if (event.touches.length !== 1) {
        resetGesture(true);
        return;
      }
      // The touch is decided by its first move. Once it is the page's, the
      // swipe ends too.
      if (
        gestureRef.current != null &&
        holdRef.current?.verdict === 'release'
      ) {
        resetGesture(true);
        return;
      }
      const touch = changedTouch(event);
      if (touch) {
        moveGesture(touchPoint(touch, event));
      }
    },
    [changedTouch, enabled, moveGesture, resetGesture, touchPoint],
  );

  const handleTouchEnd = useCallback(
    (event: ReactTouchEvent<HTMLDivElement>) => {
      if (!enabled) {
        return;
      }
      if (event.touches.length > 0) {
        resetGesture(true);
        return;
      }
      const touch = changedTouch(event);
      if (touch) {
        endGesture(touchPoint(touch, event));
      } else {
        resetGesture(true);
      }
    },
    [changedTouch, enabled, endGesture, resetGesture, touchPoint],
  );

  const handleTouchCancel = useCallback(() => {
    if (enabled) {
      resetGesture(true);
    }
  }, [enabled, resetGesture]);

  return {
    rootRef,
    setRoot,
    bindings: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onLostPointerCapture: handlePointerCancel,
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchCancel,
    },
  };
}

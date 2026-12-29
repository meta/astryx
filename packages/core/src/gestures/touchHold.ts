// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file touchHold.ts
 * @input An element, the one-way pan direction it holds a finger's touch
 *   for, and which touches it takes
 * @output holdOneWayTouch: a non-passive touch listener on the element that
 *   holds a finger's touch from a first move its own way, as a
 *   `firstMoveDecides` pan does, without the gesture host
 * @position Gestures module. For a surface that only needs to keep the page
 *   from scrolling under its own swipe, such as Toast's card. A surface that
 *   competes with other recognizers uses PanGestureRecognizer instead.
 */

import {holdsTouch} from '../Layer/inputHold';
import {classifyPan, type PanDirection} from './panDirection';
import {couldPanAlongMainAxis, createNativeScrollProbe} from './nativeScroll';

export interface OneWayTouchHoldOptions {
  /** The way a first move holds the touch, read at each touch's start. */
  direction: () => Exclude<PanDirection, 'any' | 'horizontal' | 'vertical'>;
  /** Whether a touch starting on `target` is the element's to judge. */
  shouldReceive: (target: EventTarget | null) => boolean;
}

export interface OneWayTouchHold {
  /**
   * The current touch: `held` once a first move went the element's way,
   * `released` once the page has it, `pending` before its first move, and
   * `none` without a touch.
   */
  readonly state: 'none' | 'pending' | 'held' | 'released';
  /** Removes the listeners. */
  stop(): void;
}

interface Hold {
  identifier: number;
  startX: number;
  startY: number;
  target: EventTarget | null;
  direction: ReturnType<OneWayTouchHoldOptions['direction']>;
  verdict: 'pending' | 'held' | 'released';
  judgedUncancelable: boolean;
}

/**
 * A first move reads as a one-way pan's first move: toward the direction
 * holds; across, away, or exactly between them leaves the touch to the page
 * (PanGestureRecognizer's `classify`, where only a `begin` holds).
 */
function firstMove(
  direction: Hold['direction'],
  dx: number,
  dy: number,
): Hold['verdict'] {
  return classifyPan(direction, 1, {x: dx, y: dy}) === 'begin'
    ? 'held'
    : 'released';
}

/**
 * Holds a finger's touch on `element` from a first move its own way. The
 * listener is non-passive and is on the element before any touch starts,
 * because Safari honours a blocking listener only when it was there first.
 * A layer's input hold refuses the touch. An uncancelable move ends the
 * hold only when the browser could pan along the finger's main axis, as the
 * gesture host judges it. A `pointercancel` always ends it.
 */
export function holdOneWayTouch(
  element: HTMLElement,
  options: OneWayTouchHoldOptions,
): OneWayTouchHold {
  let hold: Hold | null = null;
  // Chromium sends a finger's pointermoves inside its touch slop and holds
  // back the touchmoves, so the first pointermove can be the first move.
  let finger: {pointerId: number; x: number; y: number} | null = null;

  const decide = (dx: number, dy: number) => {
    if (hold != null && hold.verdict === 'pending' && (dx !== 0 || dy !== 0)) {
      hold.verdict = firstMove(hold.direction, dx, dy);
    }
  };

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    hold =
      event.touches.length === 1 &&
      touch != null &&
      !(event.target instanceof Node && holdsTouch(event.target)) &&
      options.shouldReceive(event.target)
        ? {
            identifier: touch.identifier,
            startX: touch.clientX,
            startY: touch.clientY,
            target: event.target,
            direction: options.direction(),
            verdict: 'pending',
            judgedUncancelable: false,
          }
        : null;
  };

  const onTouchMove = (event: TouchEvent) => {
    if (hold == null) {
      return;
    }
    if (event.touches.length !== 1) {
      // A second finger is the page's pinch.
      hold.verdict = 'released';
      return;
    }
    const current = hold;
    const touch = Array.from(event.changedTouches).find(
      candidate => candidate.identifier === current.identifier,
    );
    if (touch == null) {
      return;
    }
    const dx = touch.clientX - current.startX;
    const dy = touch.clientY - current.startY;
    decide(dx, dy);
    if (current.verdict !== 'held') {
      return;
    }
    if (event.cancelable) {
      event.preventDefault();
      return;
    }
    if (!current.judgedUncancelable) {
      current.judgedUncancelable = true;
      const scroll = createNativeScrollProbe(current.target);
      if (
        scroll.allowsNativePan !== false &&
        couldPanAlongMainAxis(scroll, dx, dy)
      ) {
        current.verdict = 'released';
      }
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    finger =
      event.pointerType === 'touch' && event.isPrimary
        ? {pointerId: event.pointerId, x: event.clientX, y: event.clientY}
        : null;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (finger != null && event.pointerId === finger.pointerId) {
      decide(event.clientX - finger.x, event.clientY - finger.y);
    }
  };

  const onPointerCancel = (event: PointerEvent) => {
    if (hold != null && finger?.pointerId === event.pointerId) {
      hold.verdict = 'released';
    }
  };

  const onTouchEnd = () => {
    hold = null;
    finger = null;
  };

  element.addEventListener('pointerdown', onPointerDown, {passive: true});
  element.addEventListener('pointermove', onPointerMove, {passive: true});
  element.addEventListener('pointercancel', onPointerCancel, {passive: true});
  element.addEventListener('touchstart', onTouchStart, {passive: true});
  element.addEventListener('touchmove', onTouchMove, {passive: false});
  element.addEventListener('touchend', onTouchEnd, {passive: true});
  element.addEventListener('touchcancel', onTouchEnd, {passive: true});

  return {
    get state() {
      return hold?.verdict ?? 'none';
    },
    stop() {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointercancel', onPointerCancel);
      element.removeEventListener('touchstart', onTouchStart);
      element.removeEventListener('touchmove', onTouchMove);
      element.removeEventListener('touchend', onTouchEnd);
      element.removeEventListener('touchcancel', onTouchEnd);
    },
  };
}

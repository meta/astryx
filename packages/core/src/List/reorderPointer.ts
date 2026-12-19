// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file reorderPointer.ts
 * @input A collection's container, how to find a handle from an event's
 *   target, and the touch layer's hold (List/ListReorderTouch.ts)
 * @output `attachReorderMouse` and `attachReorderHold`: a reorder's pointer
 *   input. A mouse, or a pen where the primary pointer is fine, drags from a
 *   handle at once; a finger, and a pen where it is coarse, after a hold.
 *   Each reports a drag's began, changed, ended and cancelled positions
 * @position Read by List's reorder session (List/listReorderEngine.tsx), and
 *   by Lab collections through `@astryxdesign/core/internal/reorder-mode`
 */

import {VelocityTracker} from '../gestures/VelocityTracker';
import {msSinceInput} from '../utils/inputAge';
import {motionNow} from '../utils/rowMotion';
import {attachTouchHold} from './ListReorderTouch';

/** How far, in px, a mouse moves from its press before it drags. */
export const MOUSE_DRAG_SLOP = 4;

/** A drag's position from a handle, in the viewport. */
export interface ReorderPointerEvent {
  readonly state: 'began' | 'changed' | 'ended' | 'cancelled';
  readonly x: number;
  readonly y: number;
  /** At a release, the pointer's velocity in px/s. */
  readonly velocity?: {readonly x: number; readonly y: number};
  /** At a release, its time on the motion clock. */
  readonly time?: number;
}

/** What a reorder's pointer input reads from its collection. */
export interface ReorderPointerOptions {
  /** The reorder handle an event's target is in, or null. */
  readonly handleOf: (target: EventTarget | null) => HTMLElement | null;
  /** A drag from `handle`: its began, changed, ended or cancelled position. */
  readonly onGesture: (handle: HTMLElement, event: ReorderPointerEvent) => void;
}

/** A collection's mouse input, and the press it holds. */
export interface ReorderMouse {
  /** Ends the press in progress, if any, without a report. */
  endPress(): void;
  detach(): void;
}

/**
 * Whether a pointer drags from a handle without a hold: a mouse, or a pen
 * where the primary pointer is fine. A finger, and a pen where the primary
 * pointer is coarse, keep the hold (`attachReorderHold`).
 */
function dragsAtOnce(pointerType: string, isCoarsePointer: boolean): boolean {
  return pointerType === 'mouse' || (pointerType === 'pen' && !isCoarsePointer);
}

/**
 * Lets a mouse, or a pen where the primary pointer is fine, drag from a
 * handle without a hold. `isCoarsePointer` is read at each press. There is
 * one pointerdown listener on `container`. While a press is down, its move
 * and lift listeners sit there too. The press is the handle's until it
 * lifts, through pointer capture. It drags once it has moved
 * MOUSE_DRAG_SLOP from where it pressed. `onPress` runs at each press on a
 * handle, before it can drag.
 */
export function attachReorderMouse(
  container: HTMLElement,
  isCoarsePointer: () => boolean,
  options: ReorderPointerOptions & {readonly onPress?: () => void},
): ReorderMouse {
  let endCurrent: (() => void) | null = null;
  const onPointerDown = (event: PointerEvent) => {
    if (
      !dragsAtOnce(event.pointerType, isCoarsePointer()) ||
      event.button !== 0
    ) {
      return;
    }
    const handle = options.handleOf(event.target);
    if (handle == null) {
      return;
    }
    endCurrent?.();
    options.onPress?.();
    const {pointerId, clientX: x, clientY: y} = event;
    let isDragging = false;
    // The pointer's velocity, for the glide a release hands it to.
    const velocity = new VelocityTracker();
    velocity.add(x, y, event.timeStamp);
    const end = () => {
      container.removeEventListener('pointermove', onMove);
      container.removeEventListener('pointerup', onUp);
      container.removeEventListener('pointercancel', onCancel);
      container.removeEventListener('lostpointercapture', onCancel);
      if (handle.hasPointerCapture?.(pointerId)) {
        handle.releasePointerCapture(pointerId);
      }
      if (endCurrent === end) {
        endCurrent = null;
      }
    };
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) {
        return;
      }
      velocity.add(move.clientX, move.clientY, move.timeStamp);
      if (!isDragging) {
        if (Math.hypot(move.clientX - x, move.clientY - y) < MOUSE_DRAG_SLOP) {
          return;
        }
        isDragging = true;
        options.onGesture(handle, {state: 'began', x, y});
      }
      options.onGesture(handle, {
        state: 'changed',
        x: move.clientX,
        y: move.clientY,
      });
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId !== pointerId) {
        return;
      }
      end();
      if (isDragging) {
        velocity.add(up.clientX, up.clientY, up.timeStamp);
        options.onGesture(handle, {
          state: 'ended',
          x: up.clientX,
          y: up.clientY,
          velocity: velocity.velocity(up.timeStamp),
          // The release on the motion clock, from the pointer's own stamp.
          time: motionNow() - msSinceInput(up.timeStamp, up),
        });
      }
    };
    const onCancel = (cancel: PointerEvent) => {
      if (cancel.pointerId !== pointerId) {
        return;
      }
      end();
      if (isDragging) {
        options.onGesture(handle, {
          state: 'cancelled',
          x: cancel.clientX,
          y: cancel.clientY,
        });
      }
    };
    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerup', onUp);
    container.addEventListener('pointercancel', onCancel);
    container.addEventListener('lostpointercapture', onCancel);
    handle.setPointerCapture?.(pointerId);
    endCurrent = end;
  };
  container.addEventListener('pointerdown', onPointerDown);
  return {
    endPress: () => endCurrent?.(),
    detach: () => {
      endCurrent?.();
      container.removeEventListener('pointerdown', onPointerDown);
    },
  };
}

/** A long press's state as a reorder gesture's; null while it waits. */
function stateOf(state: string): ReorderPointerEvent['state'] | null {
  switch (state) {
    case 'began':
    case 'changed':
    case 'ended':
    case 'cancelled':
      return state;
    case 'failed':
      return 'cancelled';
    default:
      return null;
  }
}

/**
 * Lets a finger held still on a handle drag from it, under every primary
 * pointer, and a pen where the primary pointer is coarse. One recognizer on
 * `container` receives only the touches that begin on its handles. Returns
 * the detach.
 */
export function attachReorderHold(
  container: HTMLElement,
  isCoarsePointer: boolean,
  options: ReorderPointerOptions,
): () => void {
  let held: HTMLElement | null = null;
  // The finger's velocity, for the glide a release hands it to.
  const velocity = new VelocityTracker();
  return attachTouchHold(
    container,
    isCoarsePointer ? ['touch', 'pen'] : ['touch'],
    target => {
      const handle = options.handleOf(target as EventTarget | null);
      if (handle != null) {
        held = handle;
      }
      return handle != null;
    },
    recognizer => {
      const state = stateOf(recognizer.state);
      if (state === 'began') {
        velocity.reset();
      }
      // One sample per event, at the event's time.
      const touch = recognizer.trackedTouches[0];
      if (touch != null && state != null && state !== 'cancelled') {
        velocity.add(touch.x, touch.y, touch.time);
      }
      if (state == null || held == null) {
        return;
      }
      const {x, y} = recognizer.location();
      options.onGesture(held, {
        state,
        x,
        y,
        velocity:
          state === 'ended' && touch != null
            ? velocity.velocity(touch.time)
            : undefined,
        // A tracked touch keeps the time of its last move, which can be long
        // before the lift. The recognizer ends in the lift's own task, so
        // now is the lift.
        time: state === 'ended' ? motionNow() : undefined,
      });
    },
    target => options.handleOf(target as EventTarget | null) != null,
  );
}

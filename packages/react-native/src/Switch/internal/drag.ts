// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Switch/internal/drag.ts
 * @position Private to Switch. The drawn switch's drag (Switch.shared.tsx `useSwitchDrag`) as pure rules the tests
 * hold: UISwitch and the Material switch let a finger drag the thumb across the track. The thumb follows the finger,
 * clamped to the track; a release past the midpoint commits the new state and one before it slides the thumb back; a
 * flick commits toward where it was thrown wherever the thumb rests (a finger that stopped before lifting throws nothing). Which drags are the switch's (the gesture-ownership
 * protocol's `canHandle` and the native touch frame's `owns`, platform/gestureOwnerView) is decided here too. The slop
 * and the velocity window are gesture parameters (the theme's touch slop, internal/velocity), not styles.
 */
import {DRAG_SNAP_STOP_MS} from '../../platform/gestures/dragSnap';
import type {GestureDirection} from '../../platform/gestureOwner';
import {
  NO_OWNS,
  ownsFrom,
  type GestureOwns,
} from '../../platform/gestureOwnerView';

export const SWITCH_DRAG = {
  /**
   * A release at least this fast along the track (dp/ms, toward either end) commits toward the flick, wherever the
   * thumb rests: the Material switch's swipe velocity threshold (125 dp/s). UISwitch's own threshold is not public.
   */
  flickVelocity: 0.125,
  /**
   * A release longer than this (ms) after the finger's last move carries no flick, whatever the last moves' speed: the
   * finger stopped before lifting, so the midpoint decides. The native drag view's rule (dragSnapReleaseVelocity).
   */
  stoppedMs: DRAG_SNAP_STOP_MS,
} as const;

export type SwitchDragAxis = 'pending' | 'horizontal' | 'vertical';

/** A drag along the track is the switch's: either way (toward on, or back toward off). */
export function switchCanHandle(direction: GestureDirection): boolean {
  return direction === 'left' || direction === 'right';
}

/** The switch's `owns`: both horizontal directions; nothing while it cannot change (disabled, loading). */
export function switchOwns({isEnabled}: {isEnabled: boolean}): GestureOwns {
  return isEnabled ? ownsFrom(switchCanHandle) : NO_OWNS;
}

/**
 * The axis of a touch that has moved (dx, dy) from its start, decided once past `lock` (the theme's touch slop, the
 * distance an enclosing swipe row decides at, so the switch under the finger decides no later): horizontal is the
 * switch's drag, vertical the list's scroll (the same rule as Item's `swipeAxis`).
 */
export function switchDragAxis(
  dx: number,
  dy: number,
  lock: number,
): SwitchDragAxis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= lock) {
    return 'pending';
  }
  return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
}

/**
 * Where the thumb is (0 off, 1 on) for a finger that has moved `travel` dp toward the on end since the touch began, from
 * a drag that started with the thumb at `base`; `range` is the thumb's travel between its rests (switchThumbTravel).
 * Clamped to the track: the thumb never leaves it.
 */
export function switchDragProgress(
  base: number,
  travel: number,
  range: number,
): number {
  if (!(range > 0)) {
    return base;
  }
  return Math.min(1, Math.max(0, base + travel / range));
}

/**
 * Whether a released drag leaves the switch on: a flick (`velocity` dp/ms toward the on end, from the last 100 ms of
 * the touch) commits toward its direction; otherwise the side of the midpoint the thumb rests on.
 */
export function switchDragRelease({
  progress,
  velocity,
}: {
  progress: number;
  velocity: number;
}): boolean {
  if (Math.abs(velocity) >= SWITCH_DRAG.flickVelocity) {
    return velocity > 0;
  }
  return progress >= 0.5;
}

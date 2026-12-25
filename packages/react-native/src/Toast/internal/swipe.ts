// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Toast's swipe release rule and drag ownership (not exported). */
import type {GestureDirection} from '../../platform/gestureOwner';
import {
  NO_OWNS,
  ownsFrom,
  type GestureOwns,
} from '../../platform/gestureOwnerView';
import {TOAST_SWIPE} from '../Toast.styles';

/** A drag that is the Toast's (gesture-ownership protocol): sideways either way, and toward its region's edge. */
export function toastCanHandle(
  edgeSign: 1 | -1,
  direction: GestureDirection,
): boolean {
  return (
    direction === 'left' ||
    direction === 'right' ||
    direction === (edgeSign > 0 ? 'down' : 'up')
  );
}

/** The Toast card's `owns` (platform/gestureOwnerView): what `toastCanHandle` takes, while it is shown. */
export function toastOwns({
  shown,
  edgeSign,
}: {
  shown: boolean;
  edgeSign: 1 | -1;
}): GestureOwns {
  return shown
    ? ownsFrom(direction => toastCanHandle(edgeSign, direction))
    : NO_OWNS;
}

/**
 * Whether a released swipe dismisses (core useToastGesture): past max(0.4 × the card's size along the axis, 48 dp), or
 * a real flick — at least 48 dp, leaving at 1.2 dp/ms or faster by the last 100 ms of samples (internal/velocity: two
 * samples at least 16 ms apart, so a single coarse step reads as no speed at all). Otherwise it springs back.
 */
export function toastLeaves({
  travel,
  speed,
  size,
}: {
  travel: number;
  speed: number;
  size: number;
}): boolean {
  const threshold = Math.max(
    size * TOAST_SWIPE.dismissRatio,
    TOAST_SWIPE.flickMin,
  );
  return (
    travel >= threshold ||
    (travel >= TOAST_SWIPE.flickMin && speed >= TOAST_SWIPE.flickVelocity)
  );
}

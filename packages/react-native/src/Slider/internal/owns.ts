// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Slider/internal/owns.ts
 * @position Private to Slider. Which drags are the Slider's: the gesture-ownership protocol's `canHandle` and the
 * native gesture-owner frame's `owns` (platform/gestureOwnerView), as pure functions.
 */
import type {GestureDirection} from '../../platform/gestureOwner';
import {
  NO_OWNS,
  ownsFrom,
  type GestureOwns,
} from '../../platform/gestureOwnerView';

/** A drag along the track is the Slider's: either way along its axis. */
export function sliderCanHandle(
  vertical: boolean,
  direction: GestureDirection,
): boolean {
  return vertical
    ? direction === 'up' || direction === 'down'
    : direction === 'left' || direction === 'right';
}

/** The Slider's `owns`: both directions along its axis (a left-to-right drag in LTR included); nothing while disabled. */
export function sliderOwns({
  vertical,
  isDisabled,
}: {
  vertical: boolean;
  isDisabled: boolean;
}): GestureOwns {
  return isDisabled
    ? NO_OWNS
    : ownsFrom(direction => sliderCanHandle(vertical, direction));
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file panDirection.ts
 * @input A pan's direction, its axis ratio and a translation
 * @output PanDirection and classifyPan, the rule that reads a movement as
 *   the start of a pan limited to a direction
 * @position Gestures module. PanGestureRecognizer and the one-way touch hold
 *   (touchHold.ts) read a first move with it.
 */

import type {Point} from './types';

export type PanDirection =
  'any' | 'horizontal' | 'vertical' | 'left' | 'right' | 'up' | 'down';

export const DIRECTION_VECTORS: Partial<Record<PanDirection, Point>> = {
  left: {x: -1, y: 0},
  right: {x: 1, y: 0},
  up: {x: 0, y: -1},
  down: {x: 0, y: 1},
};

/**
 * What a movement means for a pan limited to `direction`: begin, fail, or
 * undecided (between `axisRatio`'s lines).
 */
export function classifyPan(
  direction: PanDirection,
  axisRatio: number,
  translation: Point,
): 'begin' | 'fail' | 'wait' {
  if (direction === 'any') {
    return 'begin';
  }
  const isHorizontal =
    direction === 'horizontal' || direction === 'left' || direction === 'right';
  const along = isHorizontal ? translation.x : translation.y;
  const across = Math.abs(isHorizontal ? translation.y : translation.x);
  const magnitude = Math.abs(along);
  if (magnitude > axisRatio * across) {
    // The axis is decided; a one-way pan also needs the right sign.
    const vector = DIRECTION_VECTORS[direction];
    const sign = vector == null ? 0 : vector.x + vector.y;
    return sign === 0 || Math.sign(along) === sign ? 'begin' : 'fail';
  }
  return across * Math.min(1, axisRatio) > magnitude ? 'fail' : 'wait';
}

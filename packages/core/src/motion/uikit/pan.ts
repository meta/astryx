// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pan.ts
 * @input Nothing
 * @output Exports PAN_HYSTERESIS_PX
 * @position The one source of the pan's begin travel. The constants table's
 *   `pan` entry (gestures.ts, which carries the source) takes its value from
 *   here, and so does ChatLayout's drag watcher, which imports only this
 *   module: a chat page does not pay for the whole gestures table.
 *
 * SYNC: When modified, update pan.test.ts.
 */

/**
 * How far a finger travels along either axis before a pan begins, in px:
 * `UIPanGestureRecognizer`'s hysteresis (see `UIKIT_GESTURES.pan.hysteresis`
 * for the source).
 */
export const PAN_HYSTERESIS_PX = 10;

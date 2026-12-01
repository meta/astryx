// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tap.ts
 * @input Nothing
 * @output Exports TAP_ALLOWABLE_MOVEMENT_PX
 * @position The one source of the tap's allowable movement. The constants
 *   table's `tap` entry (gestures.ts, which carries the source) takes its
 *   value from here, and so does the gesture counter, which imports only
 *   this module: a component that counts gestures does not pay for the
 *   whole gestures table.
 *
 * SYNC: When modified, update tap.test.ts.
 */

/**
 * How far a finger may travel from where it landed before a tap fails, in
 * px, as a distance: `UITapGestureRecognizer`'s allowable movement (see
 * `UIKIT_GESTURES.tap.allowableMovement` for the source).
 */
export const TAP_ALLOWABLE_MOVEMENT_PX = 45;

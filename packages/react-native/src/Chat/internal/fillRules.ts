// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * ChatLayout `fillsScreen`'s measurement rules (internal tuning; the layout's own, not the library's surface): when a
 * measured window top is the frame's resting place, and how long the frame keeps asking while it is not.
 */

/** The least height a filled chat can be: a measurement leaving less is the frame mid-transition, not its place. */
export const CHAT_LAYOUT_MIN_FILL = 100;

/** How many animation frames a fill re-measures while the frame is mid-transition before it stops asking. */
export const FILL_REMEASURE_FRAMES = 90;

/**
 * Whether a measured window top is the frame's resting place: in the window with room for a chat (a top at or past the
 * window's bottom band is a presented route's view still sliding in from below), and the same as the previous frame's
 * reading (`previous`: a reading on its way up passes the room test while the view still moves; only two consecutive
 * frames agreeing settle it; the first reading of a measurement, with no previous, never does).
 */
export function isSettledFillTop(
  windowHeight: number,
  windowTop: number,
  previous: number | null,
): boolean {
  if (
    !Number.isFinite(windowTop) ||
    windowTop < 0 ||
    windowHeight - windowTop < CHAT_LAYOUT_MIN_FILL
  ) {
    return false;
  }
  return previous !== null && Math.abs(previous - windowTop) <= 0.5;
}

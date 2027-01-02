// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cardPlacement.ts
 * @output The tooltip card's gap, the size of the hover highlight that the
 *   card clears, and the test for whether a card fits on the right
 * @position Package-internal; ChartTooltip and the point mode that dot marks
 *   install place their cards with it
 */

/** Radius and stroke of the hover-dot highlight, in CSS px. */
export const HOVER_DOT_RADIUS = 4;
export const HOVER_DOT_STROKE = 2;
export const CARD_GAP = 8;

/**
 * Whether a card that starts at `rightX` fits on the right. The test keeps the
 * clamp's viewport margin. Then the clamp does not move a card that fits into
 * its gap.
 */
export function fitsOnRight(
  rightX: number,
  cardWidth: number,
  viewportWidth: number,
  margin: number,
): boolean {
  return rightX + cardWidth <= viewportWidth - margin;
}

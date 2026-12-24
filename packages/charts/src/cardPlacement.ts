// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cardPlacement.ts
 * @input An anchor box, the card's size, the viewport's size and a placement
 * @output placeCard, where a tooltip card goes in viewport px, and CARD_GAP
 * @position Pure, package-internal; ChartTooltip places its x-group, point and
 *   cell cards with it
 */

import type {ChartTooltipPlacement} from './ChartTooltip';

/** The gap between a card and its anchor, and the viewport margin it keeps. */
export const CARD_GAP = 8;

/** A box in viewport px. */
export interface ViewportBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface CardPlacementOptions {
  /** Beside the anchor, center the card on it instead of aligning the tops. */
  readonly centered?: boolean;
  /**
   * Under `top`, put the card below the anchor when it would start inside the
   * top margin, instead of moving it down to the margin.
   */
  readonly flipBelow?: boolean;
  /** Under `auto`, try the left side first, as in a right-to-left region. */
  readonly mirror?: boolean;
}

/**
 * Where a card goes beside `anchor`. `top` centers it above the anchor.
 * `left` and `right` put it on that side. `auto` takes the right side, or the
 * left when the card's far edge would pass the viewport margin; with `mirror`
 * it tries the left first. The card then stays inside the viewport margin.
 * Card and viewport sizes are whole px, as the browser reports them.
 */
export function placeCard(
  anchor: ViewportBox,
  card: {readonly width: number; readonly height: number},
  viewport: {readonly width: number; readonly height: number},
  placement: ChartTooltipPlacement,
  {
    centered = false,
    flipBelow = false,
    mirror = false,
  }: CardPlacementOptions = {},
): {x: number; y: number} {
  const clampY = (y: number) =>
    Math.max(CARD_GAP, Math.min(y, viewport.height - card.height - CARD_GAP));
  let x: number;
  let y: number;
  if (placement === 'top') {
    x = (anchor.left + anchor.right) / 2 - card.width / 2;
    y = anchor.top - CARD_GAP - card.height;
    if (!flipBelow) {
      y = clampY(y);
    } else if (y < CARD_GAP) {
      y = anchor.bottom + CARD_GAP;
    }
  } else {
    const rightX = anchor.right + CARD_GAP;
    const leftX = anchor.left - CARD_GAP - card.width;
    // The fit test keeps the clamp's margin, so the clamp below never moves a
    // card that fits.
    const fitsRight = rightX + card.width <= viewport.width - CARD_GAP;
    if (placement === 'right') {
      x = rightX;
    } else if (placement === 'left') {
      x = leftX;
    } else if (mirror) {
      x = leftX >= CARD_GAP ? leftX : rightX;
    } else {
      x = fitsRight ? rightX : leftX;
    }
    y = clampY(
      centered
        ? (anchor.top + anchor.bottom) / 2 - card.height / 2
        : anchor.top,
    );
  }
  x = Math.max(CARD_GAP, Math.min(x, viewport.width - card.width - CARD_GAP));
  return {x, y};
}

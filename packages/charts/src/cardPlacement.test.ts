// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cardPlacement.test.ts
 * @input placeCard, and the three placements it replaced, kept here verbatim
 * @output Pins that placeCard places the x-group, point and cell cards as the
 *   three earlier placements did, over generated anchors, cards, viewports
 *   and placements
 * @position Unit test beside cardPlacement.ts
 */

import {describe, expect, it} from 'vitest';
import {placeCard} from './cardPlacement';
import type {ChartTooltipPlacement} from './ChartTooltip';

// The oracle: the three placements as ChartTooltip wrote them before they
// shared placeCard.
function fitsOnRight(rightX: number, w: number, vw: number, m: number) {
  return rightX + w <= vw - m;
}

function groupedOracle(
  screenX: number,
  screenY: number,
  cardWidth: number,
  cardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  placement: string,
) {
  const gap = 8;
  let x: number;
  let y = screenY;
  switch (placement) {
    case 'left':
      x = screenX - cardWidth - gap;
      break;
    case 'right':
      x = screenX + gap;
      break;
    case 'top':
      x = screenX - cardWidth / 2;
      y = screenY - cardHeight - gap;
      break;
    default: {
      const rightX = screenX + gap;
      x = fitsOnRight(rightX, cardWidth, viewportWidth, gap)
        ? rightX
        : screenX - cardWidth - gap;
    }
  }
  x = Math.max(gap, Math.min(x, viewportWidth - cardWidth - gap));
  y = Math.max(gap, Math.min(y, viewportHeight - cardHeight - gap));
  return {x, y};
}

function pointOracle(
  centerX: number,
  centerY: number,
  clearance: number,
  cardWidth: number,
  cardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  placement: string,
) {
  const CARD_GAP = 8;
  const rightX = centerX + clearance + CARD_GAP;
  const leftX = centerX - clearance - CARD_GAP - cardWidth;
  let x: number;
  let y = centerY - cardHeight / 2;
  switch (placement) {
    case 'left':
      x = leftX;
      break;
    case 'right':
      x = rightX;
      break;
    case 'top':
      x = centerX - cardWidth / 2;
      y = centerY - clearance - CARD_GAP - cardHeight;
      break;
    default:
      x = fitsOnRight(rightX, cardWidth, viewportWidth, CARD_GAP)
        ? rightX
        : leftX;
  }
  x = Math.max(CARD_GAP, Math.min(x, viewportWidth - cardWidth - CARD_GAP));
  y = Math.max(CARD_GAP, Math.min(y, viewportHeight - cardHeight - CARD_GAP));
  return {x, y};
}

function cellOracle(
  box: {left: number; top: number; right: number; bottom: number},
  cardWidth: number,
  cardHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  placement: string,
  rightToLeft: boolean,
) {
  const CARD_GAP = 8;
  const margin = CARD_GAP;
  let x: number;
  let y: number;
  if (placement === 'top') {
    x = (box.left + box.right) / 2 - cardWidth / 2;
    y = box.top - CARD_GAP - cardHeight;
    if (y < margin) {
      y = box.bottom + CARD_GAP;
    }
  } else {
    const rightX = box.right + CARD_GAP;
    const leftX = box.left - CARD_GAP - cardWidth;
    if (placement === 'right') {
      x = rightX;
    } else if (placement === 'left') {
      x = leftX;
    } else if (rightToLeft) {
      x = leftX >= margin ? leftX : rightX;
    } else {
      x = fitsOnRight(rightX, cardWidth, viewportWidth, margin)
        ? rightX
        : leftX;
    }
    y = Math.max(
      margin,
      Math.min(box.top, viewportHeight - margin - cardHeight),
    );
  }
  x = Math.max(margin, Math.min(x, viewportWidth - cardWidth - margin));
  return {x, y};
}

const PLACEMENTS: ChartTooltipPlacement[] = ['auto', 'left', 'right', 'top'];

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

describe('placeCard', () => {
  it('places exactly as the x-group, point and cell placements did, over generated cases', () => {
    const next = random(17);
    const whole = (max: number) => Math.floor(next() * (max + 1));
    let cases = 0;
    const compare = (
      got: {x: number; y: number},
      want: {x: number; y: number},
      label: unknown,
    ) => {
      cases++;
      expect({label, ...got}).toEqual({label, ...want});
    };
    for (let i = 0; i < 600; i++) {
      const viewport = {width: 200 + whole(1400), height: 200 + whole(800)};
      const card = {width: whole(500), height: whole(400)};
      const placement = PLACEMENTS[whole(3)];
      const x = next() * (viewport.width + 200) - 100;
      const y = next() * (viewport.height + 200) - 100;

      compare(
        placeCard(
          {left: x, top: y, right: x, bottom: y},
          card,
          viewport,
          placement,
        ),
        groupedOracle(
          x,
          y,
          card.width,
          card.height,
          viewport.width,
          viewport.height,
          placement,
        ),
        {mode: 'grouped', i},
      );

      const clearance = next() * 12;
      compare(
        placeCard(
          {
            left: x - clearance,
            top: y - clearance,
            right: x + clearance,
            bottom: y + clearance,
          },
          card,
          viewport,
          placement,
          {centered: true},
        ),
        pointOracle(
          x,
          y,
          clearance,
          card.width,
          card.height,
          viewport.width,
          viewport.height,
          placement,
        ),
        {mode: 'point', i},
      );

      const box = {
        left: x,
        top: y,
        right: x + next() * 200,
        bottom: y + next() * 200,
      };
      const rtl = next() < 0.5;
      compare(
        placeCard(box, card, viewport, placement, {
          flipBelow: true,
          mirror: rtl,
        }),
        cellOracle(
          box,
          card.width,
          card.height,
          viewport.width,
          viewport.height,
          placement,
          rtl,
        ),
        {mode: 'cell', i},
      );
    }
    expect(cases).toBe(1800);
  });
});

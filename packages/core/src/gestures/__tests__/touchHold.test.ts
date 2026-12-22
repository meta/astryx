// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it} from 'vitest';
import {holdOneWayTouch} from '../touchHold';

function touchEvent(
  type: string,
  points: {x: number; y: number}[],
  {
    cancelable = true,
    lifted = false,
  }: {cancelable?: boolean; lifted?: boolean} = {},
): Event {
  const event = new Event(type, {bubbles: true, cancelable});
  const list = points.map((p, identifier) => ({
    identifier,
    clientX: p.x,
    clientY: p.y,
  }));
  Object.defineProperty(event, 'touches', {value: lifted ? [] : list});
  Object.defineProperty(event, 'changedTouches', {value: list});
  return event;
}

function pointerEvent(type: string, x: number, y: number): Event {
  const event = new Event(type, {bubbles: true});
  Object.assign(event, {
    pointerType: 'touch',
    isPrimary: true,
    pointerId: 1,
    clientX: x,
    clientY: y,
  });
  return event;
}

let card: HTMLDivElement;
afterEach(() => card?.remove());

function setup(direction: 'down' | 'up' = 'down') {
  card = document.createElement('div');
  document.body.append(card);
  const hold = holdOneWayTouch(card, {
    direction: () => direction,
    shouldReceive: () => true,
  });
  return hold;
}

describe('holdOneWayTouch', () => {
  it('holds the touch from a first move toward the direction', () => {
    const hold = setup('down');
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    const move = touchEvent('touchmove', [{x: 11, y: 18}]);
    card.dispatchEvent(move);
    expect(hold.state).toBe('held');
    expect(move.defaultPrevented).toBe(true);
  });

  it('leaves the touch to the page from a first move across or away', () => {
    for (const to of [
      {x: 20, y: 11},
      {x: 10, y: 2},
    ]) {
      const hold = setup('down');
      card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
      const move = touchEvent('touchmove', [to]);
      card.dispatchEvent(move);
      expect(hold.state).toBe('released');
      expect(move.defaultPrevented).toBe(false);
      hold.stop();
      card.remove();
    }
  });

  it('leaves an exactly diagonal first move to the page', () => {
    const hold = setup('down');
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    card.dispatchEvent(touchEvent('touchmove', [{x: 11, y: 11}]));
    expect(hold.state).toBe('released');
  });

  it('reads the first pointermove when Chromium holds back the touchmoves', () => {
    const hold = setup('down');
    card.dispatchEvent(pointerEvent('pointerdown', 10, 10));
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    card.dispatchEvent(pointerEvent('pointermove', 22, 12));
    const move = touchEvent('touchmove', [{x: 22, y: 30}]);
    card.dispatchEvent(move);
    expect(hold.state).toBe('released');
    expect(move.defaultPrevented).toBe(false);
  });

  it('keeps the hold on an uncancelable move the browser could not pan', () => {
    const hold = setup('down');
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    card.dispatchEvent(touchEvent('touchmove', [{x: 10, y: 20}]));
    card.dispatchEvent(
      touchEvent('touchmove', [{x: 10, y: 30}], {cancelable: false}),
    );
    // Nothing under the card scrolls, so the browser did not take it.
    expect(hold.state).toBe('held');
  });

  it('ends the hold when the browser takes the finger', () => {
    const hold = setup('down');
    card.dispatchEvent(pointerEvent('pointerdown', 10, 10));
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    card.dispatchEvent(touchEvent('touchmove', [{x: 10, y: 20}]));
    card.dispatchEvent(pointerEvent('pointercancel', 10, 20));
    expect(hold.state).toBe('released');
  });

  it('gives a second finger to the page', () => {
    const hold = setup('down');
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    card.dispatchEvent(
      touchEvent('touchmove', [
        {x: 10, y: 20},
        {x: 40, y: 20},
      ]),
    );
    expect(hold.state).toBe('released');
  });

  it('stops listening once stopped', () => {
    const hold = setup('down');
    hold.stop();
    card.dispatchEvent(touchEvent('touchstart', [{x: 10, y: 10}]));
    const move = touchEvent('touchmove', [{x: 10, y: 20}]);
    card.dispatchEvent(move);
    expect(hold.state).toBe('none');
    expect(move.defaultPrevented).toBe(false);
  });
});

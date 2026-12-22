// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointerGesture.test.ts
 * @input Fake pointer events with a pointer type and a preventDefault spy
 * @output A mouse hovers and clears on leave. Touch and pen select from a
 *   press, scrub while down, and clear on lift or cancel.
 * @position Colocated test for pointerGesture.ts
 */

import {describe, it, expect, vi} from 'vitest';
import {
  createPointerGestureState,
  pointerGestureHandlers,
} from './pointerGesture';

function event(pointerType: string) {
  return {pointerType, preventDefault: vi.fn()};
}

function setup(canStart?: () => boolean) {
  const state = createPointerGestureState();
  const select = vi.fn();
  const clear = vi.fn();
  const h = pointerGestureHandlers(state, {select, clear, canStart});
  return {state, select, clear, h};
}

describe('pointerGestureHandlers', () => {
  it('lets a mouse hover and clears it on leave', () => {
    const {select, clear, h} = setup();
    const e = event('mouse');
    h.down(e);
    expect(select).not.toHaveBeenCalled();
    h.move(e);
    expect(select).toHaveBeenCalledTimes(1);
    h.leave();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('selects a touch on press, scrubs while down, and clears on lift', () => {
    const {state, select, clear, h} = setup();
    const press = event('touch');
    h.move(event('touch'));
    expect(select).not.toHaveBeenCalled();
    h.down(press);
    expect(press.preventDefault).toHaveBeenCalled();
    expect(state.active).toBe(true);
    h.move(event('touch'));
    expect(select).toHaveBeenCalledTimes(2);
    h.leave();
    expect(clear).not.toHaveBeenCalled();
    h.up();
    expect(state.active).toBe(false);
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('does not scrub after a lift until the next press', () => {
    const {select, h} = setup();
    h.down(event('pen'));
    h.up();
    h.move(event('pen'));
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('starts nothing for a press that canStart refuses', () => {
    const {state, select, h} = setup(() => false);
    const press = event('pen');
    h.down(press);
    h.move(event('pen'));
    expect(state.active).toBe(false);
    expect(select).not.toHaveBeenCalled();
    expect(press.preventDefault).not.toHaveBeenCalled();
  });
});

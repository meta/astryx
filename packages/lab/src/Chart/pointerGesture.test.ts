// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointerGesture.test.ts
 * @input Fake pointer events with a pointer type and a preventDefault spy
 * @output The shared rules: a mouse hovers and clears on leave; touch and pen
 *   select from a press, scrub while down, keep the selection after lift, and
 *   end it on a press outside the host, a second press on it, Escape, a
 *   scroll or a cancel; one kept selection per page
 * @position Colocated test for pointerGesture.ts
 */

import {afterEach, describe, it, expect, vi} from 'vitest';
import {
  createPointerGestureState,
  pointerGestureHandlers,
} from './pointerGesture';

function event(pointerType: string) {
  return {pointerType, preventDefault: vi.fn()};
}

const hosts: HTMLElement[] = [];

function setup({
  canStart,
  isSelected,
}: {canStart?: () => boolean; isSelected?: () => boolean} = {}) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  hosts.push(host);
  const state = createPointerGestureState();
  const select = vi.fn();
  const clear = vi.fn();
  const h = pointerGestureHandlers(state, {
    select,
    clear,
    host: () => host,
    canStart,
    isSelected,
  });
  return {host, state, select, clear, h};
}

afterEach(() => {
  for (const host of hosts.splice(0)) {
    host.remove();
  }
});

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

  it('selects a touch on press, scrubs while down, and keeps it after lift', () => {
    const {state, select, clear, h} = setup();
    const press = event('touch');
    h.move(event('touch'));
    expect(select).not.toHaveBeenCalled();
    h.down(press);
    expect(press.preventDefault).toHaveBeenCalled();
    h.move(event('touch'));
    expect(select).toHaveBeenCalledTimes(2);
    h.up();
    h.leave();
    expect(state.kept).toBe(true);
    expect(clear).not.toHaveBeenCalled();
    h.suspend();
  });

  it('ends a kept selection on a press outside the host, but not inside it', () => {
    const {host, clear, h} = setup();
    h.down(event('touch'));
    h.up();
    host.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    expect(clear).not.toHaveBeenCalled();
    document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('ends a kept selection on a second press on it, Escape, a scroll or a cancel', () => {
    let selected = false;
    const {clear, h} = setup({isSelected: () => selected});
    h.down(event('touch'));
    h.up();
    selected = true;
    h.down(event('touch'));
    h.up();
    expect(clear).toHaveBeenCalledTimes(1);

    selected = false;
    h.down(event('touch'));
    h.up();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(clear).toHaveBeenCalledTimes(2);

    h.down(event('pen'));
    h.up();
    window.dispatchEvent(new Event('scroll'));
    expect(clear).toHaveBeenCalledTimes(3);

    h.down(event('touch'));
    h.cancel();
    expect(clear).toHaveBeenCalledTimes(4);
  });

  it('keeps one selection per page', () => {
    const first = setup();
    const second = setup();
    first.h.down(event('touch'));
    first.h.up();
    second.h.down(event('touch'));
    expect(first.clear).toHaveBeenCalledTimes(1);
    second.h.up();
    second.h.suspend();
  });

  it('starts nothing for a press that canStart refuses', () => {
    const {state, select, h} = setup({canStart: () => false});
    const press = event('pen');
    h.down(press);
    h.move(event('pen'));
    expect(state.active).toBe(false);
    expect(select).not.toHaveBeenCalled();
    expect(press.preventDefault).not.toHaveBeenCalled();
  });
});

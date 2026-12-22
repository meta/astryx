// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pointerGesture.test.ts
 * @input Fake pointer events with a pointer type and a preventDefault spy
 * @output A mouse hovers. Touch and pen keep their selection after lift
 *   until a dismissal ends it. A page keeps one kept selection.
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

  it('ends a kept selection on a second press on it, a scroll or a cancel', () => {
    let selected = false;
    const onKeptChange = vi.fn();
    const host = document.createElement('div');
    document.body.appendChild(host);
    hosts.push(host);
    const clear = vi.fn();
    const h = pointerGestureHandlers(createPointerGestureState(), {
      select: vi.fn(),
      clear,
      host: () => host,
      isSelected: () => selected,
      onKeptChange,
    });
    h.down(event('touch'));
    h.up();
    expect(onKeptChange).toHaveBeenLastCalledWith(true, expect.any(Function));
    selected = true;
    h.down(event('touch'));
    h.up();
    expect(clear).toHaveBeenCalledTimes(1);
    expect(onKeptChange).toHaveBeenLastCalledWith(false, expect.any(Function));

    selected = false;
    h.down(event('pen'));
    h.up();
    window.dispatchEvent(new Event('scroll'));
    expect(clear).toHaveBeenCalledTimes(2);

    h.down(event('touch'));
    h.cancel();
    expect(clear).toHaveBeenCalledTimes(3);
    // Escape belongs to the shared layer stack, not to this helper.
    h.down(event('touch'));
    h.up();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(clear).toHaveBeenCalledTimes(3);
    h.dismiss();
  });

  it('treats a press inside a shadow root host as its own', () => {
    const outer = document.createElement('div');
    document.body.appendChild(outer);
    hosts.push(outer);
    const root = outer.attachShadow({mode: 'open'});
    const host = document.createElement('div');
    root.appendChild(host);
    const clear = vi.fn();
    const h = pointerGestureHandlers(createPointerGestureState(), {
      select: vi.fn(),
      clear,
      host: () => host,
    });
    h.down(event('touch'));
    h.up();
    host.dispatchEvent(
      new Event('pointerdown', {bubbles: true, composed: true}),
    );
    expect(clear).not.toHaveBeenCalled();
    document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('judges a press inside a closed shadow root from that root', () => {
    const outer = document.createElement('div');
    document.body.appendChild(outer);
    hosts.push(outer);
    const root = outer.attachShadow({mode: 'closed'});
    const host = document.createElement('div');
    const sibling = document.createElement('div');
    root.append(host, sibling);
    const clear = vi.fn();
    const h = pointerGestureHandlers(createPointerGestureState(), {
      select: vi.fn(),
      clear,
      host: () => host,
    });
    h.down(event('touch'));
    h.up();
    host.dispatchEvent(
      new Event('pointerdown', {bubbles: true, composed: true}),
    );
    expect(clear).not.toHaveBeenCalled();
    sibling.dispatchEvent(
      new Event('pointerdown', {bubbles: true, composed: true}),
    );
    expect(clear).toHaveBeenCalledTimes(1);

    h.down(event('touch'));
    h.up();
    document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    expect(clear).toHaveBeenCalledTimes(2);
  });

  it("ends a kept selection on a press on a shadow host's own box", () => {
    for (const mode of ['open', 'closed'] as const) {
      const outer = document.createElement('div');
      document.body.appendChild(outer);
      hosts.push(outer);
      const root = outer.attachShadow({mode});
      const host = document.createElement('div');
      root.appendChild(host);
      const clear = vi.fn();
      const h = pointerGestureHandlers(createPointerGestureState(), {
        select: vi.fn(),
        clear,
        host: () => host,
      });
      h.down(event('touch'));
      h.up();
      outer.dispatchEvent(
        new Event('pointerdown', {bubbles: true, composed: true}),
      );
      expect(clear).toHaveBeenCalledTimes(1);
    }
  });

  it('listens on the host document, such as an iframe', () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument as Document;
    const host = doc.createElement('div');
    doc.body.appendChild(host);
    const clear = vi.fn();
    const h = pointerGestureHandlers(createPointerGestureState(), {
      select: vi.fn(),
      clear,
      host: () => host,
    });
    h.down(event('touch'));
    h.up();
    doc.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    expect(clear).toHaveBeenCalledTimes(1);

    h.down(event('touch'));
    h.up();
    doc.defaultView?.dispatchEvent(new Event('scroll'));
    expect(clear).toHaveBeenCalledTimes(2);
    frame.remove();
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

  it('keeps only the selection lifted last when two contacts overlap', () => {
    const first = setup();
    const second = setup();
    first.h.down(event('touch'));
    second.h.down(event('touch'));
    first.h.up();
    second.h.up();
    expect(first.state.kept).toBe(false);
    expect(first.clear).toHaveBeenCalled();
    expect(second.state.kept).toBe(true);
    second.h.suspend();
  });

  it('releases the page on suspend, so another chart does not call the old clear', () => {
    const first = setup();
    const second = setup();
    first.h.down(event('touch'));
    first.h.up();
    first.h.suspend();
    second.h.down(event('touch'));
    second.h.up();
    expect(first.clear).not.toHaveBeenCalled();
    second.h.suspend();
  });

  it('releases the page when a mouse replaces a kept selection', () => {
    const first = setup();
    const second = setup();
    first.h.down(event('touch'));
    first.h.up();
    first.h.move(event('mouse'));
    second.h.down(event('touch'));
    second.h.up();
    expect(first.clear).not.toHaveBeenCalled();
    second.h.suspend();
  });

  it('resumes a kept selection after a re-attach, and a scroll still ends it', () => {
    const {state, clear, h} = setup();
    h.down(event('touch'));
    h.up();
    h.suspend();
    window.dispatchEvent(new Event('scroll'));
    expect(clear).not.toHaveBeenCalled();
    h.resume();
    window.dispatchEvent(new Event('scroll'));
    expect(clear).toHaveBeenCalledTimes(1);
    expect(state.kept).toBe(false);
  });

  it('moves instead of ending when a second press on the selection scrubs away', () => {
    let selected = false;
    const {state, select, clear, h} = setup({isSelected: () => selected});
    h.down(event('touch'));
    h.up();
    selected = true;
    h.down(event('touch'));
    selected = false;
    h.move(event('touch'));
    h.up();
    expect(clear).not.toHaveBeenCalled();
    expect(select).toHaveBeenCalledTimes(2);
    expect(state.kept).toBe(true);
    h.suspend();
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

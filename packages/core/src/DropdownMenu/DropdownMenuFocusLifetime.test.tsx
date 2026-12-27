// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, cleanup, fireEvent, render, screen} from '@testing-library/react';
import {StrictMode, useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {DropdownMenu} from './DropdownMenu';
import {__resetInteractionModalityForTest} from '../utils/interactionModality';

describe('DropdownMenu initial focus lifetime', () => {
  let frames: Map<number, FrameRequestCallback>;
  let nextFrame: number;
  let cancelFrame: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    __resetInteractionModalityForTest();
    frames = new Map();
    nextFrame = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++nextFrame, callback);
      return nextFrame;
    });
    cancelFrame = vi.fn((id: number) => frames.delete(id));
    vi.stubGlobal('cancelAnimationFrame', cancelFrame);
    vi.spyOn(HTMLElement.prototype, 'showPopover').mockImplementation(function (
      this: HTMLElement,
    ) {
      this.setAttribute('popover-open', '');
      this.style.display = 'block';
      const event = new Event('toggle');
      Object.defineProperty(event, 'newState', {value: 'open'});
      this.dispatchEvent(event);
    });
    vi.spyOn(HTMLElement.prototype, 'hidePopover').mockImplementation(function (
      this: HTMLElement,
    ) {
      this.removeAttribute('popover-open');
      this.style.display = 'none';
      const event = new Event('toggle');
      Object.defineProperty(event, 'newState', {value: 'closed'});
      this.dispatchEvent(event);
    });
    const matches = HTMLElement.prototype.matches;
    vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (
      this: HTMLElement,
      selector: string,
    ): boolean {
      return selector === ':popover-open'
        ? this.hasAttribute('popover-open')
        : matches.call(this, selector);
    });
  });

  afterEach(() => {
    cleanup();
    frames.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function deliverFrame() {
    const pending = [...frames.keys()];
    act(() => {
      for (const id of pending) {
        const callback = frames.get(id);
        if (callback == null) {
          continue;
        }
        frames.delete(id);
        callback(16);
      }
    });
  }

  function renderMenu(options: {isMenuOpen?: boolean; strict?: boolean} = {}) {
    const onOpenChange = vi.fn();
    const menu = (
      <DropdownMenu
        button={{label: 'Actions'}}
        items={[{label: 'First action'}, {label: 'Last action'}]}
        isMenuOpen={options.isMenuOpen}
        onOpenChange={onOpenChange}
      />
    );
    const result = render(
      options.strict ? <StrictMode>{menu}</StrictMode> : menu,
    );
    // Settle unrelated mount work before opening; the open's frame stays pending.
    for (let i = 0; i < 8 && frames.size; i++) {
      deliverFrame();
    }
    expect(frames.size).toBe(0);
    const trigger = screen.getByRole('button', {name: 'Actions'});
    return {...result, trigger, onOpenChange};
  }

  function open(trigger: HTMLElement, input: 'first' | 'last' | 'pointer') {
    act(() => trigger.focus());
    if (input === 'pointer') {
      fireEvent.click(trigger, {detail: 1});
    } else {
      fireEvent.keyDown(trigger, {
        key: input === 'first' ? 'ArrowDown' : 'ArrowUp',
      });
    }
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(frames.size).toBeGreaterThan(0);
    return [...frames];
  }

  for (const input of ['first', 'last', 'pointer'] as const) {
    it(`cancels ${input} initial focus when Escape closes before the frame`, () => {
      const {trigger, onOpenChange} = renderMenu();
      const pending = open(trigger, input);
      fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
      expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
      deliverFrame();
      expect(trigger).toHaveFocus();
      // A frame already captured for delivery must also reject the closed cycle.
      act(() => pending.forEach(([, callback]) => callback(16)));
      expect(trigger).toHaveFocus();
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      for (const [id] of pending) {
        expect(cancelFrame).toHaveBeenCalledWith(id);
      }
    });
  }

  it('resets last-row focus intent after an early close before assistive-technology reopening', () => {
    const {trigger} = renderMenu();
    const obsolete = open(trigger, 'last');
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger, {detail: 0});
    expect(screen.getByRole('menu')).toBeInTheDocument();
    act(() => obsolete.forEach(([, callback]) => callback(16)));
    expect(trigger).toHaveFocus();
    deliverFrame();
    expect(screen.getByRole('menuitem', {name: 'First action'})).toHaveFocus();
  });

  it('resets pointer focus intent after an early close before programmatic reopening', () => {
    function ControlledMenu({reopen = false}: {reopen?: boolean}) {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <DropdownMenu
          button={{label: 'Actions'}}
          items={[{label: 'First action'}, {label: 'Last action'}]}
          isMenuOpen={reopen || isOpen}
          onOpenChange={setIsOpen}
        />
      );
    }
    const {rerender} = render(<ControlledMenu />);
    const trigger = screen.getByRole('button', {name: 'Actions'});
    const obsolete = open(trigger, 'pointer');
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    expect(trigger).toHaveFocus();
    rerender(<ControlledMenu reopen />);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    act(() => obsolete.forEach(([, callback]) => callback(16)));
    expect(trigger).toHaveFocus();
    deliverFrame();
    expect(screen.getByRole('menuitem', {name: 'First action'})).toHaveFocus();
  });

  it('rejects an old callback after close and reopen without consuming the new last-row focus', () => {
    const {trigger, onOpenChange} = renderMenu();
    const obsolete = open(trigger, 'first');
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    expect(trigger).toHaveFocus();
    open(trigger, 'last');
    act(() => obsolete.forEach(([, callback]) => callback(16)));
    expect(trigger).toHaveFocus();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(onOpenChange.mock.calls).toEqual([[true], [false], [true]]);
    deliverFrame();
    expect(screen.getByRole('menuitem', {name: 'Last action'})).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    expect(trigger).toHaveFocus();
  });

  it('cancels focus when the controller closes before the frame', () => {
    function ControlledMenu({isClosed = false}: {isClosed?: boolean}) {
      const [isOpen, setIsOpen] = useState(false);
      return (
        <DropdownMenu
          button={{label: 'Actions'}}
          items={[{label: 'First action'}, {label: 'Last action'}]}
          isMenuOpen={isClosed ? false : isOpen}
          onOpenChange={setIsOpen}
        />
      );
    }
    const {rerender} = render(<ControlledMenu />);
    const trigger = screen.getByRole('button', {name: 'Actions'});
    const pending = open(trigger, 'first');
    rerender(<ControlledMenu isClosed />);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    for (const [id] of pending) {
      expect(cancelFrame).toHaveBeenCalledWith(id);
    }
    act(() => pending.forEach(([, callback]) => callback(16)));
    expect(trigger).toHaveFocus();
  });

  it('cancels focus on unmount and leaves the next control focused', () => {
    const {unmount, trigger} = renderMenu();
    const pending = open(trigger, 'first');
    unmount();
    render(<button type="button">Next control</button>);
    const next = screen.getByRole('button', {name: 'Next control'});
    act(() => next.focus());
    for (const [id] of pending) {
      expect(cancelFrame).toHaveBeenCalledWith(id);
    }
    act(() => pending.forEach(([, callback]) => callback(16)));
    expect(next).toHaveFocus();
    expect(frames.size).toBe(0);
  });

  it('does not steal focus when mounted already open in StrictMode', () => {
    const {trigger} = renderMenu({strict: true, isMenuOpen: true});
    act(() => trigger.focus());
    deliverFrame();
    expect(trigger).toHaveFocus();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('uses updated menu items when pending initial focus runs', () => {
    const {trigger, rerender} = renderMenu();
    open(trigger, 'last');
    rerender(
      <DropdownMenu
        button={{label: 'Actions'}}
        items={[{label: 'First action'}, {label: 'New last action'}]}
      />,
    );
    deliverFrame();
    expect(
      screen.getByRole('menuitem', {name: 'New last action'}),
    ).toHaveFocus();
  });

  it('focuses the current menu when adding regions replaces its node before the frame', () => {
    const {trigger, rerender} = renderMenu();
    open(trigger, 'last');
    rerender(
      <DropdownMenu
        button={{label: 'Actions'}}
        items={[{label: 'First action'}, {label: 'Last action'}]}
        header={<input aria-label="Find actions" />}
      />,
    );
    deliverFrame();
    expect(screen.getByRole('menuitem', {name: 'Last action'})).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    expect(trigger).toHaveFocus();
  });

  it('preserves initial focus after mounting in StrictMode', () => {
    const {trigger} = renderMenu({strict: true});
    open(trigger, 'first');
    deliverFrame();
    expect(screen.getByRole('menuitem', {name: 'First action'})).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('menu'), {key: 'Escape'});
    expect(trigger).toHaveFocus();
  });
});

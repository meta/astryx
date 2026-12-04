// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuAdoptedPress.test.tsx
 * @input DropdownMenu, controlled, shown while a mouse press is already down
 * @output Checks that a menu that shows under a mouse press it did not see
 *   begin takes that press: its release over a row acts on the row, and a
 *   short release outside leaves the menu open
 * @position Unit test beside DropdownMenu.test.tsx, whose press-model cases
 *   cover a press that begins on the menu's own trigger
 */

import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuItem} from './DropdownMenuItem';

const mouse = {pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1};
const mouseUp = {pointerType: 'mouse', pointerId: 1, button: 0, buttons: 0};
const finger = {
  pointerType: 'touch',
  pointerId: 7,
  isPrimary: true,
  button: 0,
  buttons: 1,
};
const fingerUp = {...finger, buttons: 0};

/**
 * The document's capture listeners whose function has one of `names`, as
 * `type:name`, net of their removals.
 */
function trackCaptureListeners(names: ReadonlyArray<string>) {
  const live: string[] = [];
  const add = document.addEventListener.bind(document);
  const remove = document.removeEventListener.bind(document);
  const keyOf = (
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ) => {
    const isCapture =
      typeof options === 'boolean' ? options : options?.capture === true;
    return isCapture &&
      typeof listener === 'function' &&
      names.includes(listener.name)
      ? `${type}:${listener.name}`
      : null;
  };
  vi.spyOn(document, 'addEventListener').mockImplementation(
    (type, listener, options) => {
      const key = keyOf(type, listener, options);
      if (key != null) {
        live.push(key);
      }
      add(type, listener, options);
    },
  );
  vi.spyOn(document, 'removeEventListener').mockImplementation(
    (type, listener, options) => {
      const key = keyOf(type, listener, options);
      const index = key == null ? -1 : live.indexOf(key);
      if (index !== -1) {
        live.splice(index, 1);
      }
      remove(type, listener, options);
    },
  );
  return () => [...live].sort();
}

beforeEach(() => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    this.setAttribute('popover-open', '');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    this.removeAttribute('popover-open');
    const event = new Event('toggle', {bubbles: false});
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });
  const originalMatches = HTMLElement.prototype.matches;
  vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (
    this: HTMLElement,
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return this.hasAttribute('popover-open');
    }
    return originalMatches.call(this, selector);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const item = (name: string) =>
  screen.getByRole('menuitem', {name, hidden: true});

const ignoreOpenChange = () => {};

interface MenuProps {
  isOpen: boolean;
  onPick: (label: string) => void;
  onOpenChange?: (isOpen: boolean) => void;
}

function Menu({isOpen, onPick, onOpenChange = ignoreOpenChange}: MenuProps) {
  return (
    <DropdownMenu
      button={{label: 'Views'}}
      isMenuOpen={isOpen}
      onOpenChange={onOpenChange}>
      <DropdownMenuItem label="Inbox" onClick={() => onPick('Inbox')} />
      <DropdownMenuItem label="Archive" onClick={() => onPick('Archive')} />
    </DropdownMenu>
  );
}

/** A trigger drawn before the menu's module loads, then the menu itself. */
function Deferred({
  isLoaded,
  onPick,
}: {
  isLoaded: boolean;
  onPick: MenuProps['onPick'];
}) {
  return isLoaded ? (
    <Menu isOpen onPick={onPick} />
  ) : (
    <button type="button" data-testid="stand-in">
      Views
    </button>
  );
}

describe('DropdownMenu shown under a mouse press already down', () => {
  it('a controlled menu opened during a press on its trigger takes that press: its release over a row acts on the row', () => {
    const onPick = vi.fn();
    const {rerender} = render(<Menu isOpen={false} onPick={onPick} />);
    fireEvent.pointerDown(screen.getByRole('button', {name: /Views/}), mouse);
    // The parent opens the menu before the press ends.
    rerender(<Menu isOpen onPick={onPick} />);
    fireEvent.pointerMove(item('Archive'), mouse);
    fireEvent.pointerUp(item('Archive'), mouseUp);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Archive');
  });

  it('a menu that mounts open during a press that began before it takes that press: its release over a row acts on the row', () => {
    const onPick = vi.fn();
    const {rerender} = render(<Deferred isLoaded={false} onPick={onPick} />);
    fireEvent.pointerDown(screen.getByTestId('stand-in'), mouse);
    // The menu's module lands while the press is still down.
    rerender(<Deferred isLoaded onPick={onPick} />);
    fireEvent.pointerMove(item('Archive'), mouse);
    fireEvent.pointerUp(item('Archive'), mouseUp);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Archive');
  });

  it('a short release of that press outside the menu leaves the menu open, and nothing acts', () => {
    const onPick = vi.fn();
    const onOpenChange = vi.fn();
    const {rerender} = render(
      <Menu isOpen={false} onPick={onPick} onOpenChange={onOpenChange} />,
    );
    fireEvent.pointerDown(screen.getByRole('button', {name: /Views/}), mouse);
    onOpenChange.mockClear();
    rerender(<Menu isOpen onPick={onPick} onOpenChange={onOpenChange} />);
    fireEvent.pointerUp(document.body, mouseUp);
    expect(onPick).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it('waits for a press it never saw only while the menu shows: the wait’s listeners go at hide and at unmount', async () => {
    const live = trackCaptureListeners(['stopWaiting', 'takeFirstInput']);
    const onPick = vi.fn();
    const waiting = [
      'pointerdown:stopWaiting',
      'pointermove:takeFirstInput',
      'pointerup:takeFirstInput',
    ];
    // A show can wait for another popover operation and replay a task
    // later, so each step waits for the listeners to settle.
    const {rerender, unmount} = render(<Menu isOpen onPick={onPick} />);
    await waitFor(() => expect(live()).toEqual(waiting));
    rerender(<Menu isOpen={false} onPick={onPick} />);
    await waitFor(() => expect(live()).toEqual([]));
    rerender(<Menu isOpen onPick={onPick} />);
    await waitFor(() => expect(live()).toEqual(waiting));
    unmount();
    expect(live()).toEqual([]);
  });

  it('takes no finger: a finger held when the menu mounts open picks nothing at its lift over a row', () => {
    const onPick = vi.fn();
    const {rerender} = render(<Deferred isLoaded={false} onPick={onPick} />);
    fireEvent.pointerDown(screen.getByTestId('stand-in'), finger);
    rerender(<Deferred isLoaded onPick={onPick} />);
    fireEvent.pointerMove(item('Archive'), finger);
    fireEvent.pointerUp(item('Archive'), fingerUp);
    expect(onPick).not.toHaveBeenCalled();
  });
});

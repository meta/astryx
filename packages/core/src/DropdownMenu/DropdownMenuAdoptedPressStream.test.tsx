// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DropdownMenuAdoptedPressStream.test.tsx
 * @input DropdownMenu, controlled, mounted open while a mouse press is down,
 *   in a file whose first case presses before any Core code reads input
 * @output Checks that a menu takes a press the gesture counter never saw at
 *   its first move with the button down, and that a hover move takes nothing
 * @position Unit test beside DropdownMenuAdoptedPress.test.tsx, whose cases
 *   run after the counter has started
 */

import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuItem} from './DropdownMenuItem';

const held = {pointerType: 'mouse', pointerId: 1, button: 0, buttons: 1};
const hover = {pointerType: 'mouse', pointerId: 1, button: -1, buttons: 0};
const released = {pointerType: 'mouse', pointerId: 1, button: 0, buttons: 0};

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

/** A trigger drawn before the menu's module loads, then the menu itself. */
function Deferred({
  isLoaded,
  onPick,
}: {
  isLoaded: boolean;
  onPick: (label: string) => void;
}) {
  return isLoaded ? (
    <DropdownMenu button={{label: 'Views'}} isMenuOpen onOpenChange={() => {}}>
      <DropdownMenuItem label="Inbox" onClick={() => onPick('Inbox')} />
      <DropdownMenuItem label="Archive" onClick={() => onPick('Archive')} />
    </DropdownMenu>
  ) : (
    <button type="button" data-testid="stand-in">
      Views
    </button>
  );
}

describe('DropdownMenu shown under a mouse press no Core code saw begin', () => {
  // The first case: no Core code has read input before its press.
  it('takes the press at its first move with the button down: its release over a row acts on the row', () => {
    const onPick = vi.fn();
    const {rerender} = render(<Deferred isLoaded={false} onPick={onPick} />);
    fireEvent.pointerDown(screen.getByTestId('stand-in'), held);
    rerender(<Deferred isLoaded onPick={onPick} />);
    fireEvent.pointerMove(item('Archive'), held);
    fireEvent.pointerUp(item('Archive'), released);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Archive');
  });

  it('takes nothing from a hover with the button up: a later click on a row acts once', () => {
    const onPick = vi.fn();
    render(<Deferred isLoaded onPick={onPick} />);
    fireEvent.pointerMove(item('Inbox'), hover);
    fireEvent.pointerDown(item('Inbox'), held);
    fireEvent.pointerUp(item('Inbox'), released);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('Inbox');
  });
});

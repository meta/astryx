// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useHotkeys.layers.test.tsx
 * @input Uses vitest, @testing-library/react, useHotkeys, Dialog, DropdownMenu, Popover
 * @output Tests for page shortcuts while layers are open
 * @position Testing; validates useHotkeys.ts against family:overlay-dismissal FR12
 */

import {fireEvent, render, screen} from '@testing-library/react';
import {useState, type ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {BottomSheet} from '../BottomSheet';
import {Dialog} from '../Dialog';
import {DropdownMenu} from '../DropdownMenu';
import {Popover} from '../Popover';
import {useHotkeys} from './useHotkeys';

// jsdom presents no <dialog>; the stubs stand in for the browser's `:modal`.
const modalDialogs = new WeakSet<Element>();
const matches = Element.prototype.matches;
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
    modalDialogs.add(this);
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    modalDialogs.delete(this);
  });
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
    this: Element,
    selector: string,
  ) {
    return selector === ':modal'
      ? modalDialogs.has(this)
      : matches.call(this, selector);
  });
});
afterEach(() => vi.restoreAllMocks());

function Keys(props: {
  keys: string;
  onPress: () => void;
  children?: ReactNode;
}): ReactNode {
  useHotkeys([{keys: props.keys, onPress: props.onPress}]);
  return props.children;
}

function press(key: string, init: KeyboardEventInit = {}): void {
  fireEvent.keyDown(document.activeElement ?? document.body, {key, ...init});
}
const pressModK = () => press('k', {ctrlKey: true});
const menu = (
  <DropdownMenu
    button={{label: 'Actions'}}
    isMenuOpen
    onOpenChange={() => {}}
    items={[{label: 'Rename'}]}
  />
);

describe('useHotkeys with open layers (family:overlay-dismissal FR12)', () => {
  it('holds a page shortcut while a modal Dialog is open', () => {
    const onPress = vi.fn();
    const dialog = (
      <Dialog aria-label="Edit" isOpen onOpenChange={() => {}}>
        <button type="button">Save</button>
      </Dialog>
    );
    const {rerender} = render(
      <Keys keys="mod+k" onPress={onPress}>
        {dialog}
      </Keys>,
    );
    pressModK();
    expect(onPress).not.toHaveBeenCalled();
    rerender(<Keys keys="mod+k" onPress={onPress} />);
    pressModK();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('runs a page shortcut while a menu is open', () => {
    const onPress = vi.fn();
    render(
      <Keys keys="mod+k" onPress={onPress}>
        {menu}
      </Keys>,
    );
    pressModK();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('lets a page "?" close the plain Popover it toggles', () => {
    function Help() {
      const [isOpen, setIsOpen] = useState(true);
      useHotkeys([{keys: '?', onPress: () => setIsOpen(open => !open)}]);
      return (
        <Popover
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Help"
          content="Keys">
          <button type="button">Help</button>
        </Popover>
      );
    }
    render(<Help />);
    const trigger = screen.getByRole('button', {name: 'Help'});
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    press('?');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('runs only the topmost modal layer’s shortcuts, with a menu over it', () => {
    const [page, outer, inner] = [vi.fn(), vi.fn(), vi.fn()];
    const app = (isInnerOpen: boolean) => (
      <Keys keys="mod+k" onPress={page}>
        <Dialog aria-label="Edit" isOpen onOpenChange={() => {}}>
          <Keys keys="mod+k" onPress={outer}>
            {menu}
            <Dialog
              aria-label="Inner"
              isOpen={isInnerOpen}
              onOpenChange={() => {}}>
              <Keys keys="mod+k" onPress={inner} />
            </Dialog>
          </Keys>
        </Dialog>
      </Keys>
    );
    const {rerender} = render(app(false));
    pressModK();
    expect([page, outer, inner].map(fn => fn.mock.calls.length)).toEqual([
      0, 1, 0,
    ]);
    rerender(app(true));
    pressModK();
    expect([page, outer, inner].map(fn => fn.mock.calls.length)).toEqual([
      0, 1, 1,
    ]);
  });

  it('runs a shortcut inside a scrimless sheet that sits in a Dialog', () => {
    const onPress = vi.fn();
    render(
      <Dialog aria-label="Edit" isOpen onOpenChange={() => {}}>
        <BottomSheet
          label="Notes"
          isOpen
          onOpenChange={() => {}}
          hasScrim={false}>
          <Keys keys="mod+k" onPress={onPress}>
            <button type="button">Note</button>
          </Keys>
        </BottomSheet>
      </Dialog>,
    );
    pressModK();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('holds a page shortcut under bottom-sheet menus and popovers, whose own shortcuts run', async () => {
    // Load the menu's sheet and rows before the dialog query so its budget
    // measures the render, not Vitest's cold module loading.
    await Promise.all([
      import('../DropdownMenu/MenuBottomSheet'),
      import('../DropdownMenu/MenuBottomSheetActionList'),
    ]);
    const [page, inSheet] = [vi.fn(), vi.fn()];
    render(
      <Keys keys="mod+k" onPress={page}>
        <DropdownMenu
          button={{label: 'Actions'}}
          presentation="bottom-sheet"
          items={[{label: 'Rename'}]}
        />
        <Popover
          presentation="bottom-sheet"
          label="Notes"
          content={<Keys keys="mod+k" onPress={inSheet} />}>
          <button type="button">Notes</button>
        </Popover>
      </Keys>,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Actions'}));
    await screen.findByRole('dialog');
    pressModK();
    expect([page, inSheet].map(fn => fn.mock.calls.length)).toEqual([0, 0]);
    fireEvent.keyDown(document.activeElement ?? document.body, {key: 'Escape'});
    fireEvent.click(screen.getByRole('button', {name: 'Notes'}));
    await screen.findByRole('dialog', {name: 'Notes'});
    pressModK();
    expect([page, inSheet].map(fn => fn.mock.calls.length)).toEqual([0, 1]);
  });

  it('gives Escape to the Dialog, not to a page escape shortcut', () => {
    const [onPress, onOpenChange] = [vi.fn(), vi.fn()];
    const dialog = (
      <Dialog aria-label="Edit" isOpen onOpenChange={onOpenChange}>
        <button type="button">Save</button>
      </Dialog>
    );
    render(
      <Keys keys="escape" onPress={onPress}>
        {dialog}
      </Keys>,
    );
    press('Escape');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onPress).not.toHaveBeenCalled();
  });
});

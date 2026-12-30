// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ringBeforeInput.test.tsx
 * @input Layers that open, close and return focus before any key or press
 * @output Verifies that focus Astryx moves before the first input shows no
 *   ring, and that the ring comes back with the first key or the next focus
 * @position Unit coverage for hideRingBeforeInput and its callers. jsdom draws
 *   no ring, so these read the token; Dialog.a11y.browser.spec.ts reads pixels.
 */

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {ChatComposer} from '../Chat';
import {CommandPaletteInput} from '../CommandPalette';
import {Dialog} from '../Dialog';
import {Drawer} from '../Drawer';
import {DropdownMenu} from '../DropdownMenu';
import {Lightbox} from '../Lightbox';
import {MobileNav} from '../MobileNav';
import {PanelSearchInput} from '../Field/PanelSearchInput';
import {Popover} from '../Popover';
import {Slider} from '../Slider';
import {focusForLastInput} from './focusReturn';
import {
  __resetInteractionModalityForTest,
  __startInteractionModalityTrackingForTest,
} from './interactionModality';

const token = (element: HTMLElement = document.documentElement) =>
  element.style.getPropertyValue('--focus-outline-style');

function addButton(parent: HTMLElement = document.body): HTMLButtonElement {
  const button = document.createElement('button');
  parent.append(button);
  return button;
}

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
    // As a browser does, focus the first control.
    this.querySelector<HTMLElement>('button')?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  HTMLElement.prototype.showPopover = function () {
    this.dispatchEvent(
      Object.assign(new Event('toggle'), {
        newState: 'open',
        oldState: 'closed',
      }),
    );
  };
  HTMLElement.prototype.hidePopover = () => {};
  __startInteractionModalityTrackingForTest();
  __resetInteractionModalityForTest();
});

afterEach(() => {
  fireEvent.keyDown(document.body, {key: 'Shift'});
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('focus that Astryx moves before any input', () => {
  const noop = () => {};
  const button = <button type="button">Inside</button>;
  it.each<[string, () => ReactNode]>([
    [
      'Dialog',
      () => (
        <Dialog isOpen onOpenChange={noop} aria-label="Layer">
          {button}
        </Dialog>
      ),
    ],
    [
      'Popover',
      () => (
        <Popover isOpen onOpenChange={noop} label="Layer" content={button}>
          <button type="button">Trigger</button>
        </Popover>
      ),
    ],
    [
      'Lightbox',
      () => (
        <Lightbox isOpen onOpenChange={noop} media={{src: 'a.png', alt: 'A'}} />
      ),
    ],
    [
      'Drawer',
      () => (
        <Drawer isOpen onOpenChange={noop} label="Layer">
          {button}
        </Drawer>
      ),
    ],
  ])(
    'shows no ring in an open %s until the first key',
    async (_name, layer) => {
      render(<>{layer()}</>);
      await waitFor(() =>
        expect(document.activeElement).not.toBe(document.body),
      );
      await waitFor(() => expect(token()).toBe('none'));

      fireEvent.keyDown(document.body, {key: 'c', ctrlKey: true});
      expect(token()).toBe('none');
      fireEvent.keyDown(document.body, {key: 'ArrowDown'});
      expect(token()).toBe('');
    },
  );

  it.each<[string, (isOpen: boolean) => ReactNode]>([
    [
      'Dialog',
      isOpen => (
        <Dialog isOpen={isOpen} onOpenChange={noop} aria-label="Layer">
          {button}
        </Dialog>
      ),
    ],
    [
      'MobileNav',
      isOpen => (
        <MobileNav isOpen={isOpen} onOpenChange={noop}>
          {button}
        </MobileNav>
      ),
    ],
  ])(
    'shows no ring on the control a closing %s returns to',
    async (_n, layer) => {
      const opener = addButton();
      opener.focus();
      const {rerender} = render(<>{layer(true)}</>);
      expect(opener).not.toHaveFocus();
      rerender(<>{layer(false)}</>);
      await waitFor(() => expect(opener).toHaveFocus());
      expect(token()).toBe('none');
    },
  );

  it.each([
    ['its first row', false],
    ['the menu, with no enabled row', true],
  ])('shows no ring on %s of a menu that opens', async (_name, isDisabled) => {
    render(
      <DropdownMenu
        button={{label: 'Actions'}}
        items={[{label: 'Edit', isDisabled}]}
      />,
    );
    screen.getByRole('button').click();
    const target = await screen.findByRole(isDisabled ? 'menu' : 'menuitem', {
      hidden: true,
    });
    await waitFor(() => expect(target).toHaveFocus());
    expect(token()).toBe('none');
  });

  it('leaves the ring on focus an app placed outside a non-modal Drawer', async () => {
    const outside = addButton();
    const drawer = (isOpen: boolean) => (
      <Drawer
        isOpen={isOpen}
        hasScrim={false}
        onOpenChange={noop}
        label="Layer">
        {button}
      </Drawer>
    );
    const {rerender} = render(drawer(true));
    act(() => outside.focus());
    const hide = vi.spyOn(HTMLElement.prototype, 'hidePopover');
    // jsdom does not match :popover-open, so the host reads as open by attribute.
    document.querySelector('dialog')?.setAttribute('open', '');
    rerender(drawer(false));
    await waitFor(() => expect(hide).toHaveBeenCalled());
    expect(outside).toHaveFocus();
    expect(token()).toBe('');
  });

  it('shows the ring when focus moves on, not when the same control regains it', () => {
    const [first, second] = [addButton(), addButton()];
    focusForLastInput(first);
    fireEvent.focusIn(first);
    expect(token()).toBe('none');
    act(() => second.focus());
    expect(token()).toBe('');
  });

  it('hides the ring in the nearest theme scope', () => {
    const scope = document.createElement('div');
    scope.setAttribute('data-astryx-theme', 'nested');
    document.body.append(scope);
    focusForLastInput(addButton(scope));
    expect(token(scope)).toBe('none');
    fireEvent.keyDown(document.body, {key: 'Tab'});
    expect(token(scope)).toBe('');
  });

  it('leaves the ring to the browser after a key, after a press and on a text field', () => {
    const field = document.createElement('input');
    document.body.append(field);
    focusForLastInput(field);
    expect(token()).toBe('');
    fireEvent.keyDown(document.body, {key: 'Tab'});
    focusForLastInput(addButton());
    expect(token()).toBe('');
    fireEvent.pointerDown(document.body);
    focusForLastInput(addButton());
    expect(token()).toBe('');
  });

  it.each<[string, ReactNode, string]>([
    ['ChatComposer', <ChatComposer key="chat" onSubmit={noop} />, 'textbox'],
    [
      'CommandPaletteInput',
      <CommandPaletteInput key="palette" label="Search" hasAutoFocus={false} />,
      'searchbox',
    ],
    [
      'PanelSearchInput',
      <PanelSearchInput
        key="panel"
        label="Search"
        clearLabel="Clear"
        value=""
        onValueChange={noop}
      />,
      'textbox',
    ],
    ['Slider', <Slider key="slider" label="Size" value={5} />, 'slider'],
  ])(
    'draws the own ring of a focused %s, as after a key',
    async (_name, field, role) => {
      const {container} = render(<>{field}</>);
      const control = await screen.findByRole(role);
      const elements = Array.from(container.querySelectorAll('*'));
      const classesAfter = (input: () => void) => {
        input();
        act(() => control.focus());
        const classes = elements.map(element => element.getAttribute('class'));
        act(() => control.blur());
        return classes;
      };
      const before = classesAfter(noop);
      const press = classesAfter(() => fireEvent.pointerDown(document.body));
      const key = classesAfter(() =>
        fireEvent.keyDown(document.body, {key: 'Tab'}),
      );
      expect(before).toEqual(key);
      expect(before).not.toEqual(press);
    },
  );
});

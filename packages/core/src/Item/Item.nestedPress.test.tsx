// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Item.nestedPress.test.tsx
 * @input vitest (jsdom), React Testing Library, Item in delegation mode, the
 *   press controller
 * @output Checks a delegated row's pressed state for a finger: a press on the
 *   control the row delegates to paints the row, since it is the row's
 *   action, also when that control is itself a pressable surface (a Link),
 *   which then paints no press of its own; a press on another control inside
 *   the row paints none
 * @position Testing; validates useClickableContainer's pointerdown callback
 *   through Item
 */

import {act, fireEvent, render, screen} from '@testing-library/react';
import {useRef} from 'react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {PRESS_ONSET_MS} from '../utils/pressGesture';
import {PRESSED_ATTRIBUTE} from '../utils/pressFeedback';
import {Button} from '../Button/Button';
import {CheckboxInput} from '../CheckboxInput/CheckboxInput';
import {CheckboxList} from '../CheckboxList/CheckboxList';
import {CheckboxListItem} from '../CheckboxList/CheckboxListItem';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {RadioList} from '../RadioList/RadioList';
import {RadioListItem} from '../RadioList/RadioListItem';
import {holdPressScaleAtRest} from '../utils/pressScaleHold';
import {Link} from '../Link/Link';
import {Switch} from '../Switch/Switch';
import {Item} from './Item';

function DelegatingRow() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Row"
      interactiveRef={ref}
      startContent={<input ref={ref} type="checkbox" aria-label="Pick row" />}
      endContent={
        <button type="button" aria-label="More">
          ⋯
        </button>
      }
    />
  );
}

function LinkDelegatingRow({isDisabled = false}: {isDisabled?: boolean}) {
  const ref = useRef<HTMLAnchorElement>(null);
  return (
    <Item
      label={
        <Link ref={ref} href="#change-1">
          Change 1
        </Link>
      }
      interactiveRef={ref}
      isDisabled={isDisabled}
    />
  );
}

function ButtonDelegatingRow() {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <Item
      label={<Button ref={ref} label="Open" onClick={() => {}} />}
      interactiveRef={ref}
    />
  );
}

function DisabledButtonDelegatingRow() {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <Item
      label={<Button ref={ref} label="Open" isDisabled onClick={() => {}} />}
      interactiveRef={ref}
    />
  );
}

function rowOf(element: Element): Element {
  const row = element.closest('[data-pressable-container]');
  if (row == null) {
    throw new Error('no delegated row around the element');
  }
  return row;
}

function fingerOn(element: Element) {
  fireEvent.pointerDown(element, {pointerType: 'touch', pointerId: 1});
  act(() => {
    vi.advanceTimersByTime(PRESS_ONSET_MS * 2);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("paints the row for a finger on the control it delegates to: that press is the row's action", () => {
  render(<DelegatingRow />);
  const checkbox = screen.getByRole('checkbox', {name: 'Pick row'});
  fingerOn(checkbox);
  expect(rowOf(checkbox).getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  fireEvent.pointerUp(checkbox, {pointerType: 'touch', pointerId: 1});
});

it('paints no press on the row for a finger on another control inside it', () => {
  render(<DelegatingRow />);
  const more = screen.getByRole('button', {name: 'More'});
  fingerOn(more);
  expect(rowOf(more).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(more, {pointerType: 'touch', pointerId: 1});
});

it('keeps the row marked as a pressable container while a finger on another control inside it paints no press', () => {
  render(<DelegatingRow />);
  const more = screen.getByRole('button', {name: 'More'});
  const row = rowOf(more);
  expect(row.getAttribute('data-pressable-container')).toBe('true');
  fingerOn(more);
  expect(row.hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  expect(row.getAttribute('data-pressable-container')).toBe('true');
  fireEvent.pointerUp(more, {pointerType: 'touch', pointerId: 1});
});

it("paints the row, not the link, for a finger on a delegated Link: the press is the row's action", () => {
  render(<LinkDelegatingRow />);
  const link = screen.getByRole('link', {name: 'Change 1'});
  fingerOn(link);
  expect(rowOf(link).getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  expect(link.hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(link, {pointerType: 'touch', pointerId: 1});
});

it("turns off a delegated Link's own paint for a mouse press, so the press paints the row once", () => {
  render(<LinkDelegatingRow />);
  const link = screen.getByRole('link', {name: 'Change 1'});
  expect(link.style.getPropertyValue('--_nested-press-paint')).toBe('');
  fireEvent.pointerDown(link, {pointerType: 'mouse', pointerId: 1});
  expect(link.style.getPropertyValue('--_nested-press-paint')).toBe(
    'var(--_nested-press-rest)',
  );
  fireEvent.pointerUp(link, {pointerType: 'mouse', pointerId: 1});
  expect(link.style.getPropertyValue('--_nested-press-paint')).toBe('');
});

it("turns off a delegated Link's own paint for a finger press too, for a touch screen whose primary pointer is fine", () => {
  render(<LinkDelegatingRow />);
  const link = screen.getByRole('link', {name: 'Change 1'});
  fireEvent.pointerDown(link, {pointerType: 'touch', pointerId: 1});
  expect(link.style.getPropertyValue('--_nested-press-paint')).toBe(
    'var(--_nested-press-rest)',
  );
  fireEvent.pointerUp(link, {pointerType: 'touch', pointerId: 1});
  expect(link.style.getPropertyValue('--_nested-press-paint')).toBe('');
});

it('leaves a delegated Button its own paint for a Space press where the primary pointer is fine', () => {
  expect(window.matchMedia('(pointer: coarse)').matches).toBe(false);
  render(<ButtonDelegatingRow />);
  const button = screen.getByRole('button', {name: 'Open'});
  button.focus();
  fireEvent.keyDown(button, {key: ' '});
  // The overlay draws `:active` through this property; left unset, a Space
  // press paints the button.
  expect(button.style.getPropertyValue('--_nested-press-paint')).toBe('');
  expect(rowOf(button).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.keyUp(button, {key: ' '});
});

it('leaves a Link its own press when its row is disabled', () => {
  render(<LinkDelegatingRow isDisabled />);
  const link = screen.getByRole('link', {name: 'Change 1'});
  expect(link.style.getPropertyValue('--_nested-press-paint')).toBe('');
  fingerOn(link);
  expect(link.getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  fireEvent.pointerUp(link, {pointerType: 'touch', pointerId: 1});
});

it('paints nothing for a finger on a disabled delegated Button in an enabled row', () => {
  render(<DisabledButtonDelegatingRow />);
  const button = screen.getByRole('button', {name: 'Open'});
  fingerOn(button);
  expect(rowOf(button).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  expect(button.hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(button, {pointerType: 'touch', pointerId: 1});
});

function LabelledDelegatingRow() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Row"
      interactiveRef={ref}
      startContent={
        <label>
          <input ref={ref} type="checkbox" /> Pick row
        </label>
      }
      endContent={
        <label>
          <input type="checkbox" /> Mute
        </label>
      }
    />
  );
}

it("paints the row for a finger on the label of the control it delegates to: that press is the row's action", () => {
  render(<LabelledDelegatingRow />);
  const label = screen.getByText('Pick row');
  fingerOn(label);
  expect(rowOf(label).getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  fireEvent.pointerUp(label, {pointerType: 'touch', pointerId: 1});
});

it('paints no press on the row for a finger on the label of another control inside it', () => {
  render(<LabelledDelegatingRow />);
  const label = screen.getByText('Mute');
  fingerOn(label);
  expect(rowOf(label).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(label, {pointerType: 'touch', pointerId: 1});
});

function RowWithLinkInOwnLabel() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Row"
      interactiveRef={ref}
      startContent={
        <label>
          <input ref={ref} type="checkbox" /> Accept the{' '}
          <a href="#terms">terms</a>
        </label>
      }
    />
  );
}

it('paints no press on the row for a finger on a link inside the label of the control it delegates to', () => {
  render(<RowWithLinkInOwnLabel />);
  const link = screen.getByRole('link', {name: 'terms'});
  fingerOn(link);
  expect(rowOf(link).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(link, {pointerType: 'touch', pointerId: 1});
});

function CheckboxInputDelegatingRow({
  isDisabled = false,
}: {
  isDisabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Row"
      interactiveRef={ref}
      startContent={
        <CheckboxInput
          ref={ref}
          label="Pick row"
          value={false}
          onChange={() => {}}
          isDisabled={isDisabled}
        />
      }
    />
  );
}

function SwitchDelegatingRow() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Row"
      interactiveRef={ref}
      endContent={
        <Switch ref={ref} label="Wi-Fi" value={false} onChange={() => {}} />
      }
    />
  );
}

it('paints the row, not the wrapper, for a finger on a delegated CheckboxInput: its wrapper carries the press', () => {
  render(<CheckboxInputDelegatingRow />);
  const checkbox = screen.getByRole('checkbox', {name: 'Pick row'});
  fingerOn(checkbox);
  const row = rowOf(checkbox);
  expect(row.getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  expect(row.querySelectorAll(`[${PRESSED_ATTRIBUTE}]`).length).toBe(0);
  fireEvent.pointerUp(checkbox, {pointerType: 'touch', pointerId: 1});
});

it('paints the row for a finger on a delegated Switch', () => {
  render(<SwitchDelegatingRow />);
  const toggle = screen.getByRole('switch', {name: 'Wi-Fi'});
  fingerOn(toggle);
  const row = rowOf(toggle);
  expect(row.getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  expect(row.querySelectorAll(`[${PRESSED_ATTRIBUTE}]`).length).toBe(0);
  fireEvent.pointerUp(toggle, {pointerType: 'touch', pointerId: 1});
});

it("keeps a delegated Button's press scale at 1 for a mouse press, and gives it back at release", () => {
  render(<ButtonDelegatingRow />);
  const button = screen.getByRole('button', {name: 'Open'});
  fireEvent.pointerDown(button, {pointerType: 'mouse', pointerId: 1});
  expect(button.style.getPropertyValue('--_astryx-press-scale')).toBe('1');
  fireEvent.pointerUp(button, {pointerType: 'mouse', pointerId: 1});
  expect(button.style.getPropertyValue('--_astryx-press-scale')).toBe('');
});

it("turns off the row's own paint for a mouse press on a disabled delegated CheckboxInput's label", () => {
  render(<CheckboxInputDelegatingRow isDisabled />);
  const label = screen.getByText('Pick row');
  fireEvent.pointerDown(label, {pointerType: 'mouse', pointerId: 1});
  expect(
    (rowOf(label) as HTMLElement).style.getPropertyValue(
      '--_nested-press-paint',
    ),
  ).toBe('var(--_nested-press-rest)');
  fireEvent.pointerUp(label, {pointerType: 'mouse', pointerId: 1});
});

it("paints nothing for a finger on a disabled delegated CheckboxInput's label", () => {
  render(<CheckboxInputDelegatingRow isDisabled />);
  const label = screen.getByText('Pick row');
  fingerOn(label);
  expect(rowOf(label).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(label, {pointerType: 'touch', pointerId: 1});
});

it("paints a delegated CheckboxInput's box, not the row, for a mouse press: a mouse paints the box through the press controller", () => {
  render(<CheckboxInputDelegatingRow />);
  const checkbox = screen.getByRole('checkbox', {name: 'Pick row'});
  fireEvent.pointerDown(checkbox, {
    pointerType: 'mouse',
    pointerId: 1,
    button: 0,
    isPrimary: true,
  });
  const box = checkbox.closest(`[${PRESSED_ATTRIBUTE}]`);
  expect(box).not.toBeNull();
  expect(box).not.toBe(rowOf(checkbox));
  expect(rowOf(checkbox).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(checkbox, {pointerType: 'mouse', pointerId: 1});
});

it("paints nothing for a finger on the row's own text when its delegated CheckboxInput is disabled: the row invokes nothing", () => {
  render(<CheckboxInputDelegatingRow isDisabled />);
  const text = screen.getByText('Row');
  fingerOn(text);
  expect(rowOf(text).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(text, {pointerType: 'touch', pointerId: 1});
});

it("turns off the row's own paint for a mouse press on its own text when its delegated CheckboxInput is disabled", () => {
  render(<CheckboxInputDelegatingRow isDisabled />);
  const text = screen.getByText('Row');
  fireEvent.pointerDown(text, {pointerType: 'mouse', pointerId: 1});
  expect(
    (rowOf(text) as HTMLElement).style.getPropertyValue(
      '--_nested-press-paint',
    ),
  ).toBe('var(--_nested-press-rest)');
  fireEvent.pointerUp(text, {pointerType: 'mouse', pointerId: 1});
});

function DisabledLinkDelegatingRow() {
  const ref = useRef<HTMLAnchorElement>(null);
  return (
    <Item
      label={
        <Link ref={ref} href="#change-1" isDisabled>
          Change 1
        </Link>
      }
      description="Row text"
      interactiveRef={ref}
    />
  );
}

it('paints nothing for a finger on a row whose delegated Link is disabled: the row invokes nothing', () => {
  render(<DisabledLinkDelegatingRow />);
  const text = screen.getByText('Row text');
  fingerOn(text);
  expect(rowOf(text).hasAttribute(PRESSED_ATTRIBUTE)).toBe(false);
  fireEvent.pointerUp(text, {pointerType: 'touch', pointerId: 1});
});

function rowWithin(element: Element): Element {
  const row = element.closest('[data-astryx-pressable]');
  if (row == null) {
    throw new Error('the control has no press surface');
  }
  return row;
}

it('paints a CheckboxList row inside a ClickableCard for a finger on its checkbox', () => {
  render(
    <ClickableCard label="Alerts card" onClick={() => {}}>
      <CheckboxList label="Alerts" value={[]} onChange={() => {}}>
        <CheckboxListItem label="Email" value="email" />
        <CheckboxListItem label="SMS" value="sms" />
      </CheckboxList>
    </ClickableCard>,
  );
  const checkbox = screen.getByRole('checkbox', {name: 'SMS'});
  fingerOn(checkbox);
  expect(rowWithin(checkbox).getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  fireEvent.pointerUp(checkbox, {pointerType: 'touch', pointerId: 1});
});

it('paints a RadioList row inside a ClickableCard for a finger on its label', () => {
  render(
    <ClickableCard label="Plan card" onClick={() => {}}>
      <RadioList label="Plan" value="free" onChange={() => {}}>
        <RadioListItem label="Free" value="free" />
        <RadioListItem label="Pro" value="pro" />
      </RadioList>
    </ClickableCard>,
  );
  const label = screen.getByText('Pro');
  fingerOn(label);
  expect(rowWithin(label).getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  fireEvent.pointerUp(label, {pointerType: 'touch', pointerId: 1});
});

function DisabledRowWithLinkInLabel() {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Item
      label="Row"
      interactiveRef={ref}
      startContent={
        <label>
          <input ref={ref} type="checkbox" disabled /> Accept the{' '}
          <Link href="#terms">terms</Link>
        </label>
      }
    />
  );
}

it("paints a Link inside a disabled delegated control's label for a finger: the press is the link's", () => {
  render(<DisabledRowWithLinkInLabel />);
  const link = screen.getByRole('link', {name: 'terms'});
  fingerOn(link);
  expect(link.getAttribute(PRESSED_ATTRIBUTE)).toBe('on');
  fireEvent.pointerUp(link, {pointerType: 'touch', pointerId: 1});
});

it("keeps an open popover's hold on a delegated Button's press scale after a mouse press and release", () => {
  render(<ButtonDelegatingRow />);
  const button = screen.getByRole('button', {name: 'Open'});
  const release = holdPressScaleAtRest(button);
  fireEvent.pointerDown(button, {pointerType: 'mouse', pointerId: 1});
  fireEvent.pointerUp(button, {pointerType: 'mouse', pointerId: 1});
  expect(button.style.getPropertyValue('--_astryx-press-scale')).toBe('1');
  release();
  expect(button.style.getPropertyValue('--_astryx-press-scale')).toBe('');
});

it("turns off the row's own paint for a finger press on a disabled delegated CheckboxInput's label, for a touch screen whose primary pointer is fine", () => {
  render(<CheckboxInputDelegatingRow isDisabled />);
  const label = screen.getByText('Pick row');
  fireEvent.pointerDown(label, {pointerType: 'touch', pointerId: 1});
  expect(
    (rowOf(label) as HTMLElement).style.getPropertyValue(
      '--_nested-press-paint',
    ),
  ).toBe('var(--_nested-press-rest)');
  fireEvent.pointerUp(label, {pointerType: 'touch', pointerId: 1});
});

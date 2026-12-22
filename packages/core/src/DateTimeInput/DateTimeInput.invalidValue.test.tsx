// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateTimeInput.invalidValue.test.tsx
 * @input Uses vitest, Testing Library, DateTimeInput and DateInput
 * @output Tests that a value which is not a real date or date-time never
 *   stops the render, and shows as no value
 * @position Testing; covers every picker presentation of both fields
 */

import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {DateTimeInput, type ISODateTimeString} from './DateTimeInput';
import {DateInput} from '../DateInput/DateInput';

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// jsdom has no layout and no modal dialogs; the pickers need both.
beforeAll(() => {
  window.scrollTo = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const PRESENTATIONS = ['popover', 'bottom-sheet', 'native'] as const;

// What a person sees: the visible text and every input's value.
function shownState(container: HTMLElement): string {
  const values = Array.from(container.querySelectorAll('input')).map(
    input => `${input.type}=${input.value}`,
  );
  return `${container.textContent}|${values.join(',')}`;
}

// Opens every picker the field has, so the picker renders the value too.
function pressEveryButton(): void {
  for (const button of screen.queryAllByRole('button')) {
    fireEvent.click(button);
  }
}

describe.each(PRESENTATIONS)('DateTimeInput (%s)', presentation => {
  it.each([
    '2026-02-30T14:30',
    '2026-04-31T09:00',
    '2026-13-01T10:00',
    '2026-00-10T10:00',
    '0000-01-01T10:00',
    'not a date',
  ])('shows %s as no value and does not throw', value => {
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    const unset = render(
      <DateTimeInput
        label="When"
        presentation={presentation}
        value={undefined}
        onChange={() => {}}
      />,
    );
    const expected = shownState(unset.container);
    unset.unmount();

    const {container} = render(
      <DateTimeInput
        label="When"
        presentation={presentation}
        value={value as never}
        onChange={() => {}}
      />,
    );
    expect(shownState(container)).toBe(expected);
    expect(() => pressEveryButton()).not.toThrow();
  });

  it.each([
    '2026-01-01T25:00',
    '2026-01-01T10:61',
    '2026-01-05T10:00:00+02:00',
  ])(
    'keeps the date of %s, whose time does not parse, and does not throw',
    value => {
      vi.stubGlobal('ResizeObserver', MockResizeObserver);
      const dateOnly = render(
        <DateTimeInput
          label="When"
          presentation={presentation}
          value={`${value.slice(0, 10)}T` as ISODateTimeString}
          onChange={() => {}}
        />,
      );
      const expected = shownState(dateOnly.container);
      dateOnly.unmount();
      const {container} = render(
        <DateTimeInput
          label="When"
          presentation={presentation}
          value={value as ISODateTimeString}
          onChange={() => {}}
        />,
      );
      expect(shownState(container)).toBe(expected);
      expect(() => pressEveryButton()).not.toThrow();
    },
  );

  it('still shows a real date-time', () => {
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    const unset = render(
      <DateTimeInput
        label="When"
        presentation={presentation}
        value={undefined}
        onChange={() => {}}
      />,
    );
    const empty = shownState(unset.container);
    unset.unmount();
    const {container} = render(
      <DateTimeInput
        label="When"
        presentation={presentation}
        value={'2026-02-28T14:30' as ISODateTimeString}
        onChange={() => {}}
      />,
    );
    expect(shownState(container)).not.toBe(empty);
  });
});

describe.each(PRESENTATIONS)('DateInput (%s)', presentation => {
  it.each([
    '2026-02-30',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '0000-01-01',
    'not a date',
  ])('shows %s as no value and does not throw', value => {
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    const unset = render(
      <DateInput
        label="Day"
        presentation={presentation}
        value={undefined}
        onChange={() => {}}
      />,
    );
    const expected = shownState(unset.container);
    unset.unmount();

    const {container} = render(
      <DateInput
        label="Day"
        presentation={presentation}
        value={value as never}
        onChange={() => {}}
      />,
    );
    expect(shownState(container)).toBe(expected);
    expect(() => pressEveryButton()).not.toThrow();
  });

  it('still shows a real date', () => {
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    const unset = render(
      <DateInput
        label="Day"
        presentation={presentation}
        value={undefined}
        onChange={() => {}}
      />,
    );
    const empty = shownState(unset.container);
    unset.unmount();
    const {container} = render(
      <DateInput
        label="Day"
        presentation={presentation}
        value="2026-02-28"
        onChange={() => {}}
      />,
    );
    expect(shownState(container)).not.toBe(empty);
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateRangeInput.invalidValue.test.tsx
 * @input Uses vitest, Testing Library, DateRangeInput, DateInput and
 *   DateTimeInput
 * @output Tests that a range end, `min` or `max` which is not a real date
 *   never stops the render: the range shows as no range, the bound as no bound
 * @position Testing; covers every picker presentation and a non-Gregorian
 *   calendar
 */

import {afterAll, afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import type {ReactElement} from 'react';
import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {DateRangeInput} from './DateRangeInput';
import {loadDateRangeCalendar} from './DateRangeCalendar';
import {loadDateRangeSheet} from './DateRangeSheet';
import {DateInput} from '../DateInput/DateInput';
import {DateTimeInput} from '../DateTimeInput/DateTimeInput';

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// The Persian rows need Temporal, which jsdom lacks.
const host = globalThis as {Temporal?: unknown};
const hadTemporal = host.Temporal != null;
beforeAll(() => {
  host.Temporal ??= TemporalPolyfill;
});
afterAll(() => {
  if (!hadTemporal) {
    delete host.Temporal;
  }
});

// DateRangeInput's calendar and sheet load on the trigger's first intent.
// Loading them first lets a press open them in the same task.
beforeAll(async () => {
  await loadDateRangeCalendar();
  await loadDateRangeSheet();
});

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

const BAD_DATES = ['2026-02-30', '2026-13-01', '0000-01-01', 'not a date'];

// A bound reaches the field's range check, and in a non-Gregorian calendar
// its format hint too.
const BOUND_CASES = BAD_DATES.flatMap(bad =>
  (['gregory', 'persian'] as const).map(calendar => [bad, calendar] as const),
);

// What a person sees: the visible text and every input's value.
function shownState(container: HTMLElement): string {
  const values = Array.from(container.querySelectorAll('input')).map(
    input => `${input.type}=${input.value}`,
  );
  return `${container.textContent}|${values.join(',')}`;
}

// Renders `expected` and `actual` in turn, checks they show the same, and
// opens every picker of `actual` so the picker renders the props too. A
// field whose trigger reports `aria-expanded` must show it open.
function expectSameAs(expected: ReactElement, actual: ReactElement): void {
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  const first = render(expected);
  const shown = shownState(first.container);
  first.unmount();
  const {container} = render(actual);
  expect(shownState(container)).toBe(shown);
  const trigger = container.querySelector('button[aria-expanded]');
  expect(() => {
    if (trigger != null) {
      fireEvent.click(trigger);
      return;
    }
    for (const button of screen.queryAllByRole('button')) {
      fireEvent.click(button);
    }
  }).not.toThrow();
  if (trigger != null) {
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  }
}

describe.each(['popover', 'bottom-sheet'] as const)(
  'DateRangeInput (%s)',
  presentation => {
    it.each(BAD_DATES)('shows a range with end %s as no range', bad => {
      expectSameAs(
        <DateRangeInput
          label="Stay"
          presentation={presentation}
          value={null}
          onChange={() => {}}
        />,
        <DateRangeInput
          label="Stay"
          presentation={presentation}
          value={{start: '2026-02-01', end: bad} as never}
          onChange={() => {}}
        />,
      );
    });

    it.each(BAD_DATES)('shows a range with start %s as no range', bad => {
      expectSameAs(
        <DateRangeInput
          label="Stay"
          presentation={presentation}
          value={null}
          onChange={() => {}}
        />,
        <DateRangeInput
          label="Stay"
          presentation={presentation}
          value={{start: bad, end: '2026-03-01'} as never}
          onChange={() => {}}
        />,
      );
    });

    it.each(BOUND_CASES)(
      'reads min and max %s as no bound (%s)',
      (bad, calendar) => {
        expectSameAs(
          <DateRangeInput
            label="Stay"
            presentation={presentation}
            calendar={calendar}
            value={null}
            onChange={() => {}}
          />,
          <DateRangeInput
            label="Stay"
            presentation={presentation}
            calendar={calendar}
            min={bad as never}
            max={bad as never}
            value={null}
            onChange={() => {}}
          />,
        );
      },
    );
  },
);

describe.each(['popover', 'bottom-sheet', 'native'] as const)(
  'bounds of DateInput and DateTimeInput (%s)',
  presentation => {
    it.each(BOUND_CASES)(
      'DateInput reads min and max %s as no bound (%s)',
      (bad, calendar) => {
        expectSameAs(
          <DateInput
            label="Day"
            presentation={presentation}
            calendar={calendar}
            value={undefined}
            onChange={() => {}}
          />,
          <DateInput
            label="Day"
            presentation={presentation}
            calendar={calendar}
            min={bad as never}
            max={bad as never}
            value={undefined}
            onChange={() => {}}
          />,
        );
      },
    );

    it.each(BOUND_CASES)(
      'DateTimeInput reads min and max %s as no bound (%s)',
      (bad, calendar) => {
        expectSameAs(
          <DateTimeInput
            label="When"
            presentation={presentation}
            calendar={calendar}
            value={undefined}
            onChange={() => {}}
          />,
          <DateTimeInput
            label="When"
            presentation={presentation}
            calendar={calendar}
            min={`${bad}T09:00` as never}
            max={`${bad}T17:00` as never}
            value={undefined}
            onChange={() => {}}
          />,
        );
      },
    );
  },
);

// Only a date string that names no real day changes. A bound that is not a
// string reaches the field as it did before this reading.
describe('a bound that is not a string', () => {
  const thrownBy = (element: ReactElement): string | null => {
    vi.stubGlobal('ResizeObserver', MockResizeObserver);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(element);
      for (const button of screen.queryAllByRole('button')) {
        fireEvent.click(button);
      }
      return null;
    } catch (error) {
      return error instanceof Error ? error.constructor.name : String(error);
    } finally {
      vi.restoreAllMocks();
    }
  };

  it.each([new Date(2026, 11, 20), 20260115])(
    'DateRangeInput and DateInput do not read min %s as no bound',
    bound => {
      expect(
        thrownBy(
          <DateRangeInput
            label="Stay"
            presentation="popover"
            min={bound as never}
            value={null}
            onChange={() => {}}
          />,
        ),
      ).not.toBeNull();
      cleanup();
      expect(
        thrownBy(
          <DateInput
            label="Day"
            presentation="popover"
            min={bound as never}
            value={undefined}
            onChange={() => {}}
          />,
        ),
      ).not.toBeNull();
    },
  );
});

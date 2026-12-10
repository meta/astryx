// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TouchSheetReportedOpen.test.tsx
 * @input Uses vitest, @testing-library/react, DateInput, DateTimeInput and a
 *   stand-in BottomSheet
 * @output Proves that an open the bottom sheet reports starts on the value's
 *   month, as an open from the field does
 * @position Test file for /packages/core/src/DateTimeInput/ and
 *   /packages/core/src/DateInput/
 *
 * The real BottomSheet reports only closes, so a stand-in sheet reports the
 * open here.
 */

import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {DateInput} from '../DateInput/DateInput';
import {DateTimeInput} from './DateTimeInput';
import type {ISODateTimeString} from './DateTimeInput';

vi.mock('../BottomSheet', () => ({
  BottomSheet: ({
    isOpen,
    onOpenChange,
    children,
  }: {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    children?: ReactNode;
  }) => (
    <div>
      <button type="button" onClick={() => onOpenChange(true)}>
        Report open
      </button>
      <button type="button" onClick={() => onOpenChange(false)}>
        Report close
      </button>
      {isOpen ? <div role="dialog">{children}</div> : null}
    </div>
  ),
}));

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.useFakeTimers({toFake: ['Date']});
  vi.setSystemTime(new Date(2026, 2, 15, 9, 30, 45));
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function browseTwoMonthsThenReopen(): void {
  fireEvent.click(screen.getByRole('button', {name: 'Report open'}));
  fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
  fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
  fireEvent.click(screen.getByRole('button', {name: 'Report close'}));
  fireEvent.click(screen.getByRole('button', {name: 'Report open'}));
}

describe('a bottom-sheet open the sheet reports', () => {
  it("starts DateInput's sheet on the value's month", () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        presentation="bottom-sheet"
        min="2026-01-01"
        max="2026-12-31"
        value="2026-03-21"
        onChange={() => {}}
      />,
    );
    browseTwoMonthsThenReopen();
    expect(
      document.querySelector('[data-title="month-year"]'),
    ).toHaveTextContent('March 2026');
  });

  it("starts DateTimeInput's sheet on the value's month", () => {
    render(
      <DateTimeInput
        nativePicker="never"
        label="Meeting"
        presentation="bottom-sheet"
        min={'2026-01-01T00:00' as ISODateTimeString}
        max={'2026-12-31T23:59' as ISODateTimeString}
        value={'2026-03-21T09:30' as ISODateTimeString}
        onChange={() => {}}
      />,
    );
    browseTwoMonthsThenReopen();
    expect(
      document.querySelector('[data-panel="date"] button[aria-expanded]'),
    ).toHaveTextContent('March 2026');
  });
});

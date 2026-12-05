// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateRangeInputSheet.test.tsx
 * @input vitest (jsdom), Testing Library, DateRangeInput with `matchMedia`
 *   answering for a phone, a tablet, or a desktop
 * @output Tests the bottom-sheet presentation: which surface opens, what a
 *   pick emits, Apply, closing, the months shown, and the field's states
 * @position Testing for DateRangeSheetFrame.tsx, RangeMonthList.tsx and
 *   DateRangeInput.tsx's surface choice
 *
 * jsdom lays nothing out, so the month list mounts the months around the
 * opening month at its estimated sizes. Scrolling and the sheet's stops are
 * checked in real browsers.
 */

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {useState} from 'react';
import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type {DateRange} from '../Calendar';
import type {ISODateString} from '../utils/dateTypes';
import {DEFAULT_COMPACT_DEFINITION} from '../theme/breakpoints';
import {DateRangeInput, type DateRangeInputProps} from './DateRangeInput';
import {loadDateRangeSheet} from './DateRangeSheet';
import {loadDateRangeCalendar} from './DateRangeCalendar';

type Device = 'phone' | 'tablet' | 'desktop';

const HOVER_CAPABLE = /\(\s*hover\s*:\s*hover\s*\)/;

/**
 * jsdom lays out nothing, so every box reports a phone's or a tablet's sheet
 * size, and the sheet body is the block scroller the month list windows in.
 */
const originalGetComputedStyle = window.getComputedStyle;

function stubLayout(device: Device): void {
  const [width, height] = device === 'tablet' ? [820, 600] : [402, 650];
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
    height,
  );
  // The sheet body's months run past its box, so it scrolls.
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(
    height * 20,
  );
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = originalGetComputedStyle.call(window, element, pseudo);
    if (
      element instanceof HTMLElement &&
      element.parentElement?.tagName === 'DIALOG'
    ) {
      Object.defineProperty(style, 'overflowY', {value: 'auto'});
    }
    return style;
  });
}

function stubDevice(device: Device): void {
  stubLayout(device);
  vi.stubGlobal('matchMedia', (query: string) => {
    let matches = false;
    if (query === '(pointer: coarse)') {
      matches = device !== 'desktop';
    } else if (query === DEFAULT_COMPACT_DEFINITION.query) {
      matches = device === 'phone';
    } else if (HOVER_CAPABLE.test(query)) {
      matches = device === 'desktop';
    }
    return {
      matches,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    };
  });
}

beforeAll(async () => {
  // jsdom's <dialog> implements none of these.
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  HTMLDialogElement.prototype.show = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
  });
  Element.prototype.scrollTo = vi.fn();
  // A cold import in jsdom takes seconds; each case opens a loaded surface.
  await loadDateRangeSheet();
  await loadDateRangeCalendar();
}, 30000);

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 6, 1)); // 1 July 2026, local
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function trigger(): HTMLElement {
  const el = document.querySelector<HTMLElement>(
    'button[aria-haspopup="dialog"]:not([tabindex="-1"])',
  );
  if (el == null) {
    throw new Error('no range trigger');
  }
  return el;
}

function day(iso: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(
    `dialog[open] button[data-date="${iso}"]`,
  );
  if (el == null) {
    throw new Error(`no day ${iso} in the sheet`);
  }
  return el;
}

function sheet(): HTMLDialogElement {
  const dialog = screen.getByRole('dialog', {name: 'Trip dates', hidden: true});
  if (!(dialog instanceof HTMLDialogElement) || !dialog.open) {
    throw new Error('the sheet is not open');
  }
  return dialog;
}

function isSheetOpen(): boolean {
  const dialog = screen.queryByRole('dialog', {
    name: 'Trip dates',
    hidden: true,
  });
  return dialog instanceof HTMLDialogElement && dialog.open;
}

function apply(): HTMLElement {
  return within(sheet()).getByRole('button', {name: 'Apply', hidden: true});
}

const presetsWithMay = [
  {
    label: 'First week of July',
    getRange: () => ({
      start: '2026-07-01' as ISODateString,
      end: '2026-07-07' as ISODateString,
    }),
  },
  {
    label: 'May',
    getRange: () => ({
      start: '2026-05-01' as ISODateString,
      end: '2026-05-31' as ISODateString,
    }),
  },
];

function Harness({
  initial = null,
  onChange,
  ...props
}: Partial<DateRangeInputProps> & {
  initial?: DateRange | null;
  onChange?: (value: DateRange | null) => void;
}) {
  const [value, setValue] = useState<DateRange | null>(initial);
  return (
    <DateRangeInput
      label="Trip dates"
      {...props}
      value={value}
      onChange={next => {
        onChange?.(next);
        setValue(next);
      }}
    />
  );
}

function open(): void {
  act(() => {
    fireEvent.click(trigger());
  });
}

describe('DateRangeInput surface', () => {
  it('opens the bottom sheet under a coarse primary pointer by default', () => {
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(sheet()).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Previous month', hidden: true}),
    ).toBeNull();
  });

  it('opens the bottom sheet on a tablet too: the pointer decides, not the width', () => {
    stubDevice('tablet');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    expect(sheet()).toBeInTheDocument();
  });

  it('keeps the popover on a fine pointer', () => {
    stubDevice('desktop');
    render(<Harness />);
    open();
    expect(
      screen.getByRole('button', {name: 'Previous month', hidden: true}),
    ).toBeInTheDocument();
    expect(isSheetOpen()).toBe(false);
  });

  it('keeps the popover under a finger with presentation="popover"', () => {
    stubDevice('phone');
    render(<Harness presentation="popover" />);
    open();
    expect(
      screen.getByRole('button', {name: 'Previous month', hidden: true}),
    ).toBeInTheDocument();
  });

  it('shows the sheet on a fine pointer with presentation="bottom-sheet"', () => {
    stubDevice('desktop');
    render(
      <Harness
        presentation="bottom-sheet"
        initial={{start: '2026-07-03', end: '2026-07-09'}}
      />,
    );
    open();
    expect(sheet()).toBeInTheDocument();
  });

  it('keeps the popover on a fine pointer with presentation="popover"', () => {
    stubDevice('desktop');
    render(<Harness presentation="popover" />);
    open();
    expect(
      screen.getByRole('button', {name: 'Previous month', hidden: true}),
    ).toBeInTheDocument();
    expect(isSheetOpen()).toBe(false);
  });

  it('shows the sheet under a finger with presentation="bottom-sheet"', () => {
    stubDevice('phone');
    render(
      <Harness
        presentation="bottom-sheet"
        initial={{start: '2026-07-03', end: '2026-07-09'}}
      />,
    );
    open();
    expect(sheet()).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {name: 'Previous month', hidden: true}),
    ).toBeNull();
  });

  it('opens nothing while disabled', () => {
    stubDevice('phone');
    render(<Harness isDisabled />);
    open();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(isSheetOpen()).toBe(false);
  });
});

describe('DateRangeInput sheet', () => {
  it('is titled with the field label and shows the months with their titles', () => {
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    expect(
      within(sheet()).getByRole('heading', {name: 'Trip dates', hidden: true}),
    ).toBeInTheDocument();
    expect(
      within(sheet()).getByRole('grid', {name: 'July 2026', hidden: true}),
    ).toBeInTheDocument();
    expect(within(sheet()).getByText('July 2026')).toBeInTheDocument();
  });

  it('drafts the range with two picks and emits it only at Apply', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    fireEvent.click(day('2026-07-12'));
    expect(onChange).not.toHaveBeenCalled();
    expect(apply()).toHaveAttribute('aria-disabled', 'true');
    expect(apply()).not.toBeDisabled();
    fireEvent.click(day('2026-07-20'));
    // The second pick ends the draft; the field keeps its value.
    expect(onChange).not.toHaveBeenCalled();
    expect(sheet()).toBeInTheDocument();
    expect(trigger()).toHaveTextContent(/Jul 3/);
    expect(apply()).not.toHaveAttribute('aria-disabled');
    fireEvent.click(apply());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-07-12',
      end: '2026-07-20',
    });
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes without emitting when Apply finds the draft unchanged', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    fireEvent.click(apply());
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps Apply disabled while the field has no value and no draft', () => {
    stubDevice('phone');
    render(<Harness />);
    open();
    expect(apply()).toHaveAttribute('aria-disabled', 'true');
  });

  it('swaps a second pick before the start into date order, across months', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    fireEvent.click(day('2026-08-02'));
    fireEvent.click(day('2026-07-28'));
    fireEvent.click(apply());
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-07-28',
      end: '2026-08-02',
    });
  });

  it('clears a marked start on Escape and keeps the sheet open', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    fireEvent.click(day('2026-07-12'));
    fireEvent.keyDown(day('2026-07-12'), {key: 'Escape'});
    expect(sheet()).toBeInTheDocument();
    expect(apply()).not.toHaveAttribute('aria-disabled');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops the draft when the sheet closes without Apply, and reopens on the value', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    fireEvent.click(day('2026-07-12'));
    fireEvent.click(day('2026-07-20'));
    act(() => {
      fireEvent.click(trigger());
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveTextContent(/Jul 3/);
    open();
    // The next opening shows the value, and Apply has nothing to commit.
    expect(day('2026-07-03').closest('[role="gridcell"]')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(day('2026-07-20').closest('[role="gridcell"]')).not.toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.click(apply());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops a marked start when the sheet closes, and keeps the value', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    fireEvent.click(day('2026-07-12'));
    act(() => {
      fireEvent.click(trigger());
    });
    expect(onChange).not.toHaveBeenCalled();
    open();
    expect(apply()).not.toHaveAttribute('aria-disabled');
  });

  it('keeps every day outside min and max from being picked', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-10', end: '2026-07-12'}}
        min="2026-07-05"
        max="2026-08-20"
        onChange={onChange}
      />,
    );
    open();
    expect(day('2026-07-04')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(day('2026-07-04'));
    fireEvent.click(day('2026-07-06'));
    fireEvent.click(day('2026-07-08'));
    // No month past max is reachable.
    expect(
      within(sheet()).queryByRole('grid', {
        name: 'September 2026',
        hidden: true,
      }),
    ).toBeNull();
    fireEvent.click(apply());
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-07-06',
      end: '2026-07-08',
    });
  });

  it('mounts a window of months, not every reachable month', () => {
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    const grids = within(sheet()).getAllByRole('grid', {hidden: true});
    expect(grids.length).toBeGreaterThan(0);
    expect(grids.length).toBeLessThan(12);
  });

  it('keeps one weekday row above the months on a phone and one per month on a tablet', () => {
    // The sheet's own weekday row: seven names outside every month grid.
    const sheetWeekdayRows = () =>
      Array.from(sheet().querySelectorAll('[aria-hidden="true"]')).filter(
        element =>
          element.closest('[role="grid"]') == null &&
          element.children.length === 7,
      );
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    expect(sheetWeekdayRows()).toHaveLength(1);
    const july = within(sheet()).getByRole('grid', {
      name: 'July 2026',
      hidden: true,
    });
    // Each grid keeps named column headers for assistive technology; the
    // browser spec checks that they draw nothing on a phone.
    expect(
      within(july).getAllByRole('columnheader', {hidden: true}),
    ).toHaveLength(7);
    cleanup();
    stubDevice('tablet');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    expect(sheetWeekdayRows()).toHaveLength(0);
    expect(
      within(
        within(sheet()).getByRole('grid', {name: 'July 2026', hidden: true}),
      ).getAllByRole('columnheader', {hidden: true}),
    ).toHaveLength(7);
  });

  it('commits nothing while the field is busy: picks do nothing and Apply is disabled', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    const {rerender} = render(
      <DateRangeInput
        label="Trip dates"
        value={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
      />,
    );
    open();
    rerender(
      <DateRangeInput
        label="Trip dates"
        value={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
        isLoading
      />,
    );
    fireEvent.click(day('2026-07-12'));
    fireEvent.click(day('2026-07-20'));
    expect(apply()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(apply());
    expect(onChange).not.toHaveBeenCalled();
    expect(sheet()).toBeInTheDocument();
  });

  it('shows the presets in a row under the title; a chip fills the draft and Apply commits it', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
        min="2026-06-01"
        presets={presetsWithMay}
      />,
    );
    open();
    const group = within(sheet()).getByRole('group', {
      name: 'Preset date ranges',
      hidden: true,
    });
    const may = within(group).getByRole('button', {name: 'May', hidden: true});
    // A preset outside min stays focusable and does nothing.
    expect(may).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(may);
    const firstWeek = within(group).getByRole('button', {
      name: 'First week of July',
      hidden: true,
    });
    fireEvent.click(firstWeek);
    // The chip fills the draft: nothing is emitted, and the sheet stays open.
    expect(onChange).not.toHaveBeenCalled();
    expect(sheet()).toBeInTheDocument();
    expect(firstWeek).toHaveAttribute('aria-current', 'true');
    expect(trigger()).toHaveTextContent(/Jul 3/);
    fireEvent.click(apply());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-07-01',
      end: '2026-07-07',
    });
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the old value when the sheet closes after a chip', () => {
    stubDevice('phone');
    const onChange = vi.fn();
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        onChange={onChange}
        presets={presetsWithMay}
      />,
    );
    open();
    const chip = () =>
      within(sheet()).getByRole('button', {
        name: 'First week of July',
        hidden: true,
      });
    fireEvent.click(chip());
    act(() => {
      fireEvent.click(trigger());
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveTextContent(/Jul 3/);
    open();
    expect(chip()).not.toHaveAttribute('aria-current');
  });

  it('marks the chip current only while the draft equals its range', () => {
    stubDevice('phone');
    render(
      <Harness
        initial={{start: '2026-07-01', end: '2026-07-07'}}
        presets={presetsWithMay}
      />,
    );
    open();
    const chip = within(sheet()).getByRole('button', {
      name: 'First week of July',
      hidden: true,
    });
    expect(chip).toHaveAttribute('aria-current', 'true');
    fireEvent.click(day('2026-07-12'));
    expect(chip).not.toHaveAttribute('aria-current');
    fireEvent.click(day('2026-07-20'));
    expect(chip).not.toHaveAttribute('aria-current');
  });

  it('announces the range a chip puts in the draft', async () => {
    stubDevice('phone');
    render(
      <Harness
        initial={{start: '2026-07-03', end: '2026-07-09'}}
        presets={presetsWithMay}
      />,
    );
    open();
    fireEvent.click(
      within(sheet()).getByRole('button', {
        name: 'First week of July',
        hidden: true,
      }),
    );
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Selected range: Wednesday, July 1, 2026 to Tuesday, July 7, 2026.',
      ),
    );
  });
  it('moves focus by a day into the next month with an arrow key', async () => {
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    const last = day('2026-07-31');
    act(() => {
      last.focus();
    });
    fireEvent.keyDown(last, {key: 'ArrowRight'});
    await waitFor(() => expect(day('2026-08-01')).toHaveFocus());
  });

  it('returns focus to the trigger when Apply closes the sheet', async () => {
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    const panel = document.querySelector<HTMLElement>('.astryx-bottom-sheet');
    fireEvent.click(apply());
    // jsdom runs no transition: end the sheet's exit as the browser would.
    if (panel != null) {
      fireEvent.transitionEnd(panel, {propertyName: 'transform'});
    }
    await waitFor(() => expect(trigger()).toHaveFocus());
  });

  it('lays out months of the resolved calendar and keeps the values Gregorian ISO', () => {
    const host = globalThis as {Temporal?: unknown};
    const hadTemporal = host.Temporal != null;
    if (!hadTemporal) {
      host.Temporal = TemporalPolyfill;
    }
    try {
      stubDevice('phone');
      const onChange = vi.fn();
      render(
        <Harness
          calendar="persian"
          initial={{start: '2026-07-03', end: '2026-07-09'}}
          onChange={onChange}
        />,
      );
      open();
      // July 3, 2026 falls in Tir 1405.
      expect(
        within(sheet()).getByRole('grid', {name: /Tir 1405/, hidden: true}),
      ).toBeInTheDocument();
      fireEvent.click(day('2026-07-12'));
      fireEvent.click(day('2026-07-20'));
      fireEvent.click(apply());
      expect(onChange).toHaveBeenCalledWith({
        start: '2026-07-12',
        end: '2026-07-20',
      });
    } finally {
      if (!hadTemporal) {
        delete host.Temporal;
      }
    }
  });

  it('announces the start and the completed range', async () => {
    stubDevice('phone');
    render(<Harness initial={{start: '2026-07-03', end: '2026-07-09'}} />);
    open();
    fireEvent.click(day('2026-07-20'));
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Start date Monday, July 20, 2026. Select an end date.',
      ),
    );
    // A second pick before the start ends the range, spoken in date order.
    fireEvent.click(day('2026-07-12'));
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Selected range: Sunday, July 12, 2026 to Monday, July 20, 2026.',
      ),
    );
  });
});

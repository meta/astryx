// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateInputTouch.test.tsx
 * @input Uses vitest, @testing-library/react, DateInput and its helpers
 * @output Behavior coverage for the responsive date picker
 * @position Test file for /packages/core/src/DateInput/
 *
 * What jsdom can and cannot see here matters, and the split is deliberate:
 *
 * - The month math is pure, so it is tested directly and exhaustively.
 * - Which surface is chosen, and the field contract each one honors, are
 *   tested through the DOM with `matchMedia` stubbed per test.
 * - Snapping, momentum and the scroll-driven falloff are CSS the browser
 *   resolves and jsdom does not implement at all. Those are asserted on the
 *   style DEFINITION instead (the last describe block), which at least fails
 *   loudly if someone deletes the property; the real verification is a
 *   browser, and the values it produced are recorded in the doc file.
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
} from 'vitest';
import {
  act,
  cleanup,
  render,
  screen,
  fireEvent,
  within,
  waitFor,
} from '@testing-library/react';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Profiler, useState} from 'react';
import type {ISODateString} from '../utils';
import {InputGroup} from '../InputGroup';
import {InternationalizationProvider} from '../i18n';
import {DateInput} from './DateInput';
import {
  toMonthIndex,
  monthIndexOf,
  fromMonthIndex,
  clampIndex,
  createMonthModel,
  dateInMonth,
  rowAtScrollOffset,
  scrollOffsetForRow,
  paneWindow,
  rowsIn,
  DEFAULT_MONTH_REACH,
} from './monthGeometry';
import {WHEEL_ROW_HEIGHT} from './wheelOptions';
import {datePicker} from '../motion/uikit/datePicker';
import {expandMotionScale} from '../theme/expandMotionScale';
import {SWIPE_DISTANCE} from './useOwnScrollGesture';
import {DRAG_SLOP} from './usePointerDragScroll';
import {SCROLL_QUIET_MS} from './useScrollSettle';
import {useCalendarDays} from '../Calendar/hooks/useCalendarDays';
import type * as CalendarDaysModule from '../Calendar/hooks/useCalendarDays';
import {Button} from '../Button';
import type * as ButtonModule from '../Button';
import {IconButton} from '../IconButton';
import type * as IconButtonModule from '../IconButton';
import {MonthYearWheels} from './MonthYearWheels';
import type * as MonthYearWheelsModule from './MonthYearWheels';
import {MonthPager} from './datePickerTouch';
import type * as DatePickerTouchModule from './datePickerTouch';

// A pass-through spy: each call is one month pane rendering, which the
// month/year toggle test counts. It wraps the module `MonthPane` imports.
vi.mock('../Calendar/hooks/useCalendarDays', async importOriginal => {
  const actual = await importOriginal<typeof CalendarDaysModule>();
  return {...actual, useCalendarDays: vi.fn(actual.useCalendarDays)};
});

// Pass-through render spies: each call is one render, which the month/year
// toggle test reads (the toggle must not re-render these).
vi.mock('../Button', async importOriginal => {
  const actual = await importOriginal<typeof ButtonModule>();
  return {...actual, Button: vi.fn(actual.Button)};
});
vi.mock('../IconButton', async importOriginal => {
  const actual = await importOriginal<typeof IconButtonModule>();
  return {...actual, IconButton: vi.fn(actual.IconButton)};
});
vi.mock('./MonthYearWheels', async importOriginal => {
  const actual = await importOriginal<typeof MonthYearWheelsModule>();
  return {...actual, MonthYearWheels: vi.fn(actual.MonthYearWheels)};
});
// A pass-through render spy inside MonthPager's memo: each call is one pager
// render, which the month/year toggle test reads (the toggle must not
// re-render it).
vi.mock('./datePickerTouch', async importOriginal => {
  const actual = await importOriginal<typeof DatePickerTouchModule>();
  const {memo} = await import('react');
  return {...actual, MonthPager: memo(vi.fn(actual.MonthPager.type))};
});

// ---------------------------------------------------------------------------
// jsdom scaffolding
// ---------------------------------------------------------------------------

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

/** An arbitrary pane size for the pure geometry tests. */
const PANE = 264;
/**
 * What the month scrollport measures as. The scroller pages along the INLINE
 * axis, so its pane size is a WIDTH — a phone's worth, since the value only
 * has to be non-zero and consistent for the virtualization to mount panes.
 */
const SCROLLPORT_WIDTH = 360;

/** Matches the repo-wide setup polyfill, so hover-gated behavior still works. */
const HOVER_CAPABLE = /\(\s*hover\s*:\s*hover\s*\)/;

/**
 * Answer media queries the way a given device would.
 *
 * Width queries are answered HONESTLY against `width`, so a width bound
 * creeping back into the surface switch fails a test rather than passing
 * silently on a stub that ignores it.
 */
function stubMedia({
  pointer,
  anyPointer,
  width,
}: {
  pointer: 'coarse' | 'fine';
  anyPointer?: 'coarse' | 'fine';
  width: number;
}): void {
  vi.stubGlobal('matchMedia', (query: string) => {
    let matches: boolean;
    const maxWidth = /\(\s*max-width:\s*(\d+)px\s*\)/.exec(query);
    const minWidth = /\(\s*min-width:\s*(\d+)px\s*\)/.exec(query);
    if (/any-pointer:\s*coarse/.test(query)) {
      matches = (anyPointer ?? pointer) === 'coarse';
    } else if (/pointer:\s*coarse/.test(query)) {
      matches = pointer === 'coarse';
    } else if (/pointer:\s*fine/.test(query)) {
      matches = pointer === 'fine';
    } else if (maxWidth) {
      matches = width <= Number(maxWidth[1]);
    } else if (minWidth) {
      matches = width >= Number(minWidth[1]);
    } else {
      matches = HOVER_CAPABLE.test(query);
    }
    // A compound query is only true when every part of it is.
    if (matches && maxWidth && query.includes('pointer:')) {
      matches = width <= Number(maxWidth[1]);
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

/**
 * A touchscreen laptop with the sheet pinned (`presentation="bottom-sheet"`).
 * Its primary pointer is fine, so the sheet's wheels are the scrolling columns
 * and the calendar is the native scroller. A finger can still turn and swipe
 * them. Under a primary finger the calendar is MonthPager instead.
 */
function stubTouchscreenLaptop(): void {
  stubMedia({pointer: 'fine', anyPointer: 'coarse', width: 1280});
}

function setViewport(kind: 'mobile' | 'desktop'): void {
  stubMedia(
    kind === 'mobile'
      ? {pointer: 'coarse', width: 393}
      : {pointer: 'fine', width: 1280},
  );
}

/** One animation frame, for the rAF-throttled scroll handlers. */
async function frame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

/**
 * Run `fn` with the month scrollport reporting the width its CSS gives it.
 *
 * jsdom lays nothing out, so `clientWidth` is 0 and the scroller mounts no
 * panes at all. The override is installed only around the work that needs it
 * and torn down immediately: a getter left on `HTMLElement.prototype` makes
 * EVERY later DOM read take a slow path, measured at ~2.4s per test here.
 */
function withLayout<T>(fn: () => T): T {
  // jsdom defines clientWidth on Element.prototype; shadowing it on
  // HTMLElement.prototype and deleting the shadow afterwards restores the
  // original getter without having to copy its descriptor.
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.dataset?.scroller === 'months' ? SCROLLPORT_WIDTH : 0;
    },
  });
  try {
    return fn();
  } finally {
    delete (HTMLElement.prototype as {clientWidth?: unknown}).clientWidth;
  }
}

/** Stubs what jsdom lacks: `Element.scrollTo` and the `<dialog>` methods. */
beforeAll(() => {
  Element.prototype.scrollTo = vi.fn();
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
});

afterAll(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  vi.setSystemTime(new Date(2026, 2, 15)); // 15 March 2026, local
  // Re-stubbed per test, not once at module scope: the afterEach below clears
  // every stub, and matchMedia has to be re-pointed for each test anyway.
  vi.stubGlobal('ResizeObserver', MockResizeObserver);
  setViewport('mobile');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Bounded by default. Unbounded, the scroller mounts seven month panes — 294
 * day buttons — for every render, and under jsdom with StyleX's dev runtime
 * that is seconds a test. Three months exercises the same paths; the tests
 * that are actually about the range pass their own.
 */
const DEFAULT_RANGE = {min: '2026-02-01', max: '2026-04-30'} as const;

function Controlled({
  initial,
  onChange,
  ...props
}: {initial?: ISODateString} & Partial<
  React.ComponentProps<typeof DateInput>
>) {
  const [value, setValue] = useState<ISODateString | undefined>(initial);
  return (
    <DateInput
      label="Event date"
      // This suite is about Astryx's own touch surface, which is now opt-out:
      // `nativePicker` defaults to 'touch', so a coarse pointer gets the
      // platform's picker unless a field says otherwise. Tests that assert on
      // the surface selection itself pass their own value over this.
      nativePicker="never"
      {...DEFAULT_RANGE}
      {...props}
      value={value}
      // Composed, not overridden: spreading a test's `onChange` over this one
      // used to replace the state setter, so the field silently stopped
      // updating in exactly the tests that were watching it most closely.
      onChange={next => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

/** The closed field — a real input on both surfaces. */
const field = (): HTMLInputElement => screen.getByRole('combobox');

/** Render, then open the picker. Both mount panes, so both need the layout. */
function renderAndOpen(
  ui: React.ReactElement = <Controlled initial="2026-03-21" />,
): void {
  withLayout(() => {
    render(ui);
    fireEvent.click(field());
  });
}

/**
 * One month's grid. Panes for neighbouring months are mounted too, so every
 * day query has to say which month it means.
 */
function pane(label: string): HTMLElement {
  const grid = screen
    .getAllByRole('grid')
    .find(g => g.getAttribute('aria-label') === label);
  if (grid == null) {
    throw new Error(`no pane for ${label}`);
  }
  return grid;
}

/** The decorative weekday row: the only 7-cell aria-hidden block. */
function weekdayRow(): HTMLElement {
  const row = [...document.querySelectorAll('[aria-hidden="true"]')].find(
    el => el.children.length === 7,
  );
  if (row == null) {
    throw new Error('no weekday row');
  }
  return row as HTMLElement;
}

describe('DateInput — open-sheet disablement', () => {
  it('blocks selection after the open sheet becomes disabled, retaining value and focus', () => {
    const onChange = vi.fn();
    const changeAction = vi.fn();
    const props = {initial: '2026-02-21' as const, onChange, changeAction};
    withLayout(() => {
      const {rerender} = render(<Controlled {...props} />);
      fireEvent.click(field());
      const day = within(pane('February 2026')).getByRole('button', {
        name: /February 22, 2026/,
      });
      act(() => day.focus());
      rerender(<Controlled {...props} isDisabled />);
      expect(day).toHaveFocus();
      fireEvent.click(day);

      expect(onChange).not.toHaveBeenCalled();
      expect(changeAction).not.toHaveBeenCalled();
      expect(field()).toHaveValue('February 21, 2026');
      expect(field()).toHaveAttribute('aria-expanded', 'true');
      expect(day).toHaveFocus();
      expect(
        document.querySelector('[data-title="month-year"]'),
      ).toHaveTextContent('February 2026');

      rerender(<Controlled {...props} />);
      fireEvent.click(day);
      expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-02-22');
      expect(changeAction).toHaveBeenCalledExactlyOnceWith('2026-02-22');
      expect(field()).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('blocks disabled reset but preserves busy-only month navigation', () => {
    const onChange = vi.fn();
    const changeAction = vi.fn();
    const props = {initial: '2026-02-21' as const, onChange, changeAction};
    withLayout(() => {
      const {rerender} = render(<Controlled {...props} />);
      fireEvent.click(field());
      const reset = screen.getByRole('button', {name: 'Reset'});
      act(() => reset.focus());
      rerender(<Controlled {...props} isDisabled />);
      expect(reset).toHaveFocus();
      fireEvent.click(reset);

      expect(onChange).not.toHaveBeenCalled();
      expect(changeAction).not.toHaveBeenCalled();
      expect(field()).toHaveValue('February 21, 2026');
      expect(field()).toHaveAttribute('aria-expanded', 'true');
      expect(reset).toHaveFocus();
      expect(
        document.querySelector('[data-title="month-year"]'),
      ).toHaveTextContent('February 2026');

      rerender(<Controlled {...props} isLoading />);
      fireEvent.click(reset);
      expect(onChange).not.toHaveBeenCalled();
      expect(changeAction).not.toHaveBeenCalled();
      expect(field()).toHaveValue('February 21, 2026');
      expect(field()).toHaveAttribute('aria-expanded', 'true');
      expect(reset).toHaveFocus();
      expect(
        document.querySelector('[data-title="month-year"]'),
      ).toHaveTextContent('March 2026');

      rerender(<Controlled {...props} />);
      fireEvent.click(reset);
      expect(onChange).toHaveBeenCalledExactlyOnceWith(undefined);
      expect(changeAction).toHaveBeenCalledExactlyOnceWith(undefined);
      expect(field()).toHaveAttribute('aria-expanded', 'true');
    });
  });
});

// ---------------------------------------------------------------------------
// Which surface, and why
// ---------------------------------------------------------------------------

describe('DateInput — surface selection', () => {
  it('hands a touch device to the platform picker by default', () => {
    // `nativePicker` defaults to 'touch': the OS draws the picker unless a
    // field opts out. Everything else in this file passes 'never', so this is
    // the one place the default itself is asserted.
    stubMedia({pointer: 'coarse', width: 393});
    render(<DateInput label="Event date" onChange={() => {}} />);
    const input = document.querySelector('input');
    expect(input).toHaveAttribute('type', 'date');
  });

  it('switches on the pointer alone, so a tablet gets the picker too', () => {
    // `pointer` is the PRIMARY device, which is what makes it the whole test:
    // a touchscreen laptop reports `fine` (its trackpad) and keeps the
    // typable field, and a narrowed desktop window is still a mouse. A width
    // bound would only re-exclude tablets — the clearest case for a thumb
    // picker there is — so there deliberately is not one.
    //
    // An 1194px tablet in landscape: coarse pointer, far wider than any
    // handset breakpoint. It answers width queries honestly, so a width bound
    // creeping back in would fail here rather than pass silently.
    stubMedia({pointer: 'coarse', width: 1194});
    render(<Controlled initial="2026-03-21" />);
    expect(field()).toHaveAttribute('readonly');
  });

  it('keeps the typable field for a touchscreen laptop', () => {
    // Touch available, but the trackpad is primary — so `pointer` is `fine`
    // and only `any-pointer` is coarse. The keyboard is right there, and
    // typing a date beats scrolling to it.
    stubMedia({pointer: 'fine', anyPointer: 'coarse', width: 1366});
    render(<Controlled initial="2026-03-21" />);
    expect(field()).not.toHaveAttribute('readonly');
  });

  it('keeps the typable field in a narrowed desktop window', () => {
    stubMedia({pointer: 'fine', width: 500});
    render(<Controlled initial="2026-03-21" />);
    expect(field()).not.toHaveAttribute('readonly');
  });

  it('renders the desktop DateInput when the query does not match', () => {
    setViewport('desktop');
    render(<Controlled initial="2026-03-21" />);
    // The desktop control is a text field you can type into...
    expect(field()).not.toHaveAttribute('readonly');
    expect(field()).not.toHaveAttribute('inputmode');
    // ...and it opens a popover, not a sheet.
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('accepts typed input on the desktop surface', () => {
    setViewport('desktop');
    const onChange = vi.fn();
    render(
      <DateInput
        nativePicker="never"
        label="Event date"
        onChange={onChange}
        min={undefined}
      />,
    );
    fireEvent.change(field(), {target: {value: '2026-03-25'}});
    expect(onChange).toHaveBeenCalledWith('2026-03-25');
  });

  it('renders the touch field when the query matches', () => {
    render(<Controlled initial="2026-03-21" />);
    const input = field();
    // Still an input — same element, same role, so `ref` stays honest and the
    // label associates natively — but the picker is the only way to change it.
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('readonly');
    // What actually keeps the virtual keyboard from covering the sheet.
    expect(input).toHaveAttribute('inputmode', 'none');
  });

  it('updates the field and open picker when the provider locale changes', () => {
    const renderDateInput = (locale: 'en-US' | 'es-ES') => (
      <InternationalizationProvider locale={locale}>
        <Controlled initial="2026-03-21" />
      </InternationalizationProvider>
    );

    withLayout(() => {
      const {rerender} = render(renderDateInput('en-US'));
      expect(field()).toHaveValue('March 21, 2026');

      fireEvent.click(field());
      expect(
        document.querySelector('[data-title="month-year"]'),
      ).toHaveTextContent('March 2026');
      expect(pane('March 2026')).toBeInTheDocument();

      rerender(renderDateInput('es-ES'));
      // The field's date is running text; the sheet's month heading and each
      // month pane's name stand alone, so they start with a capital
      // (Calendar FR1).
      expect(field()).toHaveValue('21 de marzo de 2026');
      expect(
        document.querySelector('[data-title="month-year"]'),
      ).toHaveTextContent('Marzo de 2026');
      expect(pane('Marzo de 2026')).toBeInTheDocument();

      const nextButton = document.querySelector<HTMLButtonElement>(
        '[data-arrows="months"] button:last-child',
      );
      expect(nextButton).not.toBeNull();
      fireEvent.click(nextButton!);
      expect(
        document.querySelector('[data-title="month-year"]'),
      ).toHaveTextContent('Abril de 2026');
    });
  });

  it.each([
    ['fa-IR', '۲۱'],
    ['ar-EG', '٢١'],
    ['en-US', '21'],
  ])(
    'shows month-pane day numbers in the locale digits in %s',
    (locale, day) => {
      renderAndOpen(
        <InternationalizationProvider locale={locale}>
          <Controlled initial="2026-03-21" />
        </InternationalizationProvider>,
      );
      const march21 = document.querySelector(
        'button[data-date="2026-03-21"]:not([data-outside])',
      );
      expect(march21).toHaveTextContent(new RegExp(`^${day}$`));
    },
  );

  it('forwards ref to the input on both surfaces', () => {
    const desktopRef = {current: null as HTMLInputElement | null};
    setViewport('desktop');
    const {unmount} = render(
      <Controlled initial="2026-03-21" ref={desktopRef} />,
    );
    expect(desktopRef.current).toBeInstanceOf(HTMLInputElement);
    unmount();

    const mobileRef = {current: null as HTMLInputElement | null};
    setViewport('mobile');
    render(<Controlled initial="2026-03-21" ref={mobileRef} />);
    expect(mobileRef.current).toBeInstanceOf(HTMLInputElement);
  });
});

// ---------------------------------------------------------------------------
// The field contract, honored identically on the touch surface
// ---------------------------------------------------------------------------

describe('DateInput — field parity', () => {
  it.each([
    ['en-US', 'ltr'],
    ['he', 'rtl'],
  ])('reads a %s date in dir %s on a right-to-left page', (locale, dir) => {
    render(
      <div dir="rtl">
        <InternationalizationProvider locale={locale}>
          <DateInput
            nativePicker="never"
            label="Ship date"
            value="2026-03-21"
            onChange={() => {}}
          />
        </InternationalizationProvider>
      </div>,
    );
    expect(field()).toHaveAttribute('dir', dir);
  });

  it('shows a placeholder until a date is chosen, then the formatted value', () => {
    const {rerender} = render(
      <DateInput nativePicker="never" label="Ship date" onChange={() => {}} />,
    );
    expect(field()).toHaveValue('');
    expect(field()).toHaveAttribute('placeholder', 'Select a date');
    rerender(
      <DateInput
        nativePicker="never"
        label="Ship date"
        value="2026-03-21"
        onChange={() => {}}
      />,
    );
    expect(field()).toHaveValue('March 21, 2026');
  });

  it('honors a named format', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        value="2026-03-21"
        format="system_date"
        onChange={() => {}}
      />,
    );
    expect(field()).toHaveValue('2026-03-21');
  });

  it('honors a function format', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        value="2026-03-21"
        format={iso => `ISO:${iso}`}
        onChange={() => {}}
      />,
    );
    expect(field()).toHaveValue('ISO:2026-03-21');
  });

  it('honors a custom placeholder', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        placeholder="Pick a day"
        onChange={() => {}}
      />,
    );
    expect(field()).toHaveAttribute('placeholder', 'Pick a day');
  });

  it('clears from the field', () => {
    const onChange = vi.fn();
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        value="2026-03-21"
        hasClear
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: /Clear Ship date/}));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('returns focus to the field without letting the page scroll', async () => {
    // Clearing unmounts the clear button, and focusing another element in the
    // same task as that unmount makes iOS Safari scroll the document to the
    // top. Measured on the iOS 26 simulator against the live docsite, field at
    // scrollY 2055: synchronous focus lands at 0, deferred focus stays at
    // 2055. `preventScroll` alone does not fix it, so both halves are
    // asserted: the focus is deferred past the unmount, and it is passed
    // preventScroll. jsdom implements no scrolling, so the guard is asserted
    // at the call.
    vi.useFakeTimers();
    try {
      render(
        <DateInput
          nativePicker="never"
          label="Ship date"
          value="2026-03-21"
          hasClear
          onChange={() => {}}
        />,
      );
      const input = field();
      const focus = vi.spyOn(input, 'focus');

      fireEvent.click(screen.getByRole('button', {name: /Clear Ship date/}));

      // Not synchronous — that is the whole point.
      expect(focus).not.toHaveBeenCalled();

      vi.runAllTimers();

      expect(focus).toHaveBeenCalledWith({preventScroll: true});
      focus.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not open the picker until the field is tapped', () => {
    withLayout(() => {
      render(
        <DateInput
          nativePicker="never"
          label="Ship date"
          onChange={() => {}}
        />,
      );
      expect(field()).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('grid')).not.toBeInTheDocument();
      fireEvent.click(field());
      expect(field()).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getAllByRole('grid').length).toBeGreaterThan(0);
    });
  });

  it('opens from the keyboard, APG combobox style', () => {
    withLayout(() => {
      render(<Controlled initial="2026-03-21" />);
      fireEvent.keyDown(field(), {key: 'ArrowDown'});
      expect(field()).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('is not openable while disabled', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        isDisabled
        onChange={() => {}}
      />,
    );
    // Focusable, never natively disabled (AST-085 FR1), and still inert.
    expect(field()).not.toHaveAttribute('disabled');
    expect(field()).toHaveAttribute('aria-disabled', 'true');
    field().focus();
    expect(field()).toHaveFocus();
    fireEvent.click(field());
    fireEvent.keyDown(field(), {key: 'Enter'});
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('does not call a caller onClick while disabled (AST-085 FR2)', () => {
    const onClick = vi.fn();
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        isDisabled
        onClick={onClick}
        onChange={() => {}}
      />,
    );
    fireEvent.click(field());
    expect(onClick).not.toHaveBeenCalled();
  });

  it('stays focusable and explains itself when disabled with a reason', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        isDisabled
        disabledMessage="You need the Editor role"
        onChange={() => {}}
      />,
    );
    // aria-disabled, not disabled: the reason has to be reachable by keyboard.
    expect(field()).not.toBeDisabled();
    expect(field()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(field());
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('renders label, description and status through Field', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        description="When it leaves the warehouse"
        status={{type: 'error', message: 'Pick a date'}}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText('Ship date')).toBeInTheDocument();
    expect(
      screen.getByText('When it leaves the warehouse'),
    ).toBeInTheDocument();
    expect(screen.getByText('Pick a date')).toBeInTheDocument();
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field().getAttribute('aria-describedby')).toBeTruthy();
  });

  it('marks required for assistive technology', () => {
    render(
      <DateInput
        nativePicker="never"
        label="Ship date"
        isRequired
        onChange={() => {}}
      />,
    );
    expect(field()).toHaveAttribute('aria-required', 'true');
  });

  it('associates the label natively, so the field is named without ARIA', () => {
    render(
      <DateInput nativePicker="never" label="Ship date" onChange={() => {}} />,
    );
    expect(screen.getByLabelText('Ship date')).toBe(field());
  });

  it('runs changeAction and shows a busy state', async () => {
    let resolve: () => void = () => {};
    const changeAction = vi.fn(
      async () =>
        new Promise<void>(r => {
          resolve = r;
        }),
    );
    withLayout(() => {
      render(
        <DateInput
          nativePicker="never"
          label="Ship date"
          value="2026-03-10"
          min="2026-03-01"
          max="2026-03-31"
          onChange={() => {}}
          changeAction={changeAction}
        />,
      );
      fireEvent.click(field());
      fireEvent.click(
        within(pane('March 2026')).getByRole('button', {
          name: /March 25, 2026/,
        }),
      );
    });
    expect(changeAction).toHaveBeenCalledWith('2026-03-25');
    resolve();
  });

  it('announces a busy start from a pick inside the open sheet, not behind it (spec:AST-086 FR8, Platform support)', async () => {
    // The stubbed showModal() opens the dialog but jsdom cannot match
    // `:modal`; stand in for the sheet the browser presents modally.
    const matches = Element.prototype.matches;
    const modalSpy = vi
      .spyOn(Element.prototype, 'matches')
      .mockImplementation(function (this: Element, selector: string) {
        return selector === ':modal'
          ? this instanceof HTMLDialogElement && this.open
          : matches.call(this, selector);
      });
    const changeAction = vi.fn(async () => new Promise<void>(() => {}));
    withLayout(() => {
      render(
        <DateInput
          nativePicker="never"
          label="Ship date"
          value="2026-03-10"
          min="2026-03-01"
          max="2026-03-31"
          onChange={() => {}}
          changeAction={changeAction}
        />,
      );
      fireEvent.click(field());
      fireEvent.click(
        within(pane('March 2026')).getByRole('button', {
          name: /March 25, 2026/,
        }),
      );
    });
    const sheet = document.querySelector('dialog[open]');
    expect(sheet).not.toBeNull();
    await waitFor(() => {
      expect(
        sheet!.querySelector('[data-astryx-modal-live-region="polite"]'),
      ).toHaveTextContent('Loading');
    });
    expect(
      document.querySelector('[data-astryx-live-region="polite"]')
        ?.textContent ?? '',
    ).toBe('');
    modalSpy.mockRestore();
  });

  it('drops the Field wrapper inside an InputGroup', () => {
    render(
      <InputGroup label="Range">
        <DateInput nativePicker="never" label="Start" onChange={() => {}} />
      </InputGroup>,
    );
    // Named by the group label plus its own, the way core's inputs are.
    expect(field().getAttribute('aria-labelledby')).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// The picker surface
// ---------------------------------------------------------------------------

describe('DateInput — calendar surface', () => {
  it('opens on the selected month', () => {
    renderAndOpen();
    expect(pane('March 2026')).toBeInTheDocument();
  });

  it('opens on the current month when there is no value', () => {
    renderAndOpen(<Controlled />);
    expect(pane('March 2026')).toBeInTheDocument();
  });

  it('mounts a window of months around the visible one, not the whole century', () => {
    // The one test that wants the full default reach.
    renderAndOpen(
      <Controlled initial="2026-03-21" min={undefined} max={undefined} />,
    );
    const grids = screen.getAllByRole('grid');
    expect(grids.length).toBeGreaterThan(1);
    expect(grids.length).toBeLessThanOrEqual(7);
    expect(grids.map(g => g.getAttribute('aria-label'))).toContain(
      'March 2026',
    );
  });

  it('renders every month as six rows, so panes cannot differ in height', () => {
    renderAndOpen(<Controlled initial="2026-02-01" />);
    // February 2026 needs only five rows; the pane still has six.
    const february = within(pane('February 2026'));
    expect(february.getAllByRole('row')).toHaveLength(6);
    expect(february.getAllByRole('gridcell')).toHaveLength(42);
  });

  it('commits the tapped day and LEAVES the sheet open', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled initial="2026-03-21" onChange={onChange} />);
    fireEvent.click(
      within(pane('March 2026')).getByRole('button', {name: /March 25, 2026/}),
    );
    // The tap is the commit. Staying open lets a mistake be corrected in
    // place, and a nearby date reconsidered, without reopening.
    expect(onChange).toHaveBeenCalledWith('2026-03-25');
    expect(field()).toHaveAttribute('aria-expanded', 'true');
  });

  it('lets a second tap correct the first, still without closing', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled initial="2026-03-21" onChange={onChange} />);
    const march = within(pane('March 2026'));
    fireEvent.click(march.getByRole('button', {name: /March 25, 2026/}));
    fireEvent.click(march.getByRole('button', {name: /March 26, 2026/}));
    expect(onChange).toHaveBeenLastCalledWith('2026-03-26');
    expect(field()).toHaveAttribute('aria-expanded', 'true');
  });

  it('Save closes the sheet without touching the value', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled initial="2026-03-21" onChange={onChange} />);
    fireEvent.click(
      within(pane('March 2026')).getByRole('button', {name: /March 25, 2026/}),
    );
    onChange.mockClear();
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    // Named for what it means to someone finishing a form, not for what it
    // does internally: the value was already committed by the tap that chose
    // it, so this fires nothing of its own.
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('March 25, 2026');
  });

  it('Save closes even with no date chosen, committing nothing', () => {
    const onChange = vi.fn();
    withLayout(() => {
      render(
        <DateInput
          nativePicker="never"
          label="Ship date"
          onChange={onChange}
        />,
      );
      fireEvent.click(field());
      fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    });
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('has Save in the footer and no Today button', () => {
    renderAndOpen();
    expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();
    // "Today" moved the calendar to the current month WITHOUT selecting it,
    // which read as broken — the one thing the name promises is the thing it
    // did not do. Removed until it can be navigate-or-select on purpose.
    expect(screen.queryByRole('button', {name: 'Today'})).toBeNull();
  });

  it('marks the selection and today', () => {
    renderAndOpen();
    const march = within(pane('March 2026'));
    expect(
      march
        .getByRole('button', {name: /March 21, 2026/})
        .closest('[role="gridcell"]'),
    ).toHaveAttribute('aria-selected', 'true');
    expect(march.getByRole('button', {name: /March 15, 2026/})).toHaveAttribute(
      'aria-current',
      'date',
    );
  });

  it('leaves exactly one day per month tab-reachable', () => {
    renderAndOpen();
    const tabbable = within(pane('March 2026'))
      .getAllByRole('button')
      .filter(b => b.getAttribute('tabindex') === '0');
    expect(tabbable).toHaveLength(1);
    // The selected day, when the month holds one.
    expect(tabbable[0]).toHaveAttribute('data-date', '2026-03-21');
  });

  it('pages a month with the header arrows', () => {
    renderAndOpen();
    const header = () =>
      document.querySelector<HTMLElement>('[data-title="month-year"]')!;
    expect(header()).toHaveTextContent('March 2026');
    fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
    expect(header()).toHaveTextContent('April 2026');
    fireEvent.click(screen.getByRole('button', {name: 'Previous month'}));
    expect(header()).toHaveTextContent('March 2026');
  });

  it('under a finger: names the month at the tap and steps again from it mid-scroll', () => {
    renderAndOpen(
      <Controlled initial="2026-03-21" min="2026-01-01" max="2026-12-31" />,
    );
    const header = () =>
      document.querySelector<HTMLElement>('[data-title="month-year"]')!;
    fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
    expect(header()).toHaveTextContent('April 2026');
    fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
    expect(header()).toHaveTextContent('May 2026');
    // The window follows the target, so May's pane is mounted already.
    expect(pane('May 2026')).toBeInTheDocument();
  });

  it('pages the keyboard focus by month with PageUp/PageDown and by year with Shift, on every pointer', () => {
    renderAndOpen(
      <Controlled initial="2026-03-21" min="2025-01-01" max="2026-12-31" />,
    );
    const day = within(pane('March 2026')).getByRole('button', {
      name: /March 21, 2026/,
    });
    day.focus();
    // The native scroller follows the focus with a smooth scroll, which jsdom
    // does not run. The focus itself moves on every pointer.
    fireEvent.keyDown(day, {key: 'PageDown'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-04-21');
    fireEvent.keyDown(document.activeElement!, {key: 'PageUp', shiftKey: true});
    expect(document.activeElement).toHaveAttribute('data-date', '2025-04-21');
  });

  it('under a finger: only the month the pager shows takes a tab stop', () => {
    // The neighbouring months are mounted off-screen; Tab into one would
    // scroll the clipped viewport under the pager's track.
    renderAndOpen(
      <Controlled initial="2026-03-21" min="2025-01-01" max="2026-12-31" />,
    );
    const tabStops = () =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '[data-scroller="months"] [data-date]',
        ),
      ].filter(day => day.tabIndex === 0);
    expect(within(pane('April 2026')).queryAllByRole('button').length).toBe(42);
    expect(tabStops().map(day => day.dataset.date)).toEqual(['2026-03-21']);
    fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
    expect(tabStops().map(day => day.dataset.date)).toEqual(['2026-04-01']);
  });

  it('with a mouse: PageUp/PageDown take the title and the arrows with the focus', () => {
    // The native scroller drops every scroll report while a steered scroll
    // runs, its arrival included. So the month is reported with the focus
    // move itself.
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    renderAndOpen(
      <Controlled
        initial="2026-03-21"
        min="2025-01-01"
        max="2026-12-31"
        presentation="bottom-sheet"
      />,
    );
    const header = () =>
      document.querySelector<HTMLElement>('[data-title="month-year"]')!;
    const day = within(pane('March 2026')).getByRole('button', {
      name: /March 21, 2026/,
    });
    day.focus();
    fireEvent.keyDown(day, {key: 'PageDown'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-04-21');
    expect(header()).toHaveTextContent('April 2026');
    fireEvent.keyDown(document.activeElement!, {key: 'PageUp', shiftKey: true});
    expect(document.activeElement).toHaveAttribute('data-date', '2025-04-21');
    expect(header()).toHaveTextContent('April 2025');
  });

  it('under a finger: pages the keyboard focus by month with PageUp/PageDown and by year with Shift', () => {
    renderAndOpen(
      <Controlled initial="2026-03-21" min="2025-01-01" max="2026-12-31" />,
    );
    const header = () =>
      document.querySelector<HTMLElement>('[data-title="month-year"]')!;
    const day = within(pane('March 2026')).getByRole('button', {
      name: /March 21, 2026/,
    });
    day.focus();
    fireEvent.keyDown(day, {key: 'PageDown'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-04-21');
    expect(header()).toHaveTextContent('April 2026');
    fireEvent.keyDown(document.activeElement!, {key: 'PageUp', shiftKey: true});
    expect(document.activeElement).toHaveAttribute('data-date', '2025-04-21');
    expect(header()).toHaveTextContent('April 2025');
  });

  /**
   * A programmatic scroll must not report its own arrival as if the user had
   * scrolled there. Nothing needs the report — whatever asked for the scroll
   * already knows the month — and trusting it turns a steer into a cycle.
   *
   * The case that bit: a wheel commit steers this scroller while it is hidden
   * behind the wheels, and a hidden scroller does not reliably stay put. On
   * iOS the position is re-snapped when the panel becomes visible again,
   * firing a scroll just as the wheels close and reports start being trusted
   * again — so the month drifted on the way back to the calendar.
   */
  it('does not report a scroll it was told to make', async () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    await withLayout(async () => {
      render(
        <Controlled
          initial="2026-03-21"
          min="2026-01-01"
          max="2026-12-31"
          presentation="bottom-sheet"
        />,
      );
      fireEvent.click(field());
      const header = () =>
        document.querySelector<HTMLElement>('[data-title="month-year"]')!;
      const scroller = document.querySelector<HTMLElement>(
        '[data-scroller="months"]',
      )!;

      // An arrow steers it to April. The scroll that lands there is our own
      // doing, so whatever it reports must not move the month again.
      fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
      expect(header()).toHaveTextContent('April 2026');
      // Row 3 of a range starting in January is April: the month the steer
      // was aiming at, arriving.
      scroller.scrollLeft = 3 * SCROLLPORT_WIDTH;
      fireEvent.scroll(scroller);
      await frame();
      expect(header()).toHaveTextContent('April 2026');

      // A finger ends the steering: from here the months it passes are the
      // user's, and every one of them counts.
      // jsdom has no constructible TouchEvent, and a bare Event carries no
      // `touches` — which crashes the gesture hook that reads `touches[0]`.
      // That crash is the fake event's fault, not the hook's: a browser's
      // touchstart always has the list.
      const touchStart = new Event('touchstart', {bubbles: true});
      const point = {identifier: 1, clientX: 100, clientY: 100};
      Object.defineProperties(touchStart, {
        touches: {value: [point]},
        targetTouches: {value: [point]},
        changedTouches: {value: [point]},
      });
      scroller.dispatchEvent(touchStart);
      scroller.scrollLeft = 5 * SCROLLPORT_WIDTH;
      fireEvent.scroll(scroller);
      // The report is made from inside a rAF callback, so the state update
      // lands outside the act() that fireEvent wraps.
      await waitFor(() => expect(header()).toHaveTextContent('June 2026'));
    });
  });

  /**
   * An arrow with nowhere to go is hidden, not greyed. A disabled control
   * still says "this is a thing you could do", and at the edge of a range it
   * is not — there is no state the user can reach where it becomes
   * available, so a permanently greyed chevron just reads as broken.
   *
   * It keeps its box, though: `visibility: hidden` rather than unmounting,
   * so the remaining arrow does not slide sideways as an edge is reached.
   */
  it('hides an arrow at the end of the reachable range', () => {
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2026-03-01" max="2026-03-31" />,
    );
    // Queried by attribute, not by role: `visibility: hidden` is exactly what
    // strips an element of its accessible name, so a role query cannot see
    // these — which is the point of the assertion below.
    const arrow = (name: string) =>
      document.querySelector<HTMLElement>(
        `dialog[open] button[aria-label="${name}"]`,
      );
    for (const name of ['Previous month', 'Next month']) {
      // Still mounted, so the header cannot reflow...
      expect(arrow(name)).toBeInTheDocument();
      expect(arrow(name)).toHaveAttribute('aria-disabled', 'true');
      // ...but gone from the accessibility tree, and so unreachable.
      expect(screen.queryByRole('button', {name})).toBeNull();
    }
  });

  it('moves focus to the other arrow when the focused arrow reaches the end of the range and hides', () => {
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2026-02-01" max="2026-04-30" />,
    );
    const previous = screen.getByRole('button', {name: 'Previous month'});
    act(() => previous.focus());
    fireEvent.click(previous);
    // February is the first month: the arrow hides, and focus stays in the
    // sheet, on the other arrow.
    expect(screen.getByRole('button', {name: 'Next month'})).toHaveFocus();

    const next = screen.getByRole('button', {name: 'Next month'});
    fireEvent.click(next);
    fireEvent.click(next);
    // April is the last month.
    expect(screen.getByRole('button', {name: 'Previous month'})).toHaveFocus();
  });

  it('moves focus to the other arrow when a swipe reaches the end of the range while an arrow holds focus', async () => {
    // This swipe scrolls the native scroller, which a fine primary pointer
    // gets. Under a primary finger the calendar is MonthPager. It reports a
    // settled month to the same callback.
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    await withLayout(async () => {
      render(
        <Controlled
          initial="2026-03-10"
          min="2026-01-01"
          max="2026-04-30"
          presentation="bottom-sheet"
        />,
      );
      fireEvent.click(field());
      const previous = screen.getByRole('button', {name: 'Previous month'});
      act(() => previous.focus());
      fireEvent.click(previous);
      // February: the arrow is still shown, and keeps focus.
      expect(
        screen.getByRole('button', {name: 'Previous month'}),
      ).toHaveFocus();
      const scroller = document.querySelector<HTMLElement>(
        '[data-scroller="months"]',
      )!;
      // A finger takes the scroller from the steer, then swipes to January,
      // the first month: Previous month hides.
      const touchStart = new Event('touchstart', {bubbles: true});
      const point = {identifier: 1, clientX: 100, clientY: 100};
      Object.defineProperties(touchStart, {
        touches: {value: [point]},
        targetTouches: {value: [point]},
        changedTouches: {value: [point]},
      });
      scroller.dispatchEvent(touchStart);
      scroller.scrollLeft = 0;
      fireEvent.scroll(scroller);
      await waitFor(() =>
        expect(screen.getByRole('button', {name: 'Next month'})).toHaveFocus(),
      );
    });
  });

  it('shows both arrows when there is somewhere to go in each direction', () => {
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2026-01-01" max="2026-12-31" />,
    );
    expect(
      screen.getByRole('button', {name: 'Previous month'}),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {name: 'Next month'}),
    ).toBeInTheDocument();
  });

  it('does not change the selection when paging', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled initial="2026-03-21" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', {name: 'Next month'}));
    // Navigating is not selecting — the mistake the old Today button made.
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('March 21, 2026');
  });

  it('disables days outside min/max and refuses to commit them', () => {
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled
        initial="2026-03-10"
        min="2026-03-05"
        max="2026-03-20"
        onChange={onChange}
      />,
    );
    const outOfRange = within(pane('March 2026')).getByRole('button', {
      name: /March 25, 2026/,
    });
    expect(outOfRange).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(outOfRange);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('honors custom date constraints', () => {
    renderAndOpen(
      <Controlled
        initial="2026-03-10"
        dateConstraints={[date => date.getDay() !== 0]}
      />,
    );
    // 2026-03-01 is a Sunday.
    expect(
      within(pane('March 2026')).getByRole('button', {name: /March 1, 2026/}),
    ).toHaveAttribute('aria-disabled', 'true');
  });

  /**
   * Spill days, the way the desktop calendar has them.
   *
   * These were left out at first, on the theory that a horizontal scroller
   * would show the same date twice — greyed at the foot of one pane and
   * again at the head of the next. Measured, that cannot happen: both panes
   * are exactly the scrollport wide and share one 7-column grid, so a given
   * weekday column is only ever visible in ONE pane at a time, and a date
   * always sits in its weekday's column. Swept across a full pane boundary
   * in 10% steps — 42 dates on screen throughout, zero duplicated.
   */
  it('renders adjacent-month days, muted, like the desktop calendar', () => {
    renderAndOpen();
    const march = within(pane('March 2026'));
    // Every cell in the 6x7 grid is now a real day.
    expect(march.getAllByRole('gridcell')).toHaveLength(42);
    expect(march.getAllByRole('button')).toHaveLength(42);
    // March 2026 begins on a Sunday, so it spills only forwards.
    expect(
      march.getByRole('button', {name: /April 1, 2026/}),
    ).toBeInTheDocument();
  });

  it('spills backwards too, on a month that does not start the week', () => {
    renderAndOpen(
      <Controlled initial="2026-04-15" min="2026-01-01" max="2026-12-31" />,
    );
    const april = within(pane('April 2026'));
    // April 2026 starts on a Wednesday: the first row opens with late March.
    expect(
      april.getByRole('button', {name: /March 29, 2026/}),
    ).toBeInTheDocument();
    expect(april.getAllByRole('button')).toHaveLength(42);
  });

  /**
   * A spilled day is shown, not offered.
   *
   * It was pickable at first, on the reasoning that a date you can see is a
   * date you should be able to tap. The desktop calendar disagrees — it makes
   * its own outside days unselectable — and on a pane that IS the month, so
   * does the interaction: committing April 1 from March's pane would move the
   * calendar out from under the thumb that just tapped it. The swipe and the
   * arrows say "next month" without that ambiguity.
   */
  it('does not commit an adjacent-month day', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled initial="2026-03-21" onChange={onChange} />);
    const april1 = within(pane('March 2026')).getByRole('button', {
      name: /April 1, 2026/,
    });
    expect(april1).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(april1);
    expect(onChange).not.toHaveBeenCalled();
  });

  /**
   * Being outside is enough on its own — a spill day inside the allowed range
   * is still not a choice. Worth its own case because `isDateDisabled` says
   * nothing about April 1 here, so only the outside test can be what disables
   * it.
   */
  it('disables a spilled day the range would otherwise allow', () => {
    renderAndOpen(
      <Controlled initial="2026-03-21" min="2026-01-01" max="2026-12-31" />,
    );
    const march = within(pane('March 2026'));
    // In range, and in its own pane it is perfectly pickable.
    expect(
      within(pane('April 2026')).getByRole('button', {name: /April 1, 2026/}),
    ).not.toHaveAttribute('aria-disabled');
    // Borrowed by March, it is not.
    expect(march.getByRole('button', {name: /April 1, 2026/})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  /**
   * The selection and today's ring belong to the month that owns the date.
   * Calendar guards both on `!isOutside`; without the same guard a date would
   * wear its puck twice, once in its own pane and once in the neighbour that
   * only borrows it.
   */
  it('leaves the puck and the today ring with the month that owns the day', () => {
    renderAndOpen(
      <Controlled initial="2026-04-01" min="2026-01-01" max="2026-12-31" />,
    );
    const spilled = within(pane('March 2026')).getByRole('button', {
      name: /April 1, 2026/,
    });
    const owned = within(pane('April 2026')).getByRole('button', {
      name: /April 1, 2026/,
    });
    // Same date, same label — and only one of them is dressed as selected.
    expect(owned.className).not.toBe(spilled.className);
    expect(
      within(pane('April 2026')).getAllByRole('gridcell', {selected: true}),
    ).toHaveLength(1);
    expect(
      within(pane('March 2026')).queryAllByRole('gridcell', {selected: true}),
    ).toHaveLength(0);
  });

  /**
   * A date shown in two panes must not be two tab stops — the pane that owns
   * it, and the neighbour that merely spills it. That holds because
   * `tabbableISO` is resolved per pane and only names dates in that pane's
   * own month, so it is worth pinning: the case below is the one that would
   * break if it ever became global, since April 1 is both the selection and
   * a spill day in March's pane.
   */
  const tabbableIn = (label: string) =>
    within(pane(label))
      .getAllByRole('button')
      .filter(b => b.getAttribute('tabindex') === '0')
      .map(b => b.getAttribute('aria-label'));

  it('under a finger: gives a spilled date no tab stop, and the off-screen month none at all', () => {
    renderAndOpen(
      <Controlled initial="2026-04-01" min="2026-01-01" max="2026-12-31" />,
    );
    // April owns the date, so its stop is the date itself. March, mounted
    // off-screen beside it, takes none: only the shown month has a tab stop.
    expect(tabbableIn('April 2026')).toHaveLength(1);
    expect(tabbableIn('April 2026')[0]).toMatch(/April 1, 2026/);
    expect(tabbableIn('March 2026')).toHaveLength(0);
  });

  it('with a mouse: gives a spilled date no tab stop in the pane that borrows it', () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    renderAndOpen(
      <Controlled
        initial="2026-04-01"
        min="2026-01-01"
        max="2026-12-31"
        presentation="bottom-sheet"
      />,
    );
    // The native scroller keeps one stop in every pane. March shows the same
    // date, but its stop falls back to a March date, never a day it does not
    // own.
    expect(tabbableIn('April 2026')).toHaveLength(1);
    expect(tabbableIn('April 2026')[0]).toMatch(/April 1, 2026/);
    expect(tabbableIn('March 2026')).toHaveLength(1);
    expect(tabbableIn('March 2026')[0]).toMatch(/March/);
  });

  const weekdayNames = () =>
    [...weekdayRow().children].map(c => c.textContent?.trim());

  /**
   * The sheet labels its columns with the names Calendar's header uses, so a
   * locale reads the same in both pickers.
   *
   * Exact equality, not `toHaveTextContent`: that matches substrings, so it
   * passes against "Sun" while asserting "Su".
   */
  it('labels the columns with three-letter weekday names', () => {
    renderAndOpen();
    expect(weekdayNames()).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]);
  });

  it.each([
    ['fr-FR', ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']],
    ['pt-PT', ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']],
    ['pl-PL', ['nie', 'pon', 'wto', 'śro', 'czw', 'pią', 'sob']],
    ['id-ID', ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']],
  ])(
    'labels the columns in %s with the same names as the Calendar header',
    (locale, names) => {
      renderAndOpen(
        <InternationalizationProvider locale={locale}>
          <Controlled initial="2026-03-21" />
        </InternationalizationProvider>,
      );
      expect(weekdayNames()).toEqual(names);
    },
  );

  it('keeps seven aligned columns when repeated narrow names rotate in an open sheet', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const ui = (weekStartsOn: 0 | 1) => (
        <InternationalizationProvider locale="sw-KE">
          <Controlled initial="2026-03-21" weekStartsOn={weekStartsOn} />
        </InternationalizationProvider>
      );
      withLayout(() => {
        const {rerender} = render(ui(0));
        fireEvent.click(field());
        expect(weekdayNames()).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
        rerender(ui(1));
      });
      expect(weekdayNames()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
      expect(
        errors.mock.calls.some(call => String(call[0]).includes('same key')),
      ).toBe(false);
    } finally {
      errors.mockRestore();
    }
  });

  it('rotates the weekday header with weekStartsOn', () => {
    renderAndOpen(<Controlled initial="2026-03-21" weekStartsOn={1} />);
    expect(weekdayNames()).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);
  });

  it('accepts weekStartsOn as a day name, like Calendar and DateInput', () => {
    renderAndOpen(<Controlled initial="2026-03-21" weekStartsOn="sat" />);
    expect(weekdayNames()[0]).toBe('Sat');
    // The columns rotate with the header, or the grid would be mislabelled.
    expect(
      within(pane('March 2026'))
        .getAllByRole('button')[0]
        .getAttribute('aria-label'),
    ).toMatch(/February 28, 2026|March/);
  });

  it('moves keyboard focus by date, across the month boundary', () => {
    renderAndOpen(<Controlled initial="2026-03-31" />);
    const last = within(pane('March 2026')).getByRole('button', {
      name: /March 31, 2026/,
    });
    last.focus();
    fireEvent.keyDown(last, {key: 'ArrowRight'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-04-01');
    // The real April 1, not its dimmed spill copy at the foot of the March
    // pane (which is disabled and selects nothing).
    expect(pane('April 2026')).toContainElement(
      document.activeElement as HTMLElement,
    );
    expect(document.activeElement).not.toHaveAttribute('aria-disabled');
  });

  it('follows the reading direction under RTL: ArrowLeft moves to the next day', () => {
    renderAndOpen(
      <InternationalizationProvider locale="en-US" dir="rtl">
        <Controlled initial="2026-03-10" />
      </InternationalizationProvider>,
    );
    const day = within(pane('March 2026')).getByRole('button', {
      name: /March 10, 2026/,
    });
    day.focus();
    fireEvent.keyDown(day, {key: 'ArrowLeft'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-03-11');
    fireEvent.keyDown(document.activeElement!, {key: 'ArrowRight'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-03-10');
  });

  it('moves a week at a time with the vertical arrows', () => {
    renderAndOpen(<Controlled initial="2026-03-10" />);
    const day = within(pane('March 2026')).getByRole('button', {
      name: /March 10, 2026/,
    });
    day.focus();
    fireEvent.keyDown(day, {key: 'ArrowDown'});
    expect(document.activeElement).toHaveAttribute('data-date', '2026-03-17');
  });
});

// ---------------------------------------------------------------------------
// Resting between two months — the iOS snap failure
// ---------------------------------------------------------------------------

/**
 * `scroll-snap-type: mandatory` is supposed to make all of this unnecessary,
 * and on a static list it does. This list is virtualized: seven panes exist
 * out of twelve hundred, and THE PANES ARE THE SNAP AREAS — so every month
 * the finger crosses mounts one and unmounts another, mid-fling.
 *
 * iOS scrolls off the main thread. It picks a landing place from the snap
 * points it knows about at the time, and a React re-render that lands after
 * that decision moves them; the scroller comes to rest where no snap point
 * exists any more and nothing re-snaps it. Reported from a device as the
 * calendar sitting between two months with the weekday header still square —
 * which is exactly the shape of it: the grid is not skewed, the scrollport is
 * parked a couple of columns into a pane, so the left of March and the right
 * of April are on screen under one Sun-to-Sat header.
 *
 * Chrome never shows it, because it snaps again after the mutation. jsdom
 * implements no snapping at all, which makes it a fine place to test the
 * correction: the scroller can simply be PUT at a bad offset, exactly as iOS
 * leaves it, and the settle has to fix it.
 */
describe('DateInput — a rest position between two months', () => {
  /** The row March 2026 occupies in a range that opens in January 2024. */
  const MARCH_2026_ROW = 26;
  const FIVE_YEARS = {min: '2024-01-01', max: '2028-12-31'} as const;

  /** A touchstart carrying the list a real one always has. */
  const touchEvent = (type: string) => {
    const event = new Event(type, {bubbles: true});
    const point = {identifier: 1, clientX: 100, clientY: 100};
    Object.defineProperties(event, {
      touches: {value: type === 'touchend' ? [] : [point]},
      targetTouches: {value: type === 'touchend' ? [] : [point]},
      changedTouches: {value: [point]},
    });
    return event;
  };

  /** Drag, release, and let the quiet period elapse. */
  const swipeTo = async (scroller: HTMLElement, offset: number) => {
    scroller.dispatchEvent(touchEvent('touchstart'));
    scroller.scrollLeft = offset;
    fireEvent.scroll(scroller);
    scroller.dispatchEvent(touchEvent('touchend'));
  };

  // Rest positions between two months are the native scroller's; under a
  // primary finger the calendar is MonthPager, which rests only on a month.
  const openCalendar = () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    render(
      <Controlled
        initial="2026-03-21"
        {...FIVE_YEARS}
        presentation="bottom-sheet"
      />,
    );
    fireEvent.click(screen.getByLabelText('Event date'));
    const scroller = document.querySelector<HTMLElement>(
      '[data-scroller="months"]',
    )!;
    const scrollTo = vi.mocked(Element.prototype.scrollTo);
    scrollTo.mockClear();
    return {scroller, scrollTo};
  };

  it('puts the calendar back on a pane once the swipe is over', async () => {
    await withLayout(async () => {
      const {scroller, scrollTo} = openCalendar();
      // Two columns in — what the device screenshot showed.
      const stray = Math.round((SCROLLPORT_WIDTH * 2) / 7);
      await swipeTo(scroller, MARCH_2026_ROW * SCROLLPORT_WIDTH + stray);

      await waitFor(() =>
        expect(scrollTo).toHaveBeenCalledWith(
          expect.objectContaining({left: MARCH_2026_ROW * SCROLLPORT_WIDTH}),
        ),
      );
    });
  });

  it('goes to the nearer pane, not back the way it came', async () => {
    await withLayout(async () => {
      const {scroller, scrollTo} = openCalendar();
      // Three quarters of the way to April: April is the honest answer, and a
      // correction that always rounded down would drag the user backwards.
      await swipeTo(
        scroller,
        MARCH_2026_ROW * SCROLLPORT_WIDTH + SCROLLPORT_WIDTH * 0.75,
      );

      await waitFor(() =>
        expect(scrollTo).toHaveBeenCalledWith(
          expect.objectContaining({
            left: (MARCH_2026_ROW + 1) * SCROLLPORT_WIDTH,
          }),
        ),
      );
    });
  });

  /**
   * A scroller the browser snapped for itself must be left alone. Correcting
   * it anyway would mean every swipe on Chrome — where snapping works — ended
   * with a second, pointless scroll.
   */
  it('leaves a scroller that snapped properly alone', async () => {
    await withLayout(async () => {
      const {scroller, scrollTo} = openCalendar();
      await swipeTo(scroller, (MARCH_2026_ROW + 2) * SCROLLPORT_WIDTH);

      // Long enough that the settle has certainly run.
      await new Promise(resolve => setTimeout(resolve, SCROLL_QUIET_MS * 2));
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  /**
   * Sub-pixel drift is the browser's own rounding on a fractional viewport,
   * not a failed snap. Correcting it would fire a scroll after every gesture
   * on any device whose width is not a whole number of pixels.
   */
  it('ignores sub-pixel drift', async () => {
    await withLayout(async () => {
      const {scroller, scrollTo} = openCalendar();
      await swipeTo(scroller, MARCH_2026_ROW * SCROLLPORT_WIDTH + 0.4);

      await new Promise(resolve => setTimeout(resolve, SCROLL_QUIET_MS * 2));
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  /**
   * The correction waits for the finger. Firing it mid-drag would fight the
   * hand that is still moving the scroller — the same mistake that made the
   * wheels climb a month at a time on iOS, and the reason `useScrollSettle`
   * waits for a release rather than for quiet alone.
   */
  it('does not correct while the finger is still down', async () => {
    await withLayout(async () => {
      const {scroller, scrollTo} = openCalendar();
      scroller.dispatchEvent(touchEvent('touchstart'));
      scroller.scrollLeft = MARCH_2026_ROW * SCROLLPORT_WIDTH + 120;
      fireEvent.scroll(scroller);

      await new Promise(resolve => setTimeout(resolve, SCROLL_QUIET_MS * 2));
      expect(scrollTo).not.toHaveBeenCalled();

      // And on release it does the correction it was holding back.
      scroller.dispatchEvent(touchEvent('touchend'));
      await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    });
  });

  /**
   * The one that actually reverses a swipe, and the reason the correction
   * re-checks stillness rather than trusting the quiet period.
   *
   * iOS runs its own snap animation for ~150-300ms after the finger lifts,
   * and fires scroll events irregularly while it does — a gap longer than the
   * quiet period is routine in the slow tail. The settle lands mid-animation,
   * reads an offset still travelling toward April, rounds THAT to the nearest
   * pane (still March, since the animation is not yet halfway), and drags the
   * calendar back where it came from. Swipe forward, get pulled backward.
   *
   * Simulated by moving the scroller between the two samples, which is what
   * an animation in flight looks like from here.
   */
  it('does not correct a scroller that is still travelling', async () => {
    await withLayout(async () => {
      const {scroller, scrollTo} = openCalendar();
      // A quarter of the way to April, and still going.
      let offset = MARCH_2026_ROW * SCROLLPORT_WIDTH + SCROLLPORT_WIDTH * 0.25;
      Object.defineProperty(scroller, 'scrollLeft', {
        configurable: true,
        get: () => {
          // Every read advances it, the way an in-flight animation does.
          offset += 8;
          return offset;
        },
        set: (value: number) => {
          offset = value;
        },
      });

      await swipeTo(scroller, offset);
      await new Promise(resolve => setTimeout(resolve, SCROLL_QUIET_MS * 3));
      // Nothing. Correcting here would have sent it back to March, undoing a
      // swipe the browser was already completing.
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// Month / year wheels
// ---------------------------------------------------------------------------

describe('DateInput — month/year wheels', () => {
  /**
   * The header title. Queried by attribute rather than by role and accessible
   * name: every role query in here walks a tree of ~150 elements and computes
   * a name for each, which dominates the runtime of these tests.
   */
  const title = () =>
    document.querySelector<HTMLElement>('[data-title="month-year"]')!;

  const openWheels = () => fireEvent.click(title());

  /** The swap panel holding the calendar, or the one holding the wheels. */
  const panel = (which: 'calendar' | 'wheels') =>
    document.querySelector(`[data-panel="${which}"]`)!;

  const ONE_YEAR = {min: '2026-01-01', max: '2026-12-31'} as const;
  const FIVE_YEARS = {min: '2024-01-01', max: '2028-12-31'} as const;

  it('the header title opens them, and says so', () => {
    renderAndOpen();
    expect(title()).toHaveAttribute('aria-expanded', 'false');
    expect(panel('wheels')).toHaveAttribute('inert');
    expect(panel('calendar')).not.toHaveAttribute('inert');
    openWheels();
    expect(title()).toHaveAttribute('aria-expanded', 'true');
    expect(panel('wheels')).not.toHaveAttribute('inert');
    expect(panel('calendar')).toHaveAttribute('inert');
    expect(screen.getByRole('listbox', {name: 'Month'})).toBeInTheDocument();
    expect(screen.getByRole('listbox', {name: 'Year'})).toBeInTheDocument();
  });

  /**
   * The arrows step the calendar, and the calendar is not on screen. They
   * keep their layout box rather than unmounting: they are the tallest thing
   * in the header on a coarse pointer (44px against the title's 36), so
   * dropping them would shorten it and shift the sheet mid-cross-fade.
   */
  it('hides the month arrows while the wheels are up', () => {
    renderAndOpen();
    const arrows = document.querySelector<HTMLElement>(
      '[data-arrows="months"]',
    )!;
    expect(arrows).not.toHaveAttribute('inert');

    openWheels();
    expect(arrows).toHaveAttribute('inert');
    // Still in the layout, so the header cannot change height.
    expect(arrows).toBeInTheDocument();

    fireEvent.click(title());
    expect(arrows).not.toHaveAttribute('inert');
  });

  it('offers twelve months, with the current one selected', () => {
    renderAndOpen();
    openWheels();
    const options = within(
      screen.getByRole('listbox', {name: 'Month'}),
    ).getAllByRole('option');
    expect(options).toHaveLength(12);
    expect(options[2]).toHaveTextContent('March');
    expect(options[2]).toHaveAttribute('aria-selected', 'true');
  });

  it('tapping a wheel row moves the calendar to that month', () => {
    renderAndOpen(<Controlled initial="2026-03-21" {...ONE_YEAR} />);
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText(
        'September',
      ),
    );
    expect(title()).toHaveTextContent('September 2026');
  });

  it('under a finger: moves the hidden calendar to the wheels\u2019 month without an echo', () => {
    withLayout(() => {
      render(<Controlled initial="2026-03-21" {...FIVE_YEARS} />);
      fireEvent.click(field());
      openWheels();
      fireEvent.click(
        within(screen.getByRole('listbox', {name: 'Month'})).getByText(
          'January',
        ),
      );
      expect(title()).toHaveTextContent('January 2026');
      fireEvent.click(title());
      expect(title()).toHaveTextContent('January 2026');
      expect(pane('January 2026')).toBeInTheDocument();
    });
  });

  /**
   * A wheel commit steers the hidden calendar, and the calendar reports the
   * month it lands on. Taking that report back while the wheels are open
   * closes a cycle: commit -> echo -> the echo moves the wheel's selected row
   * -> the wheel is repositioned -> that scroll reads as another commit.
   *
   * Whether it converges comes down to how precisely a browser says
   * "scrolling stopped". Chrome has `scrollend` and settles at once; iOS
   * below Safari 26 has none, and its momentum runs on after the finger
   * lifts, so each lap committed the next month along and the month climbed
   * on its own — reported from a device, invisible in Chrome.
   *
   * Driven here through the calendar's real scroll listener, which needs a
   * measured scrollport (`withLayout`) and a `scrollLeft` far enough to land
   * on another pane, then a frame for the rAF throttle. No timing assumptions:
   * the echo either reaches the month or it does not.
   */
  it('ignores the calendar echo while the wheels are steering it', async () => {
    await withLayout(async () => {
      render(<Controlled initial="2026-03-21" {...FIVE_YEARS} />);
      fireEvent.click(field());
      openWheels();
      fireEvent.click(
        within(screen.getByRole('listbox', {name: 'Month'})).getByText(
          'January',
        ),
      );
      expect(title()).toHaveTextContent('January 2026');

      // The calendar, scrolling to January behind the wheels, reports each
      // month it passes. None of it may move the month the wheels just set.
      const scroller = document.querySelector<HTMLElement>(
        '[data-scroller="months"]',
      )!;
      for (const row of [5, 6, 7, 8]) {
        scroller.scrollLeft = row * SCROLLPORT_WIDTH;
        fireEvent.scroll(scroller);
        await frame();
      }
      expect(title()).toHaveTextContent('January 2026');
    });
    // The other direction — the calendar reporting its month when it IS the
    // surface — is what every test in the calendar-surface block above
    // depends on, so it is covered rather than restated here.
  });

  /**
   * The reveal case, which is the one that was reported from a device.
   *
   * A wheel commit steers the calendar while it is hidden behind the wheels,
   * and `visibility: hidden` keeps the layout box but does not guarantee the
   * scroll position survives: iOS re-snaps the scroller when it becomes
   * visible again, and not necessarily onto the pane it was put on. That
   * fires a scroll exactly as the wheels close and reports start being
   * trusted again — so the month drifted on the way back to the dates.
   *
   * Simulated here by moving the hidden scroller somewhere it was never sent,
   * which is what the re-snap amounts to.
   */
  it('holds the month when the hidden calendar is re-snapped on reveal', async () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    await withLayout(async () => {
      render(
        <Controlled
          initial="2026-03-21"
          {...FIVE_YEARS}
          presentation="bottom-sheet"
        />,
      );
      fireEvent.click(field());
      openWheels();
      fireEvent.click(
        within(screen.getByRole('listbox', {name: 'Month'})).getByText(
          'January',
        ),
      );
      expect(title()).toHaveTextContent('January 2026');

      // iOS moves the hidden scroller off the pane it was steered to.
      const scroller = document.querySelector<HTMLElement>(
        '[data-scroller="months"]',
      )!;
      scroller.scrollLeft += 4 * SCROLLPORT_WIDTH;

      // Back to the dates. Two things have to hold: the stray position must
      // not become the month, and the calendar must be put back on the pane
      // the month names — or the header would say January over a different
      // month's grid.
      const scrollTo = vi.mocked(Element.prototype.scrollTo);
      scrollTo.mockClear();
      fireEvent.click(title());
      fireEvent.scroll(scroller);
      await frame();
      await frame();
      expect(title()).toHaveTextContent('January 2026');

      // January 2026 is row 24 of a range that starts in January 2024.
      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({left: 24 * SCROLLPORT_WIDTH}),
      );
    });
  });

  /**
   * The wheels are a detour to reach a far month, not a mode. Reopening into
   * them would answer a question the user has not asked yet, and hide the
   * dates they came back for behind another tap.
   */
  it('always reopens on the calendar, whatever was showing last time', () => {
    renderAndOpen();
    openWheels();
    expect(title()).toHaveAttribute('aria-expanded', 'true');

    // Dismissed from the wheels, where Done is deliberately not offered —
    // the handle, the scrim and Escape are the ways out.
    fireEvent.keyDown(document.querySelector('dialog[open]')!, {key: 'Escape'});
    expect(field()).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(field());
    expect(title()).toHaveAttribute('aria-expanded', 'false');
    expect(panel('calendar')).not.toHaveAttribute('inert');
    expect(panel('wheels')).toHaveAttribute('inert');
  });

  it('the year wheel keeps the month', () => {
    renderAndOpen(<Controlled initial="2026-03-21" {...FIVE_YEARS} />);
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Year'})).getByText('2025'),
    );
    expect(title()).toHaveTextContent('March 2025');
  });

  /**
   * UIDatePicker's inline calendar: turning the month or year wheel changes
   * the date, keeping its day (datePicker.calendar.monthYearWheels
   * .changesDate), clamped to the month and the bounds.
   */
  it('with a mouse the scrolling wheels move only the calendar, not the date', () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled
        initial="2026-03-21"
        {...ONE_YEAR}
        presentation="bottom-sheet"
        onChange={onChange}
      />,
    );
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText('May'),
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('March 21, 2026');
  });

  it('under a finger: keeps a date a custom constraint refuses, while the calendar moves', () => {
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled
        initial="2026-03-21"
        {...ONE_YEAR}
        // May 21, 2026 is refused; the wheels must not choose it.
        dateConstraints={[
          date => !(date.getMonth() === 4 && date.getDate() === 21),
        ]}
        onChange={onChange}
      />,
    );
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText('May'),
    );
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('March 21, 2026');
    expect(title()).toHaveTextContent('May 2026');
  });

  it('under a finger: moves the chosen date with the wheels, keeping its day', () => {
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled initial="2026-03-21" {...ONE_YEAR} onChange={onChange} />,
    );
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText('May'),
    );
    expect(onChange).toHaveBeenLastCalledWith('2026-05-21');
    expect(field()).toHaveValue('May 21, 2026');
  });

  it('under a finger: a date the wheels move runs changeAction after onChange, shows at once, and is busy (family:input-fields FR6)', async () => {
    const calls: string[] = [];
    let resolve: () => void = () => {};
    const changeAction = vi.fn(async (value: string | undefined) => {
      calls.push(`changeAction ${value}`);
      return new Promise<void>(done => {
        resolve = done;
      });
    });
    renderAndOpen(
      <DateInput
        nativePicker="never"
        label="Ship date"
        value="2026-03-21"
        {...ONE_YEAR}
        onChange={value => calls.push(`onChange ${value}`)}
        changeAction={changeAction}
      />,
    );
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText('May'),
    );
    await waitFor(() => {
      expect(calls).toEqual(['onChange 2026-05-21', 'changeAction 2026-05-21']);
    });
    // Optimistic: the moved date shows while the Action runs, the field busy.
    expect(field()).toHaveValue('May 21, 2026');
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    await act(async () => {
      resolve();
    });
  });

  it('under a finger: clamps a day the new month lacks to its last day', () => {
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled initial="2026-03-31" {...ONE_YEAR} onChange={onChange} />,
    );
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText('April'),
    );
    expect(onChange).toHaveBeenLastCalledWith('2026-04-30');
  });

  it('under a finger: takes a year change past the range on to its nearest reachable month, date and month wheel too', async () => {
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled
        initial="2026-03-21"
        min="2025-06-01"
        max="2026-12-31"
        onChange={onChange}
      />,
    );
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Year'})).getByText('2025'),
    );
    // March 2025 is before the range: June 2025, the first reachable month.
    expect(title()).toHaveTextContent('June 2025');
    expect(onChange).toHaveBeenLastCalledWith('2025-06-21');
    const months = screen.getByRole('listbox', {name: 'Month'});
    await waitFor(() =>
      expect(
        document.getElementById(months.getAttribute('aria-activedescendant')!),
      ).toHaveTextContent('June'),
    );
  });

  it('under a finger: opening the wheels on a date outside the range changes nothing until a wheel moves', () => {
    // An untouched value is never changed by opening: the wheels show the
    // calendar's month, inside the range, and nothing commits.
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled
        initial="2025-12-15"
        min="2026-01-01"
        max="2026-12-31"
        onChange={onChange}
      />,
    );
    openWheels();
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('December 15, 2025');
  });

  it('only moves the calendar when no date is chosen', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled {...ONE_YEAR} onChange={onChange} />);
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Month'})).getByText('May'),
    );
    expect(title()).toHaveTextContent('May 2026');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is a single tab stop driven by the arrow keys', () => {
    renderAndOpen();
    openWheels();
    const months = screen.getByRole('listbox', {name: 'Month'});
    expect(months).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(months, {key: 'ArrowDown'});
    expect(title()).toHaveTextContent('April 2026');
    fireEvent.keyDown(months, {key: 'ArrowUp'});
    expect(title()).toHaveTextContent('March 2026');
  });

  it('will not commit a row outside min/max', () => {
    renderAndOpen(<Controlled initial="2026-03-10" />);
    openWheels();
    const december = within(screen.getByRole('listbox', {name: 'Month'}))
      .getByText('December')
      .closest('[role="option"]')!;
    expect(december).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(december);
    expect(title()).toHaveTextContent('March 2026');
  });

  it('bounds the year wheel to the reachable range', () => {
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2025-01-01" max="2027-12-31" />,
    );
    openWheels();
    expect(
      within(screen.getByRole('listbox', {name: 'Year'}))
        .getAllByRole('option')
        .map(o => o.textContent),
    ).toEqual(['2025', '2026', '2027']);
  });

  it('the title is what closes them again', () => {
    renderAndOpen();
    openWheels();
    expect(title()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(title());
    expect(title()).toHaveAttribute('aria-expanded', 'false');
    expect(panel('wheels')).toHaveAttribute('inert');
  });

  it('Reset empties the field and brings the calendar home', () => {
    const onChange = vi.fn();
    // Today is 15 March 2026 in these tests; open on a month away from it.
    renderAndOpen(
      <Controlled
        initial="2026-08-21"
        onChange={onChange}
        min="2026-01-01"
        max="2026-12-31"
      />,
    );
    expect(title()).toHaveTextContent('August 2026');

    fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
    expect(onChange).toHaveBeenCalledWith(undefined);
    expect(field()).toHaveValue('');
    // Clearing the date and leaving the calendar on the month of the date you
    // just cleared is a half-finished action.
    expect(title()).toHaveTextContent('March 2026');
    // And it does not dismiss — the sheet is still there to pick again.
    expect(field()).toHaveAttribute('aria-expanded', 'true');
  });

  /**
   * "If possible" is the whole subtlety. A range can exclude the current
   * month entirely — a booking window that opens next quarter — and there is
   * then no honest month to go to. Clamping would land on the nearest edge
   * and present a different month as though it were today's, so the move is
   * skipped and the calendar stays put. The value clears either way.
   */
  it('clears without moving when the current month is out of range', () => {
    const onChange = vi.fn();
    renderAndOpen(
      <Controlled
        initial="2027-05-10"
        onChange={onChange}
        min="2027-01-01"
        max="2027-12-31"
      />,
    );
    expect(title()).toHaveTextContent('May 2027');

    fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
    expect(onChange).toHaveBeenCalledWith(undefined);
    expect(field()).toHaveValue('');
    expect(title()).toHaveTextContent('May 2027');
  });

  it('offers Reset only on the calendar, in the header corner', () => {
    renderAndOpen();
    const reset = screen.getByRole('button', {name: 'Reset'});
    // The trailing-most thing in the header, past the arrows — not the
    // footer, which is Save's alone.
    const header = reset.closest('[data-action="reset"]')!.parentElement!;
    expect(header.querySelector('[data-title="month-year"]')).not.toBeNull();
    expect(header.lastElementChild).toHaveAttribute('data-action', 'reset');

    openWheels();
    // The wheels choose a month; there is no date there to clear.
    expect(screen.queryByRole('button', {name: 'Reset'})).toBeNull();
    // Hidden, not unmounted, so the header cannot change height mid-swap.
    expect(
      document.querySelector('dialog[open] [data-action="reset"]'),
    ).toHaveAttribute('inert');
  });

  it('Save closes the whole picker; Done only leaves the wheels', () => {
    // Two finishes, deliberately different: Save ends the task, Done ends a
    // step. They never appear together — each belongs to the surface it is
    // shown on — so neither has to carry two meanings by position.
    renderAndOpen();
    openWheels();
    fireEvent.click(screen.getByRole('button', {name: 'Done'}));
    // Back on the calendar, still open.
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(title()).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });

  /**
   * The two actions share one grid cell and take turns, so the footer is one
   * button tall whichever is showing and the sheet never changes height
   * mid-swap. `inert` is what keeps the hidden one out of the accessibility
   * tree, rather than merely out of sight.
   */
  /**
   * `inert` disables everything INSIDE it, so an inert ancestor is enough to
   * kill a button that looks perfectly fine on its own.
   *
   * This is not hypothetical. The footer kept an `inert` from an earlier
   * version where it was hidden wholesale on the wheels; once the wheels grew
   * their own Done button inside that same footer, the button rendered,
   * looked right, passed every attribute assertion — and did nothing when
   * tapped.
   *
   * Nothing above caught it: `inert` has no behavioural effect in jsdom, so
   * role queries still found the button, and the cell's own attribute was
   * correct. The only honest check is to walk the ancestors, which is what
   * this does.
   */
  it('leaves no inert ancestor over whichever action is showing', () => {
    const inertAncestorsOf = (label: string) => {
      const el = [...document.querySelectorAll('dialog[open] button')].find(
        b => b.textContent?.trim() === label,
      )!;
      const blocking: string[] = [];
      // Start above the button's own cell, which is legitimately inert for
      // the action that is currently hidden.
      let node = el.parentElement?.parentElement ?? null;
      while (node != null && node.tagName !== 'BODY') {
        if (node.hasAttribute('inert')) {
          blocking.push(node.tagName.toLowerCase());
        }
        node = node.parentElement;
      }
      return blocking;
    };

    renderAndOpen();
    expect(inertAncestorsOf('Save')).toEqual([]);
    expect(inertAncestorsOf('Reset')).toEqual([]);

    openWheels();
    expect(inertAncestorsOf('Done')).toEqual([]);
  });

  it('shows exactly one footer action, and only the visible one is reachable', () => {
    renderAndOpen();
    // Queried off the DOM rather than by role: every role-with-name query
    // walks this tree computing accessible names, and there are ~150
    // elements in it. Same reason the title helper above does it this way.
    const button = (label: string) =>
      [...document.querySelectorAll('dialog[open] button')].find(
        el => el.textContent?.trim() === label,
      );
    // Which ANCESTOR carries `inert`, not which parent — the wheels' action
    // sits inside a fading wrapper, and asserting on `parentElement` would
    // pass or fail on that nesting rather than on reachability.
    const isBlocked = (label: string) =>
      button(label)?.closest('[inert]') != null;

    expect(isBlocked('Save')).toBe(false);
    expect(isBlocked('Done')).toBe(true);
    expect(screen.queryByRole('button', {name: 'Done'})).toBeNull();

    openWheels();
    expect(isBlocked('Save')).toBe(true);
    expect(isBlocked('Done')).toBe(false);
    expect(screen.queryByRole('button', {name: 'Save'})).toBeNull();

    // Both stay mounted throughout, which is what keeps the row's height
    // fixed across the swap.
    expect(button('Save')).toBeInTheDocument();
    expect(button('Done')).toBeInTheDocument();
  });

  it('keeps the header actions and both footer actions out of reach while the toggle fades', async () => {
    renderAndOpen();
    // A running exit on both panels, so their own `inert` waits for the
    // fade's end (useMonthYearToggle).
    for (const which of ['calendar', 'wheels'] as const) {
      (panel(which) as HTMLElement).getAnimations = () =>
        [
          {transitionProperty: 'opacity', playState: 'running'},
        ] as unknown as Animation[];
    }
    const button = (label: string) =>
      [...document.querySelectorAll('dialog[open] button')].find(
        el => el.textContent?.trim() === label,
      );
    const isBlocked = (element: Element | null | undefined) =>
      element?.closest('[inert]') != null;
    const actions = () =>
      [
        document.querySelector('[data-arrows="months"]'),
        document.querySelector('[data-action="reset"]'),
        button('Save'),
        button('Done'),
      ].map(isBlocked);
    const fadeEnd = async (which: 'calendar' | 'wheels') => {
      // The toggle's own fade: it runs, then ends.
      for (const type of ['transitionrun', 'transitionend']) {
        const event = new Event(type, {bubbles: true});
        Object.assign(event, {propertyName: 'opacity'});
        act(() => {
          panel(which).dispatchEvent(event);
        });
      }
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 50));
      });
    };

    // Opening: the arrows, Reset and Save leave with the toggle. Done waits
    // for the fade, so a tap on Done cannot reach Save beneath it.
    openWheels();
    expect(actions()).toEqual([true, true, true, true]);
    await fadeEnd('calendar');
    expect(actions()).toEqual([true, true, true, false]);

    // Closing: Done leaves with the toggle, and the calendar's actions wait.
    fireEvent.click(title());
    expect(actions()).toEqual([true, true, true, true]);
    await fadeEnd('wheels');
    expect(actions()).toEqual([false, false, false, true]);
  });

  it('a title press hands focus from the calendar to the wheels in the toggle\u2019s commit', () => {
    // One title press with focus on `target`: its commits, and where focus ends.
    const press = (target: () => HTMLElement) => {
      let commits = 0;
      withLayout(() => {
        render(
          <Profiler
            id="sheet"
            onRender={() => {
              commits += 1;
            }}>
            <Controlled initial="2026-03-21" />
          </Profiler>,
        );
        fireEvent.click(field());
      });
      // A running exit on both panels, so neither settles inside the press.
      for (const which of ['calendar', 'wheels'] as const) {
        (panel(which) as HTMLElement).getAnimations = () =>
          [
            {transitionProperty: 'opacity', playState: 'running'},
          ] as unknown as Animation[];
      }
      target().focus();
      commits = 0;
      openWheels();
      const result = {
        commits,
        isInWheels: panel('wheels').contains(document.activeElement),
      };
      cleanup();
      return result;
    };
    // An assistive technology can press the title while focus stays on a day.
    const fromDay = press(() =>
      panel('calendar').querySelector<HTMLElement>('[data-date]')!,
    );
    const fromTitle = press(title);
    expect(fromDay.isInWheels).toBe(true);
    expect(fromTitle.isInWheels).toBe(false);
    // The hand-off rides the toggle's own commit and costs none of its own.
    expect(fromDay.commits).toBe(fromTitle.commits);
  });

  it('Done hands focus from the wheels to the calendar in the toggle\u2019s commit', () => {
    // One Done press with focus on `target`: its commits, and where focus ends.
    const pressDone = (target: () => HTMLElement) => {
      let commits = 0;
      withLayout(() => {
        render(
          <Profiler
            id="sheet"
            onRender={() => {
              commits += 1;
            }}>
            <Controlled initial="2026-03-21" />
          </Profiler>,
        );
        fireEvent.click(field());
      });
      openWheels();
      // A running exit on both panels, so neither settles inside the press.
      for (const which of ['calendar', 'wheels'] as const) {
        (panel(which) as HTMLElement).getAnimations = () =>
          [
            {transitionProperty: 'opacity', playState: 'running'},
          ] as unknown as Animation[];
      }
      target().focus();
      commits = 0;
      fireEvent.click(screen.getByRole('button', {name: 'Done'}));
      const result = {
        commits,
        isInCalendar: panel('calendar').contains(document.activeElement),
        focusedDate: (document.activeElement as HTMLElement | null)?.dataset
          .date,
      };
      cleanup();
      return result;
    };
    // A keyboard user can leave focus on a wheel while a pointer presses Done.
    const fromWheel = pressDone(() =>
      screen.getByRole('listbox', {name: 'Month'}),
    );
    const fromTitle = pressDone(title);
    expect(fromWheel.isInCalendar).toBe(true);
    expect(fromWheel.focusedDate).toBe('2026-03-21');
    expect(fromTitle.isInCalendar).toBe(false);
    // The hand-off rides the toggle's own commit and costs none of its own.
    expect(fromWheel.commits).toBe(fromTitle.commits);
  });

  it('the year wheel keeps the month', () => {
    renderAndOpen(<Controlled initial="2026-03-21" {...FIVE_YEARS} />);
    openWheels();
    fireEvent.click(
      within(screen.getByRole('listbox', {name: 'Year'})).getByText('2025'),
    );
    expect(title()).toHaveTextContent('March 2025');
  });

  it('is a single tab stop driven by the arrow keys', () => {
    renderAndOpen();
    openWheels();
    const months = screen.getByRole('listbox', {name: 'Month'});
    expect(months).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(months, {key: 'ArrowDown'});
    expect(title()).toHaveTextContent('April 2026');
    fireEvent.keyDown(months, {key: 'ArrowUp'});
    expect(title()).toHaveTextContent('March 2026');
  });

  it('will not commit a row outside min/max', () => {
    renderAndOpen(<Controlled initial="2026-03-10" />);
    openWheels();
    const december = within(screen.getByRole('listbox', {name: 'Month'}))
      .getByText('December')
      .closest('[role="option"]')!;
    expect(december).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(december);
    expect(title()).toHaveTextContent('March 2026');
  });

  it('bounds the year wheel to the reachable range', () => {
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2025-01-01" max="2027-12-31" />,
    );
    openWheels();
    expect(
      within(screen.getByRole('listbox', {name: 'Year'}))
        .getAllByRole('option')
        .map(o => o.textContent),
    ).toEqual(['2025', '2026', '2027']);
  });

  it('the title is what closes them again', () => {
    renderAndOpen();
    openWheels();
    expect(title()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(title());
    expect(title()).toHaveAttribute('aria-expanded', 'false');
    expect(panel('wheels')).toHaveAttribute('inert');
  });
});

// ---------------------------------------------------------------------------
// Gesture ownership — the nested scrollers vs. the sheet's swipe-to-dismiss
// ---------------------------------------------------------------------------

describe('DateInput — nested scrollers keep their own touch gesture', () => {
  /**
   * Stand-in for `BottomSheet`'s swipe-to-dismiss listener: a NATIVE listener
   * on an ancestor, in the bubble phase, which is exactly how the sheet
   * attaches its own (`addEventListener('touchstart', …, {passive: true})` on
   * its scrolling body). If an event reaches this, the sheet would have read
   * it as a drag.
   */
  function watchAncestor(): {seen: string[]; stop: () => void} {
    const seen: string[] = [];
    const listener = (event: Event) => seen.push(event.type);
    for (const type of ['touchstart', 'touchmove', 'touchend']) {
      document.body.addEventListener(type, listener);
    }
    return {
      seen,
      stop: () => {
        for (const type of ['touchstart', 'touchmove', 'touchend']) {
          document.body.removeEventListener(type, listener);
        }
      },
    };
  }

  /**
   * A touch event realistic enough for a real listener to read.
   *
   * jsdom has no constructible `TouchEvent`, and a bare `Event` carries no
   * `changedTouches` — which crashes any handler that reads one, including
   * BottomSheet's (`event.changedTouches[0]`). That crash is an artifact of
   * the fake event, not a bug: a browser's touchstart always has the list.
   * The stand-in below carries it, so an event that DOES reach the sheet
   * exercises the sheet rather than blowing up inside it.
   */
  const touch = (
    el: Element,
    type: string,
    at: {x: number; y: number} = {x: 100, y: 200},
  ) => {
    const event = new Event(type, {
      bubbles: true,
      cancelable: type !== 'touchend',
    });
    const point = {identifier: 1, clientX: at.x, clientY: at.y, target: el};
    Object.defineProperties(event, {
      changedTouches: {value: [point]},
      touches: {value: type === 'touchend' ? [] : [point]},
      targetTouches: {value: type === 'touchend' ? [] : [point]},
    });
    return el.dispatchEvent(event);
  };

  /**
   * A whole gesture: down at the origin, drag by (dx, dy), lift. Returns the
   * scroller's stubbed `scrollBy`, which is how the paging fallback shows up
   * (jsdom implements neither scrolling nor `scrollBy`).
   */
  const swipe = (
    el: Element,
    dx: number,
    dy: number,
    {scrollsBy = 0}: {scrollsBy?: number} = {},
  ) => {
    // jsdom has no layout, so `scrollLeft` never moves on its own. Shadow it
    // on this instance for the gesture: a native pan is the browser moving
    // the scroller mid-drag, and watching for exactly that is how the hook
    // knows whether its claim was honoured. Instance-only and deleted after,
    // per the prototype-getter cost noted at the top of this file.
    let offset = 0;
    const scrollBy = vi.fn();
    Object.defineProperties(el, {
      scrollLeft: {
        configurable: true,
        get: () => offset,
        set: (value: number) => {
          offset = value;
        },
      },
      scrollBy: {configurable: true, value: scrollBy},
    });
    const origin = {x: 150, y: 200};
    touch(el, 'touchstart', origin);
    for (const step of [0.5, 1]) {
      if (step === 0.5) {
        offset += scrollsBy;
      }
      touch(el, 'touchmove', {
        x: origin.x + dx * step,
        y: origin.y + dy * step,
      });
    }
    touch(el, 'touchend');
    // @ts-expect-error - removing the shadows restores the prototype's
    delete el.scrollLeft;
    // @ts-expect-error - same
    delete el.scrollBy;
    return scrollBy;
  };

  it('lets a touch on the calendar reach the sheet, now that it pages sideways', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    touch(scroller, 'touchstart');
    touch(scroller, 'touchmove');
    // The calendar used to claim the gesture, because it scrolled vertically
    // and the sheet read every downward drag as a dismiss. Paging sideways
    // removes the conflict: horizontal pans stay here and vertical ones go to
    // the sheet, so a downward drag can go back to meaning swipe-to-dismiss.
    // The touch's start reaches the sheet; a move with no direction yet (the
    // same point twice) is held until the drag has one.
    expect(ancestor.seen).toEqual(['touchstart']);
    ancestor.stop();
  });

  it('claims a horizontal drag on the calendar', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    swipe(scroller, -80, 0);
    // touchstart still propagates — 'inline' cannot know the direction yet —
    // but every move after the axis locks is ours.
    expect(ancestor.seen).not.toContain('touchmove');
    ancestor.stop();
  });

  it('leaves a downward drag on the calendar to the sheet', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    swipe(scroller, 0, 80);
    expect(ancestor.seen).toContain('touchmove');
    ancestor.stop();
  });

  it('under a finger: keeps a drag up to 45° from the sheet', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    // ~42° off horizontal.
    swipe(scroller, -80, 72);
    expect(ancestor.seen).not.toContain('touchmove');
    ancestor.stop();
  });

  /**
   * A drag from `origin` through `points` (offsets from it), then the lift:
   * each point is one delivered move, so the steps are the sampling.
   */
  const dragThrough = (
    el: Element,
    points: ReadonlyArray<readonly [number, number]>,
  ) => {
    const origin = {x: 150, y: 200};
    touch(el, 'touchstart', origin);
    for (const [dx, dy] of points) {
      touch(el, 'touchmove', {x: origin.x + dx, y: origin.y + dy});
    }
    touch(el, 'touchend');
  };

  /** `count` moves of `step` px along `degrees` off horizontal, leftward. */
  const stepsAlong = (degrees: number, step: number, count: number) => {
    const radians = (degrees * Math.PI) / 180;
    return Array.from(
      {length: count},
      (_, i) =>
        [
          -Math.cos(radians) * step * (i + 1),
          Math.sin(radians) * step * (i + 1),
        ] as const,
    );
  };

  /**
   * UIKit's split in a sheet (motion/MEASUREMENTS.md M-DP01). A drag is
   * decided on the first move where either axis travels 10 px. It is the
   * calendar's if the sideways travel has reached 10 px, else the sheet's.
   * The first moves are the UIKit lab's own samples past the threshold.
   */
  it.each([
    [10, 11, 'calendar'],
    [10, 13, 'calendar'],
    [10.7, 12.7, 'calendar'],
    [9.7, 11.3, 'sheet'],
    [8, 10.3, 'sheet'],
    [8.7, 12.3, 'sheet'],
  ] as const)(
    'under a finger: a first move past 10 px at (%f, %f) makes the drag the %s’s',
    (dx, dy, owner) => {
      renderAndOpen();
      const scroller = document.querySelector('[data-scroller="months"]')!;
      const ancestor = watchAncestor();
      dragThrough(scroller, [
        [-dx, dy],
        [-dx * 2, dy * 2],
        [-dx * 4, dy * 4],
      ]);
      expect(ancestor.seen.includes('touchmove')).toBe(owner === 'sheet');
      ancestor.stop();
    },
  );

  it('under a finger: a fast drag steeper than 45° is the calendar’s when its first move jumps 10 px sideways', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    // 55° at about 800 px/s: the first move lands 20 px out, 11.5 px sideways.
    dragThrough(scroller, stepsAlong(55, 20, 5));
    expect(ancestor.seen).not.toContain('touchmove');
    ancestor.stop();
  });

  it('under a finger: gives a slow drag steeper than 45° to the sheet', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    // 55° in 3.3 px steps: the vertical travel reaches 10 px first.
    dragThrough(scroller, stepsAlong(55, 3.3, 30));
    expect(ancestor.seen).toContain('touchmove');
    ancestor.stop();
  });

  it('under a finger: holds a touch’s moves from the sheet until it has travelled 10 px either way', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    const origin = {x: 150, y: 200};
    touch(scroller, 'touchstart', origin);
    // The sheet promotes its own drag at 8 px: these moves would start it
    // before the decision.
    touch(scroller, 'touchmove', {x: origin.x - 5, y: origin.y + 6});
    touch(scroller, 'touchmove', {x: origin.x - 7, y: origin.y + 8.5});
    expect(ancestor.seen).toEqual(['touchstart']);
    // The vertical travel reaches 10 px first: the sheet's from this move.
    touch(scroller, 'touchmove', {x: origin.x - 8, y: origin.y + 10.3});
    expect(ancestor.seen).toEqual(['touchstart', 'touchmove']);
    touch(scroller, 'touchend');
    ancestor.stop();
  });

  /**
   * A trackpad's scroll on the calendar: precise deltas, with the legacy
   * `wheelDelta` that a trackpad's wheels carry at three times each delta.
   */
  const trackpadScroll = (el: Element, dx: number) => {
    const event = new WheelEvent('wheel', {
      deltaX: dx,
      deltaMode: 0,
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(event, 'wheelDeltaX', {value: -3 * dx});
    Object.defineProperty(event, 'wheelDeltaY', {value: 0});
    el.dispatchEvent(event);
  };
  // The gesture host ends a trackpad swipe 220 ms after its last wheel. On
  // fake timers no stall of the runner can end one early.
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  it('under a finger: a slow 30 px trackpad swipe leaves the calendar on its month', () => {
    vi.useFakeTimers();
    try {
      renderAndOpen();
      const scroller = document.querySelector('[data-scroller="months"]')!;
      const title = document.querySelector('[data-title="month-year"]')!;
      expect(title).toHaveTextContent('March 2026');
      withLayout(() => {
        // Five 6 px steps, 40 ms apart: under a tenth of a page.
        for (let i = 0; i < 5; i++) {
          act(() => trackpadScroll(scroller, 6));
          advance(40);
        }
        // The swipe ends 220 ms after its last wheel, then the grid settles.
        advance(900);
      });
      expect(title).toHaveTextContent('March 2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it('under a finger: a trackpad swipe past half a page pages one month', () => {
    vi.useFakeTimers();
    try {
      renderAndOpen();
      const scroller = document.querySelector('[data-scroller="months"]')!;
      const title = document.querySelector('[data-title="month-year"]')!;
      withLayout(() => {
        // 40 steps of 6.5 px: 260 px toward the next month.
        for (let i = 0; i < 40; i++) {
          act(() => trackpadScroll(scroller, 6.5));
          advance(8);
        }
        advance(900);
      });
      expect(title).toHaveTextContent('April 2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a diagonal drag, because a thumb arcs as it swipes', () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    renderAndOpen(
      <Controlled initial="2026-03-21" presentation="bottom-sheet" />,
    );
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    // ~50° off horizontal: past the browser's own pan-x cone, still ours.
    swipe(scroller, -60, 72);
    expect(ancestor.seen).not.toContain('touchmove');
    ancestor.stop();
  });

  /**
   * The band between our claim and the browser's `pan-x` cone. The sheet has
   * been told to keep off, and the compositor refuses to pan, so without the
   * fallback these gestures would do nothing at all — measured as a dead zone
   * from 45° to 60° on an iPhone 15 profile.
   */
  it('pages a month itself when the browser refuses to pan a claimed swipe', () => {
    stubTouchscreenLaptop();
    expect(matchMedia('(pointer: coarse)').matches).toBe(false);
    renderAndOpen(
      <Controlled initial="2026-03-21" presentation="bottom-sheet" />,
    );
    const scroller = document.querySelector('[data-scroller="months"]')!;

    const forward = swipe(scroller, -60, 72);
    expect(forward).toHaveBeenCalledTimes(1);
    expect(forward.mock.calls[0][0]).toMatchObject({behavior: 'smooth'});
    // Swiping left advances: the offset moves towards the end of the line.
    expect(forward.mock.calls[0][0].left).toBeGreaterThan(0);

    const back = swipe(scroller, 60, 72);
    expect(back.mock.calls[0][0].left).toBeLessThan(0);
  });

  it('stays out of the way when the browser did pan', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    // Native momentum and snapping own this one; a second nudge would fight
    // them. `scrollsBy` stands in for the compositor moving the scroller.
    expect(swipe(scroller, -120, 0, {scrollsBy: 40})).not.toHaveBeenCalled();
  });

  it('ignores a claimed gesture too short to be a swipe', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    expect(swipe(scroller, -SWIPE_DISTANCE + 4, 0)).not.toHaveBeenCalled();
  });

  it('never pages from a drag it gave to the sheet', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    expect(swipe(scroller, -40, 200)).not.toHaveBeenCalled();
  });

  it('stops a touch on a wheel from reaching the sheet', () => {
    renderAndOpen();
    fireEvent.click(
      document.querySelector<HTMLElement>('[data-title="month-year"]')!,
    );
    const wheel = screen.getByRole('listbox', {name: 'Month'});
    const ancestor = watchAncestor();
    touch(wheel, 'touchstart');
    touch(wheel, 'touchmove');
    expect(ancestor.seen).not.toContain('touchstart');
    expect(ancestor.seen).not.toContain('touchmove');
    ancestor.stop();
  });

  it('lets touchend through, so the sheet can reset its own bookkeeping', () => {
    renderAndOpen();
    const scroller = document.querySelector('[data-scroller="months"]')!;
    const ancestor = watchAncestor();
    touch(scroller, 'touchend');
    expect(ancestor.seen).toContain('touchend');
    ancestor.stop();
  });

  it('leaves the rest of the picker to the sheet', () => {
    renderAndOpen();
    // The header is not a scroller: a drag there is the sheet's to interpret,
    // and it is one of the two places a dismiss can still start from.
    const title = document.querySelector<HTMLElement>(
      '[data-title="month-year"]',
    )!;
    const ancestor = watchAncestor();
    touch(title, 'touchstart');
    touch(title, 'touchmove');
    expect(ancestor.seen).toEqual(['touchstart', 'touchmove']);
    ancestor.stop();
  });

  it('does not swallow taps — stopPropagation must not reach click', () => {
    const onChange = vi.fn();
    renderAndOpen(<Controlled initial="2026-03-21" onChange={onChange} />);
    fireEvent.click(
      within(pane('March 2026')).getByRole('button', {name: /March 25, 2026/}),
    );
    expect(onChange).toHaveBeenCalledWith('2026-03-25');
  });
});

// ---------------------------------------------------------------------------
// Dragging a wheel with a mouse
// ---------------------------------------------------------------------------

/**
 * A wheel is a scroll container, so a finger pans it for free. A mouse gets
 * nothing: browsers do not drag-scroll an overflow container, so pressing and
 * pulling on the one control shaped like a thing you spin did nothing at all.
 *
 * It matters on desktop specifically because that is where this surface is
 * reviewed, themed and screenshotted.
 */
describe('DateInput — a mouse can drag a wheel', () => {
  const title = () =>
    document.querySelector<HTMLElement>('[data-title="month-year"]')!;

  // Today's column is the fine pointer's (a finger gets the touch column):
  // a desktop whose field asks for the sheet.
  beforeEach(() => {
    setViewport('desktop');
  });

  function openWheels() {
    renderAndOpen(
      <Controlled initial="2026-03-21" presentation="bottom-sheet" />,
    );
    fireEvent.click(title());
  }

  /** jsdom has no layout: give the rows a height and the wheel a scrollTop. */
  function withWheelLayout<T>(fn: () => T): T {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('role') === 'option' ? 28 : 0;
      },
    });
    try {
      return fn();
    } finally {
      // @ts-expect-error - deleting the shadow restores Element's own getter
      delete HTMLElement.prototype.offsetHeight;
    }
  }

  const wheel = () => screen.getByRole('listbox', {name: 'Month'});

  const pointer = (
    type: string,
    {y = 0, pointerType = 'mouse', button = 0, id = 1} = {},
  ) => {
    const event = new Event(type, {bubbles: true, cancelable: true});
    Object.defineProperties(event, {
      clientY: {value: y},
      pointerId: {value: id},
      pointerType: {value: pointerType},
      button: {value: button},
    });
    return event;
  };

  /** Stubs jsdom's missing capture API and records scrollTop as it moves. */
  function trackable(el: HTMLElement) {
    let top = 0;
    Object.defineProperty(el, 'scrollTop', {
      configurable: true,
      get: () => top,
      set: (v: number) => {
        top = v;
      },
    });
    el.setPointerCapture = () => {};
    el.releasePointerCapture = () => {};
    el.hasPointerCapture = () => true;
    el.scrollTo = ((opts: ScrollToOptions) => {
      top = opts.top ?? top;
    }) as HTMLElement['scrollTo'];
    return {
      get scrollTop() {
        return top;
      },
    };
  }

  it('scrolls the wheel when a mouse drags it', () => {
    openWheels();
    withWheelLayout(() => {
      const el = wheel();
      const track = trackable(el);
      el.dispatchEvent(pointer('pointerdown', {y: 200}));
      el.dispatchEvent(pointer('pointermove', {y: 160}));
      // Content follows the hand: pulling up scrolls further down the list.
      expect(track.scrollTop).toBe(40);
      el.dispatchEvent(pointer('pointerup', {y: 160}));
      // And the release lands on a row boundary rather than between two.
      expect(track.scrollTop % 28).toBe(0);
    });
  });

  it('ignores movement too small to be a drag, so a click is still a click', () => {
    openWheels();
    withWheelLayout(() => {
      const el = wheel();
      const track = trackable(el);
      el.dispatchEvent(pointer('pointerdown', {y: 200}));
      el.dispatchEvent(pointer('pointermove', {y: 200 - (DRAG_SLOP - 1)}));
      expect(track.scrollTop).toBe(0);
    });
  });

  it('leaves touch and pen alone — they pan natively, and better', () => {
    openWheels();
    withWheelLayout(() => {
      for (const pointerType of ['touch', 'pen']) {
        const el = wheel();
        const track = trackable(el);
        el.dispatchEvent(pointer('pointerdown', {y: 200, pointerType}));
        el.dispatchEvent(pointer('pointermove', {y: 120, pointerType}));
        expect(track.scrollTop).toBe(0);
        el.dispatchEvent(pointer('pointerup', {y: 120, pointerType}));
      }
    });
  });

  it('ignores a secondary button, which belongs to the context menu', () => {
    openWheels();
    withWheelLayout(() => {
      const el = wheel();
      const track = trackable(el);
      el.dispatchEvent(pointer('pointerdown', {y: 200, button: 2}));
      el.dispatchEvent(pointer('pointermove', {y: 120}));
      expect(track.scrollTop).toBe(0);
    });
  });

  /**
   * `scroll-snap-type: y mandatory` re-snaps after every scroll, programmatic
   * ones included. Measured with it left on: 7 of 8 five-pixel drag steps were
   * yanked back to a snap position, so the wheel stuck to a row and then
   * jumped a whole one.
   */
  it('suspends snapping for the drag, and restores it after', () => {
    openWheels();
    withWheelLayout(() => {
      const el = wheel();
      trackable(el);
      expect(el.style.scrollSnapType).toBe('');
      el.dispatchEvent(pointer('pointerdown', {y: 200}));
      el.dispatchEvent(pointer('pointermove', {y: 160}));
      expect(el.style.scrollSnapType).toBe('none');
      el.dispatchEvent(pointer('pointerup', {y: 160}));
      el.dispatchEvent(new Event('scrollend'));
      expect(el.style.scrollSnapType).toBe('');
    });
  });

  /**
   * Every `scrollTop` the drag assigns ends in its own `scrollend` in
   * Chromium, and the hand can rest with the button still down. Neither is
   * rest: the month the wheel lands on commits at the release, as it does
   * when a finger lifts.
   */
  it('commits nothing while a mouse drag holds the wheel, and commits at the release', () => {
    vi.useFakeTimers();
    try {
      // A year of months, so May is reachable (the default range ends in April).
      renderAndOpen(
        <Controlled
          initial="2026-03-21"
          min="2026-01-01"
          max="2026-12-31"
          presentation="bottom-sheet"
        />,
      );
      fireEvent.click(title());
      withWheelLayout(() => {
        const el = wheel();
        trackable(el);
        // March, the committed month, sits under the band.
        el.scrollTop = 2 * 28;
        const selected = () =>
          el.querySelector('[aria-selected="true"]')?.textContent;
        el.dispatchEvent(pointer('pointerdown', {y: 200}));
        // Two rows on: May is under the band.
        el.dispatchEvent(pointer('pointermove', {y: 144}));
        fireEvent.scroll(el);
        el.dispatchEvent(new Event('scrollend'));
        act(() => {
          vi.advanceTimersByTime(SCROLL_QUIET_MS * 2);
        });
        expect(selected()).toBe('March');
        expect(title()).toHaveTextContent('March 2026');

        el.dispatchEvent(pointer('pointerup', {y: 144}));
        act(() => {
          vi.advanceTimersByTime(SCROLL_QUIET_MS * 2);
        });
        expect(selected()).toBe('May');
        expect(title()).toHaveTextContent('May 2026');
      });
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * BottomSheet starts its own drag-to-dismiss from a `pointerdown` on its
   * body and CAPTURES the pointer for it, which retargets every later pointer
   * event — including the click. Measured before this: a click on a wheel row
   * that wobbled more than a pixel selected nothing at all.
   */
  it('keeps the press away from the sheet, which would capture the pointer', () => {
    openWheels();
    withWheelLayout(() => {
      const el = wheel();
      trackable(el);
      const seen: string[] = [];
      const listener = (event: Event) => seen.push(event.type);
      document.body.addEventListener('pointerdown', listener);
      el.dispatchEvent(pointer('pointerdown', {y: 200}));
      expect(seen).not.toContain('pointerdown');
      document.body.removeEventListener('pointerdown', listener);
    });
  });
});

// ---------------------------------------------------------------------------
// Pure month arithmetic
// ---------------------------------------------------------------------------

describe('monthGeometry', () => {
  it('round-trips a month through its index', () => {
    for (const [year, month] of [
      [2026, 1],
      [2026, 12],
      [1976, 7],
      [2100, 2],
    ] as const) {
      expect(fromMonthIndex(toMonthIndex(year, month))).toEqual({year, month});
    }
  });

  it('orders months across a year boundary', () => {
    expect(toMonthIndex(2027, 1) - toMonthIndex(2026, 12)).toBe(1);
  });

  it('reads a month index off a PlainDate, ignoring the day', () => {
    expect(monthIndexOf({year: 2026, month: 3, day: 1})).toBe(
      monthIndexOf({year: 2026, month: 3, day: 31}),
    );
  });

  it('moves a date to another month keeping its day, within the month and the bounds', () => {
    const d = (year: number, month: number, day: number) => ({
      year,
      month,
      day,
    });
    const gregory = createMonthModel('gregory');
    expect(
      dateInMonth(gregory, d(2026, 10, 15), toMonthIndex(2026, 5)),
    ).toEqual(d(2026, 5, 15));
    expect(dateInMonth(gregory, d(2026, 1, 31), toMonthIndex(2026, 2))).toEqual(
      d(2026, 2, 28),
    );
    expect(dateInMonth(gregory, d(2024, 1, 31), toMonthIndex(2024, 2))).toEqual(
      d(2024, 2, 29),
    );
    expect(
      dateInMonth(
        gregory,
        d(2026, 6, 10),
        toMonthIndex(2026, 5),
        d(2026, 5, 20),
      ),
    ).toEqual(d(2026, 5, 20));
    expect(
      dateInMonth(
        gregory,
        d(2026, 6, 25),
        toMonthIndex(2026, 7),
        null,
        d(2026, 7, 4),
      ),
    ).toEqual(d(2026, 7, 4));
  });

  it('clamps to the reachable range', () => {
    expect(clampIndex(5, 10, 20)).toBe(10);
    expect(clampIndex(25, 10, 20)).toBe(20);
    expect(clampIndex(15, 10, 20)).toBe(15);
  });

  describe('rowAtScrollOffset', () => {
    it('maps an exact offset to its row', () => {
      expect(rowAtScrollOffset(0, PANE, 100)).toBe(0);
      expect(rowAtScrollOffset(PANE * 7, PANE, 100)).toBe(7);
    });

    it('rounds to the nearest row mid-scroll', () => {
      expect(rowAtScrollOffset(PANE * 7 + 10, PANE, 100)).toBe(7);
      expect(rowAtScrollOffset(PANE * 7 - 10, PANE, 100)).toBe(7);
      expect(rowAtScrollOffset(PANE * 6.6, PANE, 100)).toBe(7);
    });

    it('never leaves the list', () => {
      expect(rowAtScrollOffset(-500, PANE, 100)).toBe(0);
      expect(rowAtScrollOffset(PANE * 1000, PANE, 100)).toBe(99);
    });

    it('is 0 before the pane size is known, rather than dividing by zero', () => {
      expect(rowAtScrollOffset(1234, 0, 100)).toBe(0);
    });

    it('reads RTL scrollLeft, which counts down from zero', () => {
      // The spec puts the inline start at 0 and runs negative from there, so
      // an unsigned read would pin an RTL calendar to month zero forever.
      expect(rowAtScrollOffset(-PANE * 7, PANE, 100, true)).toBe(7);
      expect(rowAtScrollOffset(-PANE * 7 - 10, PANE, 100, true)).toBe(7);
      expect(rowAtScrollOffset(0, PANE, 100, true)).toBe(0);
    });
  });

  describe('scrollOffsetForRow', () => {
    it('is the inverse of rowAtScrollOffset, in both directions', () => {
      for (const isRTL of [false, true]) {
        for (const row of [0, 1, 7, 99]) {
          const offset = scrollOffsetForRow(row, PANE, isRTL);
          expect(rowAtScrollOffset(offset, PANE, 100, isRTL)).toBe(row);
        }
      }
    });

    it('runs negative under RTL', () => {
      expect(scrollOffsetForRow(3, PANE, false)).toBe(PANE * 3);
      expect(scrollOffsetForRow(3, PANE, true)).toBe(-PANE * 3);
    });
  });

  describe('paneWindow', () => {
    it('mounts the overscan on both sides', () => {
      expect(paneWindow(50, 100, 3)).toEqual({start: 47, end: 53});
      expect(rowsIn(paneWindow(50, 100, 1))).toEqual([49, 50, 51]);
    });

    it('truncates at the ends of the list instead of going out of bounds', () => {
      expect(paneWindow(0, 100, 3)).toEqual({start: 0, end: 3});
      expect(paneWindow(99, 100, 3)).toEqual({start: 96, end: 99});
    });
  });

  it('reaches a century in each direction by default', () => {
    expect(DEFAULT_MONTH_REACH).toBe(600);
  });
});

// ---------------------------------------------------------------------------
// Styles jsdom cannot resolve — assert the definition, not the effect
// ---------------------------------------------------------------------------

describe('DateInput — scroll CSS (definition-level)', () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const read = (file: string) => readFileSync(path.join(dir, file), 'utf8');

  /**
   * The declarations inside one named style object, comments stripped and
   * trailing commas removed.
   *
   * Crude on purpose — a nested value object contributes its own inner lines
   * too. Every caller looks for a specific property prefix, so the noise is
   * harmless, and a real parser here would be more machinery than the
   * question deserves.
   */
  const declarations = (source: string, object: string) => {
    const open = source.indexOf(`  ${object}: {`);
    expect(open).toBeGreaterThan(-1);
    return source
      .slice(open, source.indexOf('\n  },', open))
      .replace(/\/\/.*$/gm, '')
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.endsWith(','))
      .map(line => line.slice(0, -1));
  };

  /** The same, scoped to one `export const <group> = stylex.create({...})`. */
  const declarationsIn = (source: string, group: string, object: string) => {
    const at = source.indexOf(`export const ${group}`);
    expect(at).toBeGreaterThan(-1);
    return declarations(source.slice(at), object);
  };

  it('pages the month scroller one whole pane at a time, horizontally', () => {
    const source = read('MonthScroller.tsx');
    expect(source).toContain("scrollSnapType: 'x mandatory'");
    expect(source).toContain("scrollSnapAlign: 'start'");
    // pan-x is what splits the gesture by axis: horizontal pans stay with the
    // calendar, vertical ones reach the sheet as swipe-to-dismiss. Without it
    // the two would fight again, the way they did when this scrolled down.
    expect(source).toContain("touchAction: 'pan-x'");
    // The pane and the scrollport must come from the same expression, or a
    // pane stops being exactly one screen and every snap offset drifts.
    expect(
      source.match(/blockSize: dateInputTouchGeometry\.paneBlockSize/g),
    ).toHaveLength(2);
  });

  it('under a finger: the month/year toggle leaves the calendar\u2019s days alone', () => {
    // The toggle re-renders the sheet, but nothing the calendar shows changes.
    // So no month pane may re-render: each formats 42 day labels.
    renderAndOpen();
    // Opening the sheet renders its panes, so the spy sees them.
    expect(vi.mocked(useCalendarDays)).toHaveBeenCalled();
    vi.mocked(useCalendarDays).mockClear();
    fireEvent.click(document.querySelector('[data-title="month-year"]')!);
    expect(vi.mocked(useCalendarDays)).not.toHaveBeenCalled();
  });

  it('under a finger: the month/year toggle re-renders none of the sheet\u2019s buttons, only the wheels it brings live', () => {
    // The toggle changes the title's chevron, the panels' classes and the
    // wheels' `isActive`. Every button keeps its element, so React skips it,
    // and the wheels render once.
    renderAndOpen();
    vi.mocked(MonthYearWheels).mockClear();
    vi.mocked(Button).mockClear();
    vi.mocked(IconButton).mockClear();
    fireEvent.click(document.querySelector('[data-title="month-year"]')!);
    expect(vi.mocked(Button)).not.toHaveBeenCalled();
    expect(vi.mocked(IconButton)).not.toHaveBeenCalled();
    expect(vi.mocked(MonthYearWheels)).toHaveBeenCalledTimes(1);
  });

  it('under a finger: the arrows the toggle keeps still move focus on at the range end', () => {
    // The toggle re-renders neither month arrow, so a press after the toggle
    // runs the arrows' earlier callbacks. They must still move focus off an
    // arrow that hides.
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2026-01-01" max="2026-04-30" />,
    );
    const title = () =>
      document.querySelector<HTMLElement>('[data-title="month-year"]')!;
    vi.mocked(IconButton).mockClear();
    fireEvent.click(title());
    fireEvent.click(title());
    expect(vi.mocked(IconButton)).not.toHaveBeenCalled();
    const previous = screen.getByRole('button', {name: 'Previous month'});
    act(() => previous.focus());
    fireEvent.click(previous);
    fireEvent.click(screen.getByRole('button', {name: 'Previous month'}));
    // January is the first month: Previous month hides, and focus moves to
    // the other arrow.
    expect(screen.getByRole('button', {name: 'Next month'})).toHaveFocus();
  });

  it('under a finger: the month grid\u2019s callback the toggle keeps still moves focus on when a settled month reaches the range end', () => {
    // The toggle leaves the callback unchanged, so the memoized pager does not
    // re-render. A month the pager settles on after the toggle reaches the
    // callback from before it, which must still move focus off the arrow
    // that hides.
    renderAndOpen(
      <Controlled initial="2026-03-10" min="2026-01-01" max="2026-04-30" />,
    );
    const title = () =>
      document.querySelector<HTMLElement>('[data-title="month-year"]')!;
    const pagerRenders = vi.mocked(MonthPager.type);
    const settle = pagerRenders.mock.lastCall![0].onVisibleMonthChange;
    pagerRenders.mockClear();
    fireEvent.click(title());
    fireEvent.click(title());
    expect(pagerRenders).not.toHaveBeenCalled();
    const previous = screen.getByRole('button', {name: 'Previous month'});
    act(() => previous.focus());
    // The pager settles on January, the first month: Previous month hides.
    act(() => settle(toMonthIndex(2026, 1)));
    expect(screen.getByRole('button', {name: 'Next month'})).toHaveFocus();
  });

  it('under a finger: MonthPager pages the months with the shared pager, each pane on its own layer', () => {
    const source = read('MonthPager.tsx');
    // UIKit's paging scroll view, not native scroll snapping: iOS gives a
    // snapping scroller the fast rate bent onto WebKit's own target.
    expect(source).toContain('usePager(');
    expect(source).not.toContain('scrollSnapType');
    // Mobile Safari paints a layer whole before it moves.
    expect(source).toContain("willChange: 'transform'");
    // The pane and the viewport must come from the same expression, or a
    // pane stops being exactly one screen.
    const paneBlockSize = /blockSize: dateInputTouchGeometry\.paneBlockSize/g;
    expect(source.match(paneBlockSize)).toHaveLength(1);
    expect(read('MonthScroller.tsx').match(paneBlockSize)).toHaveLength(2);
  });

  it('positions panes with logical properties, so RTL mirrors', () => {
    const source = read('MonthScroller.tsx');
    // Scoped to the style objects: `scrollTo({left})` is the DOM API. The CSS
    // must stay logical. Physical `left` would lay the months out the same in
    // both directions while the scroll math mirrored. Under RTL the two would
    // disagree.
    const styles = source
      .slice(
        source.indexOf('const styles = stylex.create('),
        source.indexOf('export interface MonthScrollerHandle'),
      )
      // Comments explain the rule ("insetInlineStart, not left") and would
      // otherwise trip it.
      .replace(/\/\/.*$/gm, '');
    expect(styles).toContain('insetInlineStart');
    expect(styles).not.toMatch(/\bleft:/);
    expect(styles).not.toMatch(/\bright:/);
  });

  /**
   * Adjacent days take the desktop calendar's exact treatment, and the point
   * of reading BOTH files is that "exact" stays true if the desktop's changes.
   *
   * Calendar splits the treatment across two style objects — `dayCellTheme`
   * carries the colour, `dayCellStyles` the opacity — so copying it by eye
   * gets you one half and not the other. This pane took only the colour at
   * first, and the spill days came out visibly heavier than the desktop's.
   *
   * Both surfaces now render the same three tiers, measured in a browser on
   * the same story: 23 for a day you can pick, 185 for one the range rules
   * out, 203 for a spilled day (which is outside AND therefore disabled, so
   * it takes both). The enabled-adjacent tier that used to sit at 169 is gone
   * with the tap that produced it.
   */
  it('mutes adjacent days exactly as the desktop calendar does', () => {
    // The desktop's two halves, read out of its own source rather than
    // restated here — so the check follows the desktop if its treatment
    // moves, instead of freezing today's values into this file.
    const desktop = read('../Calendar/styles.ts');
    const structural = declarationsIn(desktop, 'dayCellStyles', 'dayOutside');
    const theme = declarationsIn(desktop, 'dayCellTheme', 'dayOutside');
    // Both halves must have found something, or the parity check below is
    // `arrayContaining([])` and passes on anything at all.
    expect(structural.length).toBeGreaterThan(0);
    expect(theme.length).toBeGreaterThan(0);

    // And the touch pane carries all of it, in its one object.
    const touch = declarations(read('MonthScroller.tsx'), 'dayOutside');
    expect(touch).toEqual(expect.arrayContaining([...structural, ...theme]));
  });

  /**
   * Disabled days follow the desktop too, and this is the half that actually
   * answered "the disabled dates and the adjacent ones look the same".
   *
   * The desktop FADES a disabled day rather than recolouring it: `opacity:
   * 0.3` over whatever colour the day already had. This pane used to paint a
   * flat `--color-text-disabled` instead, which on white put a disabled
   * in-month day at ~163 and an ENABLED adjacent day at ~168 — five levels
   * apart, indistinguishable, and with the disabled one the darker of the
   * two, so the unpickable date read as the more solid one. Fading instead
   * puts every disabled day lighter than every enabled one, which is the
   * ordering a calendar needs.
   */
  it('fades disabled days as the desktop does, rather than recolouring them', () => {
    const desktop = read('../Calendar/styles.ts');
    const theme = declarationsIn(desktop, 'dayCellTheme', 'dayDisabled');
    const touch = declarations(read('MonthScroller.tsx'), 'dayDisabled');

    // Whatever opacity the desktop fades to, this pane fades to the same one.
    const fade = theme.find(d => d.startsWith('opacity:'));
    expect(fade).toBeDefined();
    expect(touch).toContain(fade);

    // And no colour of its own: a colour would override the secondary one a
    // spilled day carries, collapsing "disabled" and "disabled and adjacent"
    // into a single shade.
    expect(touch.some(d => d.startsWith('color:'))).toBe(false);
    // Parity, not a rule of this pane's own — if the desktop ever starts
    // recolouring a disabled day, this fires and says to follow it.
    expect(theme.some(d => d.startsWith('color:'))).toBe(false);
  });

  /**
   * Order matters as much as the values: `dayDisabled` is applied AFTER
   * `dayOutside`, so a spilled day beyond min/max paints disabled rather than
   * merely outside. Reversed, an unselectable date would look more available
   * than the selectable ones beside it.
   */
  it('lets disabled win over outside on a spilled day past min/max', () => {
    const applied = read('MonthScroller.tsx');
    const outside = applied.indexOf('day.isOutside && styles.dayOutside');
    const disabled = applied.indexOf('isDisabled && styles.dayDisabled');
    expect(outside).toBeGreaterThan(-1);
    expect(outside).toBeLessThan(disabled);
  });

  it('keeps the month scroller and the wheels on border-box', () => {
    // Load-bearing: clientHeight is the pane height, the snap offsets and the
    // virtualization all at once.
    expect(read('MonthScroller.tsx')).toContain("boxSizing: 'border-box'");
    expect(read('Wheel.tsx')).toContain("boxSizing: 'border-box'");
  });

  it('sizes the wheel row tighter than a day cell, with larger text', () => {
    const tokens = read('tokens.stylex.ts');
    // Scroll-first rows: closer together than day cells and closer to the
    // text they hold, the way a platform picker packs them.
    expect(tokens).toContain("wheelItemSize: '28px'");
    expect(read('Wheel.tsx')).toContain(
      "fontSize: typeScaleVars['--text-large-size']",
    );
  });

  it('centers wheel rows and pads both ends so either extreme can reach the band', () => {
    const source = read('Wheel.tsx');
    expect(source).toContain("scrollSnapType: 'y mandatory'");
    expect(source).toContain("scrollSnapAlign: 'center'");
    expect(source).toContain(
      'paddingBlock: dateInputTouchGeometry.wheelEdgePadding',
    );
  });

  it('leaves a two-finger pinch to the page over the wheels', () => {
    // `pan-y` alone also refuses the browser's pinch-zoom over the wheel, so
    // the page could not be zoomed over an open picker. The real-engine proof
    // is WheelPinchZoom.a11y.chromium.spec.ts; jsdom computes no touch-action.
    expect(declarations(read('Wheel.tsx'), 'scroller')).toContain(
      "touchAction: 'pan-y pinch-zoom'",
    );
  });

  it('guards the scroll-driven falloff behind @supports', () => {
    const source = read('Wheel.tsx');
    // Without the guard, a browser that does not understand animation-timeline
    // runs these keyframes once on the document timeline instead.
    expect(source).toContain("'@supports (animation-timeline: view())'");
    expect(source).toContain("animationTimeline: 'view(y)'");
    expect(source).toContain("'@media (prefers-reduced-motion: reduce)'");
  });

  it('keeps the falloff off the snap area itself', () => {
    // A transform moves the snap area, and the wheel then settles a few
    // pixels off the row it is showing.
    const source = read('Wheel.tsx');
    const itemInner = source.slice(source.indexOf('itemInner: {'));
    expect(itemInner).toContain("animationTimeline: 'view(y)'");
    const item = source.slice(
      source.indexOf('  item: {'),
      source.indexOf('itemInner: {'),
    );
    expect(item).not.toContain('animationTimeline');
    expect(item).not.toContain("overflow: 'hidden'");
  });

  it('keeps the published tokens module to its released names', async () => {
    // @astryxdesign/core/DateInput/tokens.stylex is a public subpath: the touch
    // wheel's geometry lives in an unexported module beside it.
    const tokens = await import('./tokens.stylex');
    expect(Object.keys(tokens).sort()).toEqual([
      'WEEKS_PER_PANE',
      'dateInputTouchGeometry',
      'dateInputTouchSizes',
    ]);
  });

  it('sizes the touch wheels as today’s column, with the large text of the theme', () => {
    // The wheel's row pitch is today's token, in numbers (`wheelItemSize`),
    // and its column is today's pane of six day rows.
    const tokens = read('tokens.stylex.ts');
    expect(tokens).toContain(`wheelItemSize: '${WHEEL_ROW_HEIGHT}px'`);
    expect(tokens).toContain("daySize: '44px'");
    expect(tokens).toContain('export const WEEKS_PER_PANE = 6;');
    const source = read('PickerWheel.tsx');
    expect(source).toContain('blockSize: dateInputTouchGeometry.paneBlockSize');
    expect(source).toContain("fontSize: typeScaleVars['--text-large-size']");
  });

  it('insets the sheet content equally on every edge', () => {
    const source = read('TouchDateField.tsx');
    // One inset, and the header/footer must not add their own on top of it —
    // that is what put the title and Done 4px off the day grid's line.
    expect(source).toContain("paddingInline: spacingVars['--spacing-4']");
    expect(source).toContain("paddingBlockEnd: spacingVars['--spacing-4']");
    // The block-start is the documented exception: BottomSheet keeps the band
    // under its grab bar (component:BottomSheet, Content area inset), so the
    // content wrapper adds nothing above.
    expect(source).toContain('paddingBlockStart: 0,');
    const header = source.slice(
      source.indexOf('  header: {'),
      source.indexOf('  title: {'),
    );
    expect(header).not.toContain('paddingInline');
    const footer = source.slice(
      source.indexOf('  footer: {'),
      source.indexOf('  sheetBody: {'),
    );
    expect(footer).not.toContain('paddingInline');
  });

  it('sizes the closed field the same on both surfaces', () => {
    // `DateInput` picks a surface from the pointer and `nativePicker`, so a
    // field that sizes itself differently on one of them changes height for
    // a reason the call site never asked about.
    //
    // Compared with formatting normalized away: the two files write the same
    // declarations differently, one entry per line against one per size.
    const sizeMap = (file: string) => {
      const source = read(file);
      const start = source.indexOf('const sizeStyles = stylex.create(');
      expect(start).toBeGreaterThan(-1);
      return source
        .slice(start, source.indexOf('});', start))
        .replace(/\/\/.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, '')
        .replace(/,(?=[}\]])/g, '');
    };
    expect(sizeMap('TouchDateField.tsx')).toEqual(
      sizeMap('NativeDateField.tsx'),
    );
  });

  it('floors the month arrows too — Button tops out at 36px', () => {
    const source = read('TouchDateField.tsx');
    const arrow = source.slice(
      source.indexOf('  monthArrow: {'),
      source.indexOf('  monthArrowIcon: {'),
    );
    expect(arrow).toContain(
      "minBlockSize: {default: null, '@media (pointer: coarse)': TOUCH_TARGET}",
    );
    expect(arrow).toContain(
      "minInlineSize: {default: null, '@media (pointer: coarse)': TOUCH_TARGET}",
    );
  });

  /**
   * A bare inline wrapper puts the glyph on the text baseline, a few px above
   * the button's optical centre. Core's Calendar carries the same rule on its
   * own nav icons.
   */
  it('keeps the mirrored arrow glyph centred', () => {
    const source = read('TouchDateField.tsx');
    const icon = source.slice(source.indexOf('  monthArrowIcon: {'));
    expect(icon.slice(0, icon.indexOf('}'))).toContain(
      "display: 'inline-flex'",
    );
  });

  /**
   * The wheels are a layer that fades in and out on top; the calendar under
   * them is covered and uncovered, and never seen to move.
   *
   * The swap used to take turns — the outgoing surface faded out over a first
   * leg, the incoming one waited and faded in over a second — because the
   * wheels' panel was transparent. Overlapping them put the wheels'
   * translucent selection band over the live calendar grid and tinted one
   * band-shaped strip of it: "the grey area animates differently from the
   * content".
   *
   * An opaque plate INSIDE the fading layer fixes that at the root. The layer
   * renders as one finished opaque image and the fade applies to the image,
   * so the band crosses at the same rate as everything beside it. And once it
   * is opaque, the calendar needs no fade of its own — animating it too would
   * be animating the date picker rather than the thing arriving over it.
   *
   * What this pins is that split: the layer above gets opacity and a
   * background, the layer beneath gets visibility and nothing else.
   */
  it('fades the wheels in and out over a calendar that does not animate', () => {
    const source = read('TouchDateField.tsx');
    const overlay = declarations(source, 'panelOverlay');
    const beneath = declarations(source, 'panelBeneath');

    // The layer fades, both directions — the transition is on the shown
    // state, so entering and leaving it both animate.
    expect(overlay).toContain("transitionProperty: 'opacity, visibility'");
    expect(overlay).toContain('default: SWAP_DURATION');
    expect(declarations(source, 'panelOverlayHidden')).toContain('opacity: 0');

    // And it is opaque while it does, in the token the sheet paints itself
    // with, so the fade is uniform across the band and the text alike.
    expect(overlay).toContain(
      "backgroundColor: colorVars['--color-background-surface']",
    );

    // The layer beneath moves nothing that can be SEEN moving: visibility
    // only, no opacity, so it is covered and uncovered rather than faded.
    expect(beneath).toContain("transitionProperty: 'visibility'");
    expect(beneath.some(d => d.startsWith('opacity'))).toBe(false);
    expect(
      declarations(source, 'panelBeneathHidden').some(d =>
        d.startsWith('opacity'),
      ),
    ).toBe(false);

    // Two of each, and never the same one twice: the calendar panel and the
    // calendar's footer actions are beneath, the wheels and their Done above.
    const count = (name: string) =>
      source.match(new RegExp(`styles\\.${name},`, 'g'))?.length ?? 0;
    expect(count('panelBeneath')).toBe(2);
    expect(count('panelOverlay')).toBe(2);
  });

  /**
   * The layer paints as a unit, which is what makes "opaque" mean "covers".
   *
   * Backgrounds and text paint in separate phases, so without a stacking
   * context a later sibling's background lands UNDER an earlier sibling's
   * text — the plate went in opaque and the calendar's day numbers showed
   * straight through it. Measured before and after: ink inside the grid's box
   * at full cover went from the calendar's 2.5% of pixels to the wheels' own.
   *
   * Easy to lose, because any opacity below 1 makes a stacking context by
   * accident. It only breaks at the two ends of the fade, where opacity is
   * exactly 1 — which is to say, whenever anyone is actually looking.
   */
  it('paints the layer as a unit, so the plate really covers', () => {
    expect(declarations(read('TouchDateField.tsx'), 'panelOverlay')).toContain(
      "isolation: 'isolate'",
    );
  });

  /**
   * The weekday row and the header arrows are the one part of the calendar
   * the layer cannot cover — the plate starts below the header. They fade on
   * the layer's own timing rather than clearing instantly, so the change
   * reads as one motion instead of chrome blinking out a beat ahead of the
   * grid being covered.
   */
  it('fades the uncovered chrome on the same timing as the layer', () => {
    const source = read('TouchDateField.tsx');
    for (const name of ['weekdays', 'monthArrows', 'headerReset']) {
      expect(declarations(source, name)).toContain('default: SWAP_DURATION');
      expect(declarations(source, `${name}Hidden`)).toContain('opacity: 0');
    }
  });

  /**
   * The footer action spans the sheet. A full-width primary is the shape a
   * phone form ends with, and it puts the target under the thumb wherever
   * the hand is.
   */
  it('spans the footer with its action', () => {
    const source = read('TouchDateField.tsx');
    // One per surface: Save on the calendar, Done on the wheels.
    expect(source.match(/width="100%"/g)).toHaveLength(2);
  });

  /**
   * The selection band has to be visible enough that fading it reads as a
   * fade. At `--color-background-muted` (4.7% alpha) the whole plate sat 17
   * units of colour from the sheet behind it, so its animation had 17 units
   * to happen in while the text beside it travelled 412 — it did not look
   * like it was fading, it looked like it appeared at the end.
   * `--color-neutral` (10%) doubles that to 36 and is still quiet enough to
   * sit under text.
   */
  it('gives the wheel band enough contrast for its fade to read', () => {
    const source = read('Wheel.tsx');
    const band = source.slice(
      source.indexOf('  band: {'),
      source.indexOf('});', source.indexOf('  band: {')),
    );
    expect(band).toContain("backgroundColor: colorVars['--color-neutral']");
  });

  /**
   * `--ease-standard` is `cubic-bezier(0.24, 1, 0.4, 1)`: right for something
   * travelling a distance, wrong for a fade. Measured with it, opacity hit
   * 50% in 91ms and 95% in 241ms of a 410ms transition — the fade was over
   * long before the duration was, so lengthening the duration bought an
   * imperceptible tail rather than a slower fade. A fade covers no distance,
   * so its progress should simply be its progress.
   *
   * The title chevron is the exception and keeps the token: it rotates, and
   * rotation is travel.
   */
  it('fades linearly, and eases only the thing that travels', () => {
    const source = read('TouchDateField.tsx');
    const styles = source.slice(
      source.indexOf('const styles = stylex.create('),
    );
    const chevron = styles.slice(
      styles.indexOf('  titleChevron: {'),
      styles.indexOf('  titleChevronOpen: {'),
    );
    expect(chevron).toContain("transitionProperty: 'transform'");
    expect(chevron).toContain("default: easeVars['--ease-standard']");
    // The chevron is the only eased transition; every fade is linear, in its
    // shown and its hidden style.
    expect(
      styles.match(/default: easeVars\['--ease-standard'\]/g),
    ).toHaveLength(1);
    expect(styles.match(/default: 'linear'/g)).toHaveLength(8);
  });

  /**
   * Under a finger the swap plays the theme duration token nearest
   * UIDatePicker's measured toggle (motion/uikit/datePicker.ts
   * `calendar.monthYearToggle`) in the Storybook theme, neutral. A part that
   * arrives eases on the entrance curve, a part that leaves on the exit curve,
   * and the chevron's turn on the move curve. Only the turn's angle comes from
   * the table; StyleX inlines only literals, so the constant repeats it.
   */
  it('under a finger: fades and turns on the theme\u2019s tokens nearest UIDatePicker\u2019s toggle', () => {
    const source = read('TouchDateField.tsx');
    const styles = source.slice(
      source.indexOf('const styles = stylex.create('),
    );
    // The arrows, Reset, the weekday row and the layer above fade in on the
    // entrance curve. Their hidden styles carry the exit curve: one touch key
    // each.
    expect(
      styles.match(/'@media \(pointer: coarse\)': TOGGLE_ENTRANCE/g),
    ).toHaveLength(4);
    expect(
      styles.match(/'@media \(pointer: coarse\)': TOGGLE_EXIT/g),
    ).toHaveLength(4);
    for (const hidden of [
      'monthArrowsHidden',
      'headerResetHidden',
      'weekdaysHidden',
      'panelOverlayHidden',
    ]) {
      expect(declarations(source, hidden)).toContain(
        "'@media (pointer: coarse)': TOGGLE_EXIT",
      );
    }
    expect(styles).not.toContain("-webkit-touch-callout: none)': TOGGLE");
    const chevron = declarations(source, 'titleChevron');
    expect(chevron).toContain("'@media (pointer: coarse)': TOGGLE_TURN");
    // At rest it points along the reading direction (mirrored under RTL,
    // with the same function list in both states so the turn stays a turn).
    const turn = datePicker.calendar.monthYearToggle.chevronTurnDegrees;
    expect(chevron).toContain(`default: 'rotate(-${turn}deg)'`);
    expect(chevron).toContain(
      `':is([dir="rtl"] *)': 'scaleX(-1) rotate(-${turn}deg)'`,
    );
    const open = declarations(source, 'titleChevronOpen');
    expect(open).toContain("default: 'rotate(0deg)'");
    expect(open).toContain("':is([dir=\"rtl\"] *)': 'scaleX(-1) rotate(0deg)'");
    expect(source).toContain(
      "const TOGGLE_DURATION = durationVars['--duration-medium-min']",
    );
    expect(source).toContain(
      "const TOGGLE_ENTRANCE = easeVars['--ease-entrance']",
    );
    expect(source).toContain("const TOGGLE_EXIT = easeVars['--ease-exit']");
    expect(source).toContain("const TOGGLE_TURN = easeVars['--ease-move']");
    // In the Storybook theme, neutral, the duration token nearest the
    // measured 250 ms is --duration-medium-min, at 225 ms. The scale is read
    // from neutral's source, so a change to it is a change here.
    const toggle = datePicker.calendar.monthYearToggle;
    const neutralSource = readFileSync(
      'packages/themes/neutral/src/neutralTheme.ts',
      'utf8',
    );
    const motion = /motion:\s*\{([^}]*)\}/.exec(neutralSource)?.[1] ?? '';
    const scale = Object.fromEntries(
      motion.split(',').map(entry => {
        const [name, value] = entry.split(':').map(part => part.trim());
        return [name, Number(value)];
      }),
    ) as {fast: number; medium: number; slow: number; ratio: number};
    const steps = Object.entries(expandMotionScale(scale))
      .filter(([name]) => name.startsWith('--duration-'))
      .map(([name, value]) => ({name, ms: Number.parseFloat(value)}));
    const nearest = steps.reduce((best, step) =>
      Math.abs(step.ms - toggle.fadeMs) < Math.abs(best.ms - toggle.fadeMs)
        ? step
        : best,
    );
    expect([toggle.fadeMs, nearest.name, nearest.ms]).toEqual([
      250,
      '--duration-medium-min',
      225,
    ]);
    // Both fields write the table's quarter turn as a literal.
    for (const field of [
      'TouchDateField.tsx',
      '../DateTimeInput/TouchDateTimeField.tsx',
    ]) {
      expect(read(field)).toContain(`rotate(-${toggle.chevronTurnDegrees}deg)`);
    }
  });

  /**
   * Everything in the swap runs for the same time, the chevron included, so it
   * reads as one change. That time is today's token with a mouse, and the
   * toggle's token under a finger.
   */
  it('runs the whole swap on one duration', () => {
    const source = read('TouchDateField.tsx');
    const styles = source.slice(
      source.indexOf('const styles = stylex.create('),
    );
    // The arrows, Reset, the weekday row, the layer beneath, the layer
    // above, and the chevron (whose turn also reads the reduced-motion
    // factor).
    expect(
      styles.match(/default: (?:SWAP_DURATION|`calc\(\$\{SWAP_DURATION\})/g),
    ).toHaveLength(6);
    expect(
      styles.match(
        /'@media \(pointer: coarse\)': (?:TOGGLE_DURATION|`calc\(\$\{TOGGLE_DURATION\})/g,
      ),
    ).toHaveLength(6);
    // And no leftover hand-rolled timing beside them.
    expect(styles).not.toContain('PANEL_FADE_MS');
    expect(source).toContain(
      "const SWAP_DURATION = durationVars['--duration-fast']",
    );
    expect(source).toContain(
      "const TOGGLE_DURATION = durationVars['--duration-medium-min']",
    );
  });

  it('a finger\u2019s tapped day selects at once; a mouse or pen selection keeps the fade, in any presentation', () => {
    // UIDatePicker takes a tap's selection at once
    // (datePicker.calendar.selection.tapAnimates). MonthScroller, the calendar
    // of a mouse or a pen, always fades; the pager fades a mouse's or a pen's
    // pick from its pointer type.
    const pane = read('MonthScroller.tsx');
    const puck = declarations(pane, 'puck');
    expect(puck.some(line => line.startsWith('transition'))).toBe(false);
    expect(declarations(pane, 'puckFade')).toContain(
      "transitionProperty: 'background-color, color, border-color'",
    );
    expect(declarations(pane, 'puckFade')).toContain(
      "transitionDuration: durationVars['--duration-fast']",
    );
    // MonthScroller.tsx also defines the prop, so this matches the attribute.
    expect(read('MonthScroller.tsx')).toMatch(/^\s+hasSelectionFade$/m);
    expect(read('MonthPager.tsx')).not.toContain('hasSelectionFade');
  });

  it('under the touch presentation, a mouse or pen pick keeps the fade', () => {
    renderAndOpen();
    const day = pane('March 2026').querySelector<HTMLElement>(
      '[data-date="2026-03-12"]',
    );
    const puck = day?.firstElementChild as HTMLElement | null;
    if (day == null || puck == null) {
      throw new Error('no day');
    }
    const resting = puck.className;
    const press = (pointerType: string) => {
      const event = new Event('pointerdown', {bubbles: true});
      Object.assign(event, {pointerType});
      act(() => {
        day.dispatchEvent(event);
      });
      return puck.className;
    };
    // A finger's press leaves the puck as it rests; a mouse's or a pen's
    // gives it the fade before the selection lands.
    expect(press('touch')).toBe(resting);
    expect(press('pen')).not.toBe(resting);
    expect(press('mouse')).not.toBe(resting);
    expect(press('touch')).toBe(resting);
  });

  it('in the scroller presentation, a finger\u2019s tap selects at once and a mouse pick fades', () => {
    stubTouchscreenLaptop();
    renderAndOpen(
      <Controlled initial="2026-03-21" presentation="bottom-sheet" />,
    );
    const day = pane('March 2026').querySelector<HTMLElement>(
      '[data-date="2026-03-12"]',
    );
    const puck = day?.firstElementChild as HTMLElement | null;
    if (day == null || puck == null) {
      throw new Error('no day');
    }
    // The scroller fades a pick before any press: a keyboard pick fades.
    const resting = puck.className;
    const press = (pointerType: string) => {
      const event = new Event('pointerdown', {bubbles: true});
      Object.assign(event, {pointerType});
      act(() => {
        day.dispatchEvent(event);
      });
      return puck.className;
    };
    expect(press('touch')).not.toBe(resting);
    expect(press('mouse')).toBe(resting);
    expect(press('pen')).toBe(resting);
  });

  it('under a finger: cross-fades the DateTimeInput sheet\u2019s month/year toggle on the same clock', () => {
    const source = read('../DateTimeInput/TouchDateTimeField.tsx');
    // The calendar and the wheels cross-fade, and the header's actions fade,
    // on the toggle's clock under a finger; with a mouse the swap stays
    // instant.
    for (const object of ['touchDateSurface', 'touchHeaderActions']) {
      const lines = declarations(source, object);
      expect(lines).toContain("default: 'none'");
      expect(lines).toContain(
        "'@media (pointer: coarse)': 'opacity, visibility'",
      );
      expect(lines).toContain("'@media (pointer: coarse)': TOGGLE_DURATION");
      expect(lines).toContain("'@media (pointer: coarse)': TOGGLE_ENTRANCE");
      expect(declarations(source, `${object}Hidden`)).toContain(
        "'@media (pointer: coarse)': TOGGLE_EXIT",
      );
    }
    const chevron = declarations(source, 'touchTitleChevron');
    expect(chevron).toContain("'@media (pointer: coarse)': TOGGLE_TURN");
    // The turn reads the theme's reduced-motion factor and settle, as
    // DateInput's chevron does: under a theme's reduced motion it lands at
    // once, and its transition still ends.
    expect(chevron).toContainEqual(
      expect.stringMatching(
        /^'@media \(pointer: coarse\)': `calc\(\$\{TOGGLE_DURATION\} \* \$\{reducedMotionTransform\.factor\} \+ \$\{reducedMotionTransform\.settle\}\)`$/,
      ),
    );
    expect(declarations(source, 'touchTitleChevronOpen')).toContain(
      "default: 'rotate(0deg)'",
    );
    expect(source).toContain('ref={titleRef}');
  });

  it('follows design:reduced-motion: a mouse at once, a touch screen the policy\u2019s cross-fade, no turn', () => {
    const source = read('TouchDateField.tsx');
    const styles = source.slice(
      source.indexOf('const styles = stylex.create('),
    );
    // The policy's two keys (motion/reducedMotion.ts) come last in each
    // property, so they win over the finger's value. A touch screen
    // cross-fades; otherwise the change is at once.
    expect(styles).not.toContain("'@media (prefers-reduced-motion: reduce)': ");
    const fadeKey =
      "'@media (prefers-reduced-motion: reduce) and (pointer: coarse)':";
    const instantKey =
      "'@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':";
    // Five fades plus the layer beneath take the policy's duration; the
    // chevron does not turn.
    expect(
      styles.match(
        /'@media \(prefers-reduced-motion: reduce\) and \(pointer: coarse\)':\s*reducedMotionFadeConsts\.duration/g,
      ),
    ).toHaveLength(5);
    expect(styles.split(instantKey).length - 1).toBe(6);
    expect(styles.split(fadeKey).length - 1).toBeGreaterThanOrEqual(6);
    const chevron = declarations(source, 'titleChevron').join('\n');
    expect(chevron).toContain(
      "'@media (prefers-reduced-motion: reduce) and (pointer: coarse)': '0s'",
    );
    // The turn lands at the dip's middle (useMonthYearToggle), not on a delay.
    expect(chevron.includes('transitionDelay')).toBe(false);
    expect(source).toContain('useMergedRefs(monthYearButtonRef, titleRef)');
  });

  it('keeps the virtual keyboard down on the touch field', () => {
    const source = read('TouchDateField.tsx');
    // readOnly alone still opens the keyboard on some Android browsers.
    expect(source).toContain('readOnly');
    expect(source).toContain('inputMode="none"');
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Timestamp.test.tsx
 * @input Uses Timestamp, Testing Library, and mocked browser APIs
 * @output Regression coverage for formatting and the focusable details trigger,
 *   and counts of the date formatters a render and an opened card build
 * @position Colocated Timestamp behavior and accessibility tests
 */

import 'temporal-polyfill/full/global';
import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterAll,
  afterEach,
  onTestFinished,
} from 'vitest';
import {
  render,
  screen,
  act,
  waitFor,
  fireEvent,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Profiler} from 'react';
import * as stylex from '@stylexjs/stylex';
import {hydrateRoot, type Root} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {Timestamp} from './Timestamp';
import {formatInstant} from './formatInstant';
import {formatRelativeTime} from './formatRelativeTime';
import {formatTooltipLines} from './tooltipEntries';
import {__resetLiveRegionsForTest} from '../hooks/useAnnounce';
import {InternationalizationProvider} from '../i18n';
import type {CalendarSystem} from '../utils/calendarSystem';
import {withChineseTemporalAheadOfIntl} from '../__tests__/temporalAheadOfIntl';
import {__resetDevWarnings} from '../utils/devWarning';
import type {ComponentIconMap} from '../Icon/index';
import {defineTheme} from '../theme/defineTheme';
import {Theme} from '../theme/Theme';
import {LinkProvider} from '../Link/LinkProvider';

/** Local midnight that starts the previous calendar day, in seconds. */
function startOfPreviousLocalDay(): number {
  const now = new Date();
  return (
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime() /
    1000
  );
}

let slotThemeCount = 0;

async function openTimestampHoverCard(): Promise<HTMLElement> {
  const timestamp = document.querySelector('time');
  if (timestamp == null) {
    throw new Error('Expected Timestamp to render a <time> element');
  }
  await userEvent.hover(timestamp);
  await waitFor(() => {
    expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
  });

  return screen.getByRole('dialog', {hidden: true});
}

/** The long name of a zone at an instant, as Intl spells it in en-US. */
function longZoneName(timeZone?: string, at: Date = new Date()): string {
  return (
    new Intl.DateTimeFormat('en-US', {timeZoneName: 'long', timeZone})
      .formatToParts(at)
      .find(part => part.type === 'timeZoneName')?.value ?? ''
  );
}

describe('Timestamp', () => {
  // The hover card is loaded lazily (React.lazy + Suspense), so its chunk
  // resolves asynchronously the first time a card renders. Warm the module
  // cache once up front so findByRole('dialog') never races the cold import's
  // resolution against its default 1s timeout.
  beforeAll(async () => {
    await import('./TimestampHoverCard');
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-25T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // A relative timestamp's name starts with the words it shows, so a control
  // named from its content keeps those words in its name (WCAG 2.5.3, FR5).
  describe('label in name', () => {
    const TWO_HOURS_AGO = '2026-03-25T10:00:00Z';

    it('pauses a live refresh while a control it names has focus, keeping its words and name in step', () => {
      const now = Date.now() / 1000;
      render(
        <>
          <button type="button">
            Pushed <Timestamp value={now - 5} format="relative" isLive />
          </button>
          <button type="button">Elsewhere</button>
        </>,
      );
      const pushed = screen.getByRole('button', {name: /^Pushed/});
      act(() => {
        pushed.focus();
      });
      act(() => {
        vi.advanceTimersByTime(30_000);
      });
      // Neither the words nor the name change under the focused control.
      expect(pushed).toHaveTextContent('Pushed now');
      expect(pushed).toHaveAccessibleName(/^Pushed now, /);

      act(() => {
        screen.getByRole('button', {name: 'Elsewhere'}).focus();
      });
      expect(pushed).toHaveTextContent('Pushed 35 seconds ago');
      expect(pushed).toHaveAccessibleName(/^Pushed 35 seconds ago, /);
    });

    it('keeps ticking inside a focused control that has a name of its own', () => {
      const now = Date.now() / 1000;
      render(
        <button type="button" aria-label="Latest push">
          Pushed <Timestamp value={now - 5} format="relative" isLive />
        </button>,
      );
      const button = screen.getByRole('button', {name: 'Latest push'});
      act(() => {
        button.focus();
      });
      act(() => {
        vi.advanceTimersByTime(30_000);
      });
      expect(button).toHaveTextContent('Pushed 35 seconds ago');
    });

    it('keeps ticking inside a focused log region', () => {
      const now = Date.now() / 1000;
      render(
        <div role="log" tabIndex={0} aria-label="Activity">
          Pushed <Timestamp value={now - 5} format="relative" isLive />
        </div>,
      );
      const log = screen.getByRole('log');
      act(() => {
        log.focus();
      });
      act(() => {
        vi.advanceTimersByTime(30_000);
      });
      expect(log).toHaveTextContent('Pushed 35 seconds ago');
    });

    it('names a standalone relative timestamp by its visible text, then the full date', () => {
      render(
        <Timestamp
          value={TWO_HOURS_AGO}
          format="relative"
          hasTooltip={false}
          data-testid="ts"
        />,
      );
      const time = screen.getByTestId('ts');
      const label = time.getAttribute('aria-label') ?? '';
      expect(time.textContent).toBe('2 hours ago');
      expect(label.startsWith('2 hours ago, ')).toBe(true);
      expect(label).toContain('2026');
    });

    it('keeps the visible words in the name of a button that contains it', () => {
      render(
        <button type="button">
          Pushed <Timestamp value={TWO_HOURS_AGO} format="relative" />
        </button>,
      );
      expect(screen.getByRole('button')).toHaveAccessibleName(
        /^Pushed 2 hours ago, .*2026/,
      );
    });

    it('keeps the visible words in the name of a radio whose label contains it', () => {
      render(
        <label>
          <input type="radio" name="version" />
          Pushed{' '}
          <Timestamp
            value={TWO_HOURS_AGO}
            format="relative_short"
            hasTooltip={false}
          />
        </label>,
      );
      expect(screen.getByRole('radio')).toHaveAccessibleName(
        /^Pushed 2h ago, .*2026/,
      );
    });
  });

  it('renders a <time> element with ISO datetime attribute', () => {
    render(
      <Timestamp
        value="2026-03-25T10:00:00Z"
        format="date_time"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.tagName).toBe('TIME');
    expect(el.getAttribute('datetime')).toBe('2026-03-25T10:00:00.000Z');
  });

  it('renders relative format for recent times', () => {
    const twoHoursAgo = Date.now() / 1000 - 7200;
    render(<Timestamp value={twoHoursAgo} format="relative" />);
    expect(screen.getByText('2 hours ago')).toBeInTheDocument();
  });

  it('does not round a tier up past its own boundary', () => {
    // Just under each threshold the count must stay within the tier, e.g.
    // 59.98 minutes is "59 minutes ago", never "60 minutes ago".
    const {rerender} = render(
      <Timestamp value={Date.now() / 1000 - 3599} format="relative" />,
    );
    expect(screen.getByText('59 minutes ago')).toBeInTheDocument();

    rerender(<Timestamp value={Date.now() / 1000 - 86399} format="relative" />);
    expect(screen.getByText('23 hours ago')).toBeInTheDocument();

    // A day short of a calendar month stays in days: Feb 26 on Mar 25.
    rerender(
      <Timestamp
        value={new Date(2026, 1, 26, 12).getTime() / 1000}
        format="relative"
      />,
    );
    expect(screen.getByText('27 days ago')).toBeInTheDocument();

    // Same guarantee on the future side.
    rerender(<Timestamp value={Date.now() / 1000 + 3599} format="relative" />);
    expect(screen.getByText('in 59 minutes')).toBeInTheDocument();
  });

  it('renders "now" for very recent times', () => {
    const fiveSecondsAgo = Date.now() / 1000 - 5;
    render(<Timestamp value={fiveSecondsAgo} format="relative" />);
    expect(screen.getByText('now')).toBeInTheDocument();
  });

  it('renders "now" for the current instant (not a future phrase)', () => {
    // A value equal to "right now". Because the internal `now` baseline is
    // captured at render time, it can lag the value by a fraction of a second,
    // producing a tiny negative delta that must not be treated as the future.
    render(<Timestamp value={Date.now() / 1000} format="relative" />);
    expect(screen.queryByText(/^in /)).not.toBeInTheDocument();
    expect(screen.getByText('now')).toBeInTheDocument();
  });

  it('renders "now" for a value a hair in the future (clock skew)', () => {
    // Real-world clock / captured-now skew can make a current-ish value land a
    // fraction of a second in the future relative to the component's internal
    // `now`. This must read as the present ("now"), never "in a few
    // seconds". Regression test for the right-now -> future-phrase bug.
    const aHairInTheFuture = Date.now() / 1000 + 0.6;
    render(<Timestamp value={aHairInTheFuture} format="relative" />);
    expect(screen.queryByText(/^in /)).not.toBeInTheDocument();
    expect(screen.getByText('now')).toBeInTheDocument();
  });

  it('renders "yesterday" for times ~1 day ago', () => {
    const yesterday = startOfPreviousLocalDay();
    render(<Timestamp value={yesterday} format="relative" />);
    expect(screen.getByText('yesterday')).toBeInTheDocument();
  });

  it('says "yesterday" only for the previous calendar day', () => {
    // Local-time constructors keep the calendar days fixed in any zone.
    const now = new Date(2026, 11, 14, 11, 41, 55);
    // 47h56m back, but two calendar days back.
    expect(
      formatRelativeTime(
        new Date(2026, 11, 12, 11, 45, 38),
        now,
        'en-US',
        'long',
      ),
    ).toBe('2 days ago');
    expect(
      formatRelativeTime(
        new Date(2026, 11, 12, 11, 33, 2),
        now,
        'en-US',
        'long',
      ),
    ).toBe('2 days ago');
    // 25h back, on the previous calendar day.
    expect(
      formatRelativeTime(
        new Date(2026, 11, 13, 10, 41, 55),
        now,
        'en-US',
        'long',
      ),
    ).toBe('yesterday');
    // Two instants on the same calendar day read the same.
    expect(
      formatRelativeTime(
        new Date(2026, 11, 11, 23, 10),
        new Date(2026, 11, 14, 0, 0),
        'en-US',
        'long',
      ),
    ).toBe('3 days ago');
    expect(
      formatRelativeTime(
        new Date(2026, 11, 11, 23, 0),
        new Date(2026, 11, 14, 0, 0),
        'en-US',
        'long',
      ),
    ).toBe('3 days ago');
    // The compact form counts the same calendar days and stays numeric.
    expect(
      formatRelativeTime(
        new Date(2026, 11, 12, 11, 45, 38),
        now,
        'en-US',
        'narrow',
      ),
    ).toBe('2d ago');
    expect(
      formatRelativeTime(
        new Date(2026, 11, 13, 10, 41, 55),
        now,
        'en-US',
        'narrow',
      ),
    ).toBe('1d ago');
  });

  describe('months and years are calendar months', () => {
    // Local-time constructors keep the calendar dates fixed in any zone.
    const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
    const relative = (date: Date, now: Date, style: 'long' | 'narrow') =>
      formatRelativeTime(date, now, 'en-US', style);

    it.each([
      // [instant, now, long, narrow]
      [at(2026, 6, 25), at(2026, 12, 22), '5 months ago', '5mo ago'],
      [at(2026, 6, 22), at(2026, 12, 22), '6 months ago', '6mo ago'],
      [at(2025, 12, 27), at(2026, 12, 22), '11 months ago', '11mo ago'],
      [at(2025, 12, 23), at(2026, 12, 22), '11 months ago', '11mo ago'],
      [at(2025, 12, 22), at(2026, 12, 22), '1 year ago', '1y ago'],
      [at(2024, 12, 23), at(2026, 12, 22), '1 year ago', '1y ago'],
      [at(2024, 12, 22), at(2026, 12, 22), '2 years ago', '2y ago'],
    ])('reads %s seen on %s as "%s"', (date, now, long, narrow) => {
      expect(relative(date, now, 'long')).toBe(long);
      expect(relative(date, now, 'narrow')).toBe(narrow);
    });

    it('never reads 12 months: twelve calendar months are a year', () => {
      const now = at(2026, 12, 22);
      for (let days = 330; days <= 366; days++) {
        const date = new Date(now);
        date.setDate(date.getDate() - days);
        expect(relative(date, now, 'long')).not.toBe('12 months ago');
        expect(relative(date, now, 'narrow')).not.toBe('12mo ago');
      }
    });

    it('clamps a month end to the shorter month', () => {
      expect(relative(at(2027, 1, 31), at(2027, 2, 28), 'long')).toBe(
        '1 month ago',
      );
      expect(relative(at(2027, 1, 31), at(2027, 2, 27), 'long')).toBe(
        '27 days ago',
      );
      expect(relative(at(2027, 3, 31), at(2027, 4, 30), 'long')).toBe(
        '1 month ago',
      );
    });

    it('counts a leap day as the end of February', () => {
      expect(relative(at(2028, 2, 29), at(2029, 2, 28), 'long')).toBe(
        '1 year ago',
      );
      expect(relative(at(2028, 2, 28), at(2029, 2, 27), 'long')).toBe(
        '11 months ago',
      );
      // 365 days in a leap year is a day short of a calendar year.
      expect(relative(at(2028, 1, 1), at(2028, 12, 31), 'long')).toBe(
        '11 months ago',
      );
    });

    it('reads the days just under a month in days, and a whole month as a month', () => {
      // Mar 1 to Mar 31 is 30 days and no whole month; Mar 1 to Apr 1 is one.
      expect(relative(at(2026, 3, 1), at(2026, 3, 31), 'long')).toBe(
        '30 days ago',
      );
      // The short form counts the same calendar days, across the 8 Mar
      // daylight-saving change in zones that have one.
      expect(relative(at(2026, 3, 1), at(2026, 3, 31), 'narrow')).toBe(
        '30d ago',
      );
      expect(relative(at(2026, 3, 1), at(2026, 4, 1), 'long')).toBe(
        '1 month ago',
      );
    });

    it('counts the future the same way', () => {
      const now = at(2026, 6, 25);
      expect(relative(at(2026, 12, 22), now, 'long')).toBe('in 5 months');
      expect(relative(at(2026, 12, 22), now, 'narrow')).toBe('in 5mo');
      expect(relative(at(2027, 6, 24), now, 'long')).toBe('in 11 months');
      expect(relative(at(2027, 6, 25), now, 'long')).toBe('in 1 year');
    });

    it('counts calendar months across daylight-saving changes', () => {
      const originalTZ = process.env.TZ;
      process.env.TZ = 'America/New_York';
      try {
        // 8 Mar 2026 springs forward: Feb 8 00:30 to Mar 8 00:30 is a month.
        expect(
          relative(
            new Date(2026, 1, 8, 0, 30),
            new Date(2026, 2, 8, 0, 30),
            'long',
          ),
        ).toBe('1 month ago');
        // 1 Nov 2026 falls back: Oct 1 23:30 to Nov 1 00:10 is a month.
        expect(
          relative(
            new Date(2026, 9, 1, 23, 30),
            new Date(2026, 10, 1, 0, 10),
            'long',
          ),
        ).toBe('1 month ago');
      } finally {
        if (originalTZ === undefined) {
          delete process.env.TZ;
        } else {
          process.env.TZ = originalTZ;
        }
      }
    });
  });

  it('counts calendar days across daylight-saving changes', () => {
    const originalTZ = process.env.TZ;
    process.env.TZ = 'America/New_York';
    try {
      // Clocks go back on 1 Nov 2026: 24h30m back, but the same day.
      expect(
        formatRelativeTime(
          new Date(2026, 10, 1, 0, 10),
          new Date(2026, 10, 1, 23, 40),
          'en-US',
          'long',
        ),
      ).toBe('24 hours ago');
      // Clocks go forward on 8 Mar 2026: both instants are on 6 Mar.
      const now = new Date(2026, 2, 9, 0, 0);
      expect(
        formatRelativeTime(new Date(2026, 2, 6, 23, 10), now, 'en-US', 'long'),
      ).toBe('3 days ago');
      expect(
        formatRelativeTime(new Date(2026, 2, 6, 23, 0), now, 'en-US', 'long'),
      ).toBe('3 days ago');
    } finally {
      if (originalTZ === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = originalTZ;
      }
    }
  });

  // --- relative_short format ---

  describe('relative_short format', () => {
    it('renders "now" for very recent times', () => {
      render(
        <Timestamp value={Date.now() / 1000 - 5} format="relative_short" />,
      );
      expect(screen.getByText('now')).toBeInTheDocument();
    });

    it('abbreviates each past tier (s/m/h/d/mo/y)', () => {
      const {rerender} = render(
        <Timestamp value={Date.now() / 1000 - 30} format="relative_short" />,
      );
      expect(screen.getByText('30s ago')).toBeInTheDocument();

      rerender(
        <Timestamp
          value={Date.now() / 1000 - 5 * 60}
          format="relative_short"
        />,
      );
      expect(screen.getByText('5m ago')).toBeInTheDocument();

      rerender(
        <Timestamp
          value={Date.now() / 1000 - 2 * 3600}
          format="relative_short"
        />,
      );
      expect(screen.getByText('2h ago')).toBeInTheDocument();

      rerender(
        <Timestamp
          value={Date.now() / 1000 - 3 * 86400}
          format="relative_short"
        />,
      );
      expect(screen.getByText('3d ago')).toBeInTheDocument();

      rerender(
        <Timestamp
          value={Date.now() / 1000 - 90 * 86400}
          format="relative_short"
        />,
      );
      expect(screen.getByText('3mo ago')).toBeInTheDocument();

      rerender(
        <Timestamp
          value={Date.now() / 1000 - 730 * 86400}
          format="relative_short"
        />,
      );
      expect(screen.getByText('2y ago')).toBeInTheDocument();
    });

    it('uses "mo" for months so it never collides with "m" (minutes)', () => {
      // 45 days → months tier. A bare "m" here would be indistinguishable from
      // the minutes unit, so months must render as "mo".
      render(
        <Timestamp
          value={Date.now() / 1000 - 45 * 86400}
          format="relative_short"
        />,
      );
      expect(screen.getByText('1mo ago')).toBeInTheDocument();
    });

    it('renders a single day as "1d ago" (no "yesterday" idiom in short form)', () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 100000}
          format="relative_short"
        />,
      );
      expect(screen.getByText('1d ago')).toBeInTheDocument();
    });

    it('renders future times with the "in" prefix and abbreviated units', () => {
      const {rerender} = render(
        <Timestamp
          value={Date.now() / 1000 + 5 * 60}
          format="relative_short"
        />,
      );
      expect(screen.getByText('in 5m')).toBeInTheDocument();

      rerender(
        <Timestamp
          value={Date.now() / 1000 + 2 * 3600}
          format="relative_short"
        />,
      );
      expect(screen.getByText('in 2h')).toBeInTheDocument();
    });

    it('does not round a tier up past its own boundary', () => {
      const {rerender} = render(
        <Timestamp value={Date.now() / 1000 - 3599} format="relative_short" />,
      );
      expect(screen.getByText('59m ago')).toBeInTheDocument();

      rerender(
        <Timestamp value={Date.now() / 1000 - 86399} format="relative_short" />,
      );
      expect(screen.getByText('23h ago')).toBeInTheDocument();
    });

    it('treats a hair in the future as "now" (clock skew)', () => {
      render(
        <Timestamp value={Date.now() / 1000 + 2} format="relative_short" />,
      );
      expect(screen.getByText('now')).toBeInTheDocument();
    });

    it('keeps the full absolute date as the accessible name', () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 2 * 3600}
          format="relative_short"
        />,
      );
      const el = screen.getByText('2h ago');
      // Same a11y contract as the long relative form: the visible short label
      // is backed by the full absolute date for screen readers.
      expect(el).toHaveAttribute('aria-label');
      expect(el.getAttribute('aria-label')).not.toBe('2h ago');
    });
  });

  it.each([
    {format: 'relative' as const, style: 'long' as const},
    {format: 'relative_short' as const, style: 'narrow' as const},
    {format: 'auto' as const, style: 'long' as const},
  ])(
    'updates $format output when the provider locale changes',
    ({format, style}) => {
      const value = Date.now() / 1000 - 2 * 3600;
      const timestamp = (locale: string) => (
        <InternationalizationProvider locale={locale}>
          <Timestamp
            value={value}
            format={format}
            hasTooltip={false}
            data-testid="ts"
          />
        </InternationalizationProvider>
      );
      const expected = (locale: string) =>
        new Intl.RelativeTimeFormat(locale, {
          numeric: 'always',
          style,
        }).format(-2, 'hour');

      const {rerender} = render(timestamp('en-US'));
      expect(screen.getByTestId('ts')).toHaveTextContent(expected('en-US'));

      rerender(timestamp('fr-FR'));
      expect(screen.getByTestId('ts')).toHaveTextContent(expected('fr-FR'));
    },
  );

  it('localizes relative idioms from the provider locale', () => {
    const timestamp = (value: number) => (
      <InternationalizationProvider locale="fr-FR">
        <Timestamp
          value={value}
          format="relative"
          hasTooltip={false}
          data-testid="ts"
        />
      </InternationalizationProvider>
    );
    const formatter = new Intl.RelativeTimeFormat('fr-FR', {
      numeric: 'auto',
      style: 'long',
    });

    const {rerender} = render(timestamp(Date.now() / 1000 - 5));
    expect(screen.getByTestId('ts')).toHaveTextContent(
      formatter.format(0, 'second'),
    );

    rerender(timestamp(startOfPreviousLocalDay()));
    expect(screen.getByTestId('ts')).toHaveTextContent(
      formatter.format(-1, 'day'),
    );
  });

  // --- Standard display formats ---

  it('updates absolute output when the provider locale changes', () => {
    const value = '2026-01-25T12:00:00Z';
    const timestamp = (locale: string) => (
      <InternationalizationProvider locale={locale}>
        <Timestamp
          value={value}
          format="date_long"
          hasTooltip={false}
          data-testid="ts"
        />
      </InternationalizationProvider>
    );

    const {rerender} = render(timestamp('en-US'));
    expect(screen.getByTestId('ts')).toHaveTextContent('January 25, 2026');

    rerender(timestamp('de-DE'));
    expect(screen.getByTestId('ts')).toHaveTextContent('25. Januar 2026');
  });

  it.each(['full', 'date', 'date_long', 'date_weekday', 'date_time'] as const)(
    'keeps Gregorian years for the %s format under a non-Gregorian locale',
    format => {
      const value = formatInstant(
        new Date('2026-08-22T12:00:00Z'),
        format,
        'th-TH',
        {timeZone: 'UTC'},
      );
      expect(value).toContain('2026');
      expect(value).not.toContain('2569');
    },
  );

  it('keeps Gregorian years in Timestamp output under a non-Gregorian locale', () => {
    render(
      <InternationalizationProvider locale="th-TH">
        <Timestamp
          value="2026-08-22T12:00:00Z"
          format="date_long"
          hasTooltip={false}
          data-testid="ts"
        />
      </InternationalizationProvider>,
    );

    expect(screen.getByTestId('ts')).toHaveTextContent('2026');
    expect(screen.getByTestId('ts')).not.toHaveTextContent('2569');
  });

  it('renders date format', () => {
    render(
      <Timestamp value="2026-02-19T17:00:00Z" format="date" data-testid="ts" />,
    );
    const el = screen.getByTestId('ts');
    expect(el.textContent).toContain('2026');
    // Should not contain time
    expect(el.textContent).not.toContain(':');
  });

  it('renders date_weekday format with a weekday prefix', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="date_weekday"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    // Includes the year and a leading weekday abbreviation, no time portion.
    expect(el.textContent).toContain('2026');
    expect(el.textContent).not.toContain(':');
    // en-US short weekday for 2026-02-19 is "Thu"; assert a weekday word is
    // present without over-fitting the exact locale punctuation.
    expect(el.textContent).toMatch(/Mon|Tue|Wed|Thu|Fri|Sat|Sun/);
  });

  it('renders date_long format with a full month name', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="date_long"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    // Long-month shape: full month name, year, no time portion.
    expect(el.textContent).toContain('February');
    expect(el.textContent).toContain('2026');
    expect(el.textContent).not.toContain(':');
  });

  it('renders date_time format', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="date_time"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.textContent).toContain('2026');
    // Should contain a colon for the time portion
    expect(el.textContent).toContain(':');
  });

  it('renders time format', () => {
    render(
      <Timestamp value="2026-02-19T17:00:00Z" format="time" data-testid="ts" />,
    );
    const el = screen.getByTestId('ts');
    // Should contain time but not year
    expect(el.textContent).toContain(':');
    expect(el.textContent).not.toContain('2026');
  });

  // --- System formats ---

  it('renders system_date format', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="system_date"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.textContent).toMatch(/2026-02-\d{2}/);
  });

  it('renders system_date_time format', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="system_date_time"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.textContent).toMatch(/2026-02-\d{2} \d{2}:\d{2}:\d{2}/);
  });

  it('renders system_time format', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="system_time"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
  });

  it('renders unix_seconds format as whole epoch seconds (zone-independent)', () => {
    // 2026-02-19T17:00:00Z is 1771520400 seconds since the epoch. The value is
    // absolute, so it is the same regardless of the viewer's zone.
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="unix_seconds"
        data-testid="ts"
      />,
    );
    expect(screen.getByTestId('ts').textContent).toBe('1771520400');
  });

  it('renders unix_seconds from a Unix-seconds value input unchanged', () => {
    render(
      <Timestamp value={1771520400} format="unix_seconds" data-testid="ts" />,
    );
    expect(screen.getByTestId('ts').textContent).toBe('1771520400');
  });

  // --- Auto format ---

  it('auto format uses relative for recent times', () => {
    const oneHourAgo = Date.now() / 1000 - 3600;
    render(<Timestamp value={oneHourAgo} format="auto" />);
    expect(screen.getByText('1 hour ago')).toBeInTheDocument();
  });

  it('auto format uses date_time for old times', () => {
    const oldDate = '2026-01-01T12:00:00Z';
    render(<Timestamp value={oldDate} format="auto" data-testid="ts" />);
    const el = screen.getByTestId('ts');
    expect(el.textContent).toContain('2026');
    expect(el.textContent).not.toContain('ago');
  });

  // --- Accessibility ---

  it('sets aria-label with full absolute time in relative mode', () => {
    const oneHourAgo = Date.now() / 1000 - 3600;
    render(
      <Timestamp
        value={oneHourAgo}
        format="relative"
        hasTooltip={false}
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.getAttribute('aria-label')).toBeTruthy();
    expect(el.getAttribute('aria-label')).toContain('2026');
  });

  it('does not set aria-label in non-relative mode', () => {
    render(
      <Timestamp
        value="2026-02-19T17:00:00Z"
        format="date_time"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.getAttribute('aria-label')).toBeNull();
  });

  // Timezone abbreviations like "PST" or "GMT+2" are unexpanded abbreviations
  // to a screen-reader user (WCAG 3.1.4) — the AT-facing aria-label must spell
  // the timezone out in full, while visible text keeps the compact short form.
  it('uses the long timezone name in the aria-label (WCAG 3.1.4)', () => {
    const oneHourAgo = new Date(Date.now() - 3600 * 1000);
    render(
      <Timestamp
        value={oneHourAgo.getTime() / 1000}
        format="relative"
        hasTooltip={false}
        data-testid="ts"
      />,
    );

    const longTz =
      new Intl.DateTimeFormat('en', {timeZoneName: 'long'})
        .formatToParts(oneHourAgo)
        .find(p => p.type === 'timeZoneName')?.value ?? '';
    expect(longTz).not.toBe('');
    expect(screen.getByTestId('ts').getAttribute('aria-label')).toContain(
      longTz,
    );
  });

  it('keeps the short timezone form in visible text when isTimezoneShown', () => {
    const date = new Date('2026-03-25T10:00:00Z');
    render(
      <Timestamp
        value="2026-03-25T10:00:00Z"
        format="time"
        isTimezoneShown
        data-testid="ts"
      />,
    );

    const tzPart = (form: 'short' | 'long') =>
      new Intl.DateTimeFormat('en', {timeZoneName: form})
        .formatToParts(date)
        .find(p => p.type === 'timeZoneName')?.value ?? '';
    const text = screen.getByTestId('ts').textContent ?? '';
    expect(text).toContain(tzPart('short'));
    expect(text).not.toContain(tzPart('long'));
  });

  // --- Input handling ---

  it('accepts Unix timestamp in seconds', () => {
    render(<Timestamp value={1740000000} format="date" data-testid="ts" />);
    const el = screen.getByTestId('ts');
    expect(el.getAttribute('datetime')).toBeTruthy();
  });

  it('accepts ISO string', () => {
    render(
      <Timestamp
        value="2026-03-25T10:00:00Z"
        format="date_time"
        data-testid="ts"
      />,
    );
    const el = screen.getByTestId('ts');
    expect(el.getAttribute('datetime')).toBe('2026-03-25T10:00:00.000Z');
  });

  // --- Live updates ---

  it('live updates relative time', () => {
    const now = Date.now() / 1000;
    render(<Timestamp value={now - 5} format="relative" isLive />);
    expect(screen.getByText('now')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText('35 seconds ago')).toBeInTheDocument();
  });

  // --- Ref ---

  it('forwards ref', () => {
    const ref = {current: null as HTMLTimeElement | null};
    render(
      <Timestamp ref={ref} value="2026-03-25T10:00:00Z" format="date_time" />,
    );
    expect(ref.current).toBeInstanceOf(HTMLTimeElement);
  });

  // --- Test ID ---

  it('spreads data-testid', () => {
    render(
      <Timestamp
        value="2026-03-25T10:00:00Z"
        format="date_time"
        data-testid="my-timestamp"
      />,
    );
    expect(screen.getByTestId('my-timestamp')).toBeInTheDocument();
  });

  // --- Future dates ---

  it('handles future dates in relative mode', () => {
    const oneHourFromNow = Date.now() / 1000 + 3600;
    render(<Timestamp value={oneHourFromNow} format="relative" />);
    expect(screen.getByText('in 1 hour')).toBeInTheDocument();
  });

  it('renders "now" for a value a few seconds in the future (clock skew)', () => {
    // Beyond the sub-second render lag but still within the skew tolerance: a
    // value ~20s ahead of our clock is almost always skew (the value's clock
    // running fast), not a genuine future event, so it should read as the
    // present rather than "in a few seconds".
    const twentySecondsFromNow = Date.now() / 1000 + 20;
    render(<Timestamp value={twentySecondsFromNow} format="relative" />);
    expect(screen.queryByText(/^in /)).not.toBeInTheDocument();
    expect(screen.getByText('now')).toBeInTheDocument();
  });

  it('renders a genuine near-future time beyond the skew tolerance with the native formatter', () => {
    // Past the skew window — this is a real upcoming time, not clock drift.
    const fortyFiveSecondsFromNow = Date.now() / 1000 + 45;
    render(
      <Timestamp
        value={fortyFiveSecondsFromNow}
        format="relative"
        hasTooltip={false}
      />,
    );
    expect(
      screen.getByText(
        new Intl.RelativeTimeFormat('en', {
          numeric: 'always',
          style: 'long',
        }).format(45, 'second'),
      ),
    ).toBeInTheDocument();
  });

  // --- Long-ago relative ---

  it('renders months ago for dates older than 30 days', () => {
    const threeMonthsAgo = Date.now() / 1000 - 90 * 86400;
    render(<Timestamp value={threeMonthsAgo} format="relative" />);
    expect(screen.getByText('3 months ago')).toBeInTheDocument();
  });

  it('renders years ago for dates older than 365 days', () => {
    const twoYearsAgo = Date.now() / 1000 - 730 * 86400;
    render(<Timestamp value={twoYearsAgo} format="relative" />);
    expect(screen.getByText('2 years ago')).toBeInTheDocument();
  });

  // --- Auto threshold ---

  it('respects custom autoThreshold', () => {
    const twoHoursAgo = Date.now() / 1000 - 7200;
    render(
      <Timestamp value={twoHoursAgo} format="auto" autoThreshold={3600} />,
    );
    const el = screen.getByRole('time');
    expect(el.textContent).not.toContain('ago');
  });

  // --- Invalid values ---

  it('renders nothing instead of crashing on an unparseable string value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const {container} = render(
        <Timestamp value="not-a-date" data-testid="ts" />,
      );
      expect(container).toBeEmptyDOMElement();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('could not parse value'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('renders nothing instead of crashing on a NaN value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const {container} = render(<Timestamp value={NaN} data-testid="ts" />);
      expect(container).toBeEmptyDOMElement();
    } finally {
      warn.mockRestore();
    }
  });

  // --- Hover card keyboard reachability (WCAG 1.4.13 / 2.1.1) ---

  describe('hover card keyboard reachability', () => {
    const originalMatches = HTMLElement.prototype.matches;
    const originalShowPopover = HTMLElement.prototype.showPopover;
    const originalHidePopover = HTMLElement.prototype.hidePopover;

    beforeEach(() => {
      // The card content renders inline in a (mocked) popover; real timers let
      // RTL's findBy* and the async paths resolve (the outer beforeEach
      // installs fake timers, which would stall them).
      vi.useRealTimers();

      // Match HoverCard's Popover API mock so dismissal can observe which
      // layer is actually open, including the copy button's nested tooltip.
      const openPopovers = new WeakSet<HTMLElement>();
      HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
        openPopovers.add(this);
      });
      HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
        openPopovers.delete(this);
      });

      // jsdom does not derive :focus-visible from keyboard focus for a <time>
      // element; treat the focused element as focus-visible so the card's
      // keyboard-focus path can be exercised.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (HTMLElement.prototype as any).matches = function (
        selector: string,
      ): boolean {
        if (selector === ':popover-open') {
          return openPopovers.has(this);
        }
        if (selector === ':focus-visible') {
          return this === document.activeElement;
        }
        return originalMatches.call(this, selector);
      };
    });

    afterEach(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (HTMLElement.prototype as any).matches = originalMatches;
      HTMLElement.prototype.showPopover = originalShowPopover;
      HTMLElement.prototype.hidePopover = originalHidePopover;
    });

    it("keeps a caller's tabIndex while the hover card is attached (FR9)", async () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          tabIndex={-1}
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '-1');
      await openTimestampHoverCard();
      expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '-1');
    });

    it('makes the <time> element focusable while the hover card is attached', () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '0');
    });

    it.each([
      ['relative', {format: 'relative'}],
      ['relative_short', {format: 'relative_short'}],
      ['auto', {format: 'auto'}],
      ['configured absolute', {format: 'date_time', tooltipEntries: [{}]}],
    ] as const)(
      'names the %s details card from the tab stop only while it is open',
      async (_, props) => {
        render(
          <Timestamp
            value={Date.now() / 1000 - 3600}
            {...props}
            data-testid="ts"
          />,
        );
        const trigger = screen.getByTestId('ts');
        expect(trigger).toHaveAttribute('tabindex', '0');
        expect(trigger).not.toHaveAttribute('aria-controls');
        act(() => trigger.focus());
        const card = await screen.findByRole('dialog', {hidden: true});
        await waitFor(() => {
          expect(trigger).toHaveAttribute('aria-controls', card.id);
        });
        // The time role supports neither aria-haspopup nor aria-expanded, and
        // the time keeps its own role.
        expect(trigger).not.toHaveAttribute('aria-haspopup');
        expect(trigger).not.toHaveAttribute('aria-expanded');
        expect(trigger).not.toHaveAttribute('role');
        expect(trigger.closest('.astryx-timestamp')).not.toHaveAttribute(
          'aria-haspopup',
        );
      },
    );

    it('shows the hover card when the timestamp receives keyboard focus', async () => {
      const user = userEvent.setup();
      render(
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          data-testid="ts"
        />,
      );
      const el = screen.getByTestId('ts');

      // The card carries the full absolute time in its visible form (short
      // timezone abbreviation) as its single default copyable row. The
      // aria-label spells the timezone out in full (WCAG 3.1.4), so the two
      // strings intentionally differ — compare the card against an
      // independently formatted short-form string after opening it.
      // Compare with normalized whitespace: Intl output can contain narrow
      // no-break spaces that jest-dom's matcher normalization would break on.
      const normalize = (s: string) => s.replace(/\s+/g, ' ');
      const datetime = new Date(el.getAttribute('datetime') ?? '');
      const expected = new Intl.DateTimeFormat('en', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      }).format(datetime);
      // Tab onto the timestamp — the only tab stop in the document.
      await user.tab();
      expect(el).toHaveFocus();
      await waitFor(() => {
        expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
      });
      const card = screen.getByRole('dialog', {hidden: true});
      expect(normalize(card.textContent ?? '')).toContain(normalize(expected));
      expect(el).toHaveAttribute('aria-controls', card.id);
      expect(el).not.toHaveAttribute('aria-expanded');

      // Move into the card before dismissing it: focus must return to the
      // same semantic timestamp that exposed the popup relationship.
      const copy = screen.getByRole('button', {name: /^Copy /, hidden: true});
      act(() => copy.focus());
      expect(copy).toHaveFocus();
      // The copy button's own tooltip is the topmost layer on focus.
      if (screen.queryByRole('tooltip', {hidden: true})) {
        await user.keyboard('{Escape}');
      }
      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(el).not.toHaveAttribute('aria-controls');
      });
      expect(el).toHaveFocus();
      expect(el).not.toHaveAttribute('aria-haspopup');
    });

    it('keeps the ref, caller props, and text styling when a card is attached', async () => {
      const ref = {current: null as HTMLTimeElement | null};
      const onFocus = vi.fn();
      const {rerender} = render(
        <Timestamp
          ref={ref}
          value="2026-02-19T17:00:00Z"
          format="date_time"
          tooltipEntries={[{}]}
          aria-label="Published"
          aria-controls="related-content"
          id="published-at"
          data-source="cms"
          onFocus={onFocus}
          type="body"
          color="primary"
          weight="bold"
          className="custom-timestamp"
          style={{marginInlineStart: 12}}
          data-testid="ts"
        />,
      );
      const time = screen.getByTestId('ts');
      expect(ref.current).toBe(time);
      expect(time).toHaveAttribute('aria-label', 'Published');
      expect(time).toHaveAttribute('id', 'published-at');
      expect(time).toHaveAttribute('data-source', 'cms');
      const text = time.closest('.astryx-timestamp');
      expect(text).toHaveClass('astryx-text', 'custom-timestamp');
      expect(text).toHaveAttribute('data-type', 'body');
      expect(text).toHaveAttribute('data-color', 'primary');
      expect(text).toHaveStyle({marginInlineStart: '12px'});

      act(() => time.focus());
      const card = await screen.findByRole('dialog', {hidden: true});
      await waitFor(() => {
        expect(time).toHaveAttribute(
          'aria-controls',
          `related-content ${card.id}`,
        );
      });
      expect(onFocus).toHaveBeenCalledOnce();

      rerender(
        <Timestamp
          ref={ref}
          value="2026-02-19T17:00:00Z"
          format="date_time"
          tooltipEntries={[{}]}
          hasTooltip={false}
          aria-controls="related-content"
          data-testid="ts"
        />,
      );
      expect(ref.current).toBe(screen.getByTestId('ts'));
      expect(ref.current).not.toHaveAttribute('tabindex');
      expect(ref.current).not.toHaveAttribute('aria-haspopup');
      expect(ref.current).toHaveAttribute('aria-controls', 'related-content');
      expect(
        screen.queryByRole('dialog', {hidden: true}),
      ).not.toBeInTheDocument();
    });

    it('keeps a caller aria-controls changed while the card is open', async () => {
      const props = {
        value: '2026-02-19T17:00:00Z',
        format: 'date_time',
        tooltipEntries: [{}],
        'data-testid': 'ts',
      } as const;
      const {rerender} = render(<Timestamp {...props} aria-controls="first" />);
      const time = screen.getByTestId('ts');
      act(() => time.focus());
      const card = await screen.findByRole('dialog', {hidden: true});
      await waitFor(() => {
        expect(time).toHaveAttribute('aria-controls', `first ${card.id}`);
      });

      rerender(<Timestamp {...props} aria-controls="second" />);
      await waitFor(() => {
        expect(time).toHaveAttribute('aria-controls', `second ${card.id}`);
      });

      act(() => time.blur());
      await waitFor(() => {
        expect(time).toHaveAttribute('aria-controls', 'second');
      });
    });

    it('names no card after an open card is removed and a new one attaches', async () => {
      const view = (hasTooltip: boolean) => (
        <>
          <Timestamp
            value="2026-02-19T17:00:00Z"
            format="date_time"
            tooltipEntries={[{}]}
            hasTooltip={hasTooltip}
            data-testid="ts"
          />
          <button type="button">Elsewhere</button>
        </>
      );
      const {rerender} = render(view(true));
      const time = screen.getByTestId('ts');
      act(() => time.focus());
      const card = await screen.findByRole('dialog', {hidden: true});
      await waitFor(() => {
        expect(time).toHaveAttribute('aria-controls', card.id);
      });

      // The open card unmounts without a hide. Focus then moves on, and a new
      // card attaches closed.
      rerender(view(false));
      act(() => screen.getByRole('button', {name: 'Elsewhere'}).focus());
      rerender(view(true));
      await act(async () => {});
      expect(time).toHaveAttribute('tabindex', '0');
      expect(time).not.toHaveAttribute('aria-controls');
    });

    it('keeps the default hover-card row in the viewer zone with timezoneID set', async () => {
      const user = userEvent.setup();
      const originalTZ = process.env.TZ;
      process.env.TZ = 'UTC';
      try {
        render(
          <Timestamp
            value={new Date('2026-03-25T10:00:00Z').getTime() / 1000}
            format="relative"
            timezoneID="Asia/Tokyo"
            data-testid="ts"
          />,
        );
        const el = screen.getByTestId('ts');
        await user.tab();
        expect(el).toHaveFocus();
        await waitFor(() => {
          expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
        });
        const card = screen.getByRole('dialog', {hidden: true});
        // FR7: the default row reads the viewer's zone, not the pinned one.
        expect(card.textContent).toContain('10:00:00');
        expect(card.textContent).not.toContain('19:00:00');
      } finally {
        if (originalTZ === undefined) {
          delete process.env.TZ;
        } else {
          process.env.TZ = originalTZ;
        }
      }
    });

    it('does not add a tab stop when the hover card is disabled', () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          hasTooltip={false}
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).not.toHaveAttribute('tabindex');
    });

    it('does not add a tab stop for absolute formats (no hover card)', () => {
      render(
        <Timestamp
          value="2026-02-19T17:00:00Z"
          format="date_time"
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).not.toHaveAttribute('tabindex');
    });

    it('keeps the full absolute aria-label while the hover card is attached', () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          data-testid="ts"
        />,
      );
      const time = screen.getByTestId('ts');
      const label = time.getAttribute('aria-label') ?? '';
      // The label is the visible relative text, then the full absolute date.
      expect(label.startsWith(`${time.textContent ?? ''}, `)).toBe(true);
      expect(label).toMatch(/\d{4}/);
    });

    describe('as a link (href)', () => {
      const hourAgo = () => Date.now() / 1000 - 3600;

      function RouterLink({
        to,
        ref,
        ...props
      }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
        to?: unknown;
        ref?: React.Ref<HTMLAnchorElement>;
      }) {
        return <a ref={ref} data-router-to={String(to)} {...props} />;
      }

      it('wraps the time in a link, which holds the only tab stop', async () => {
        const user = userEvent.setup();
        render(
          <Timestamp
            value={hourAgo()}
            format="relative"
            href="/comments/1"
            target="_blank"
            rel="external"
            data-testid="ts"
          />,
        );
        const time = screen.getByTestId('ts');
        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', '/comments/1');
        expect(link).toHaveAttribute('target', '_blank');
        // A new-tab link gets the safety tokens after the caller's own.
        expect(link).toHaveAttribute('rel', 'external noopener noreferrer');
        expect(link).toContainElement(time);
        expect(time).toHaveAttribute('datetime');
        expect(time).not.toHaveAttribute('tabindex');
        expect(document.querySelectorAll('[tabindex]')).toHaveLength(0);
        await user.tab();
        expect(link).toHaveFocus();
      });

      it('names the link with the words it shows, then the full date', () => {
        render(<Timestamp value={hourAgo()} format="relative" href="/c/1" />);
        expect(
          screen.getByRole('link', {name: /^1 hour ago, .*\d{4}/}),
        ).toBeInTheDocument();
      });

      it('opens the card from the link, which names the card while it is open', async () => {
        const user = userEvent.setup();
        render(
          <Timestamp
            value={hourAgo()}
            format="relative"
            href="/c/1"
            data-testid="ts"
          />,
        );
        const link = screen.getByRole('link');
        const time = screen.getByTestId('ts');
        expect(link).toHaveAttribute('aria-haspopup', 'dialog');
        expect(link).toHaveAttribute('aria-expanded', 'false');
        expect(link).not.toHaveAttribute('aria-controls');
        await user.tab();
        expect(link).toHaveFocus();
        const card = await screen.findByRole('dialog', {hidden: true});
        await waitFor(() => {
          expect(link).toHaveAttribute('aria-controls', card.id);
        });
        expect(link).toHaveAttribute('aria-expanded', 'true');
        expect(time).not.toHaveAttribute('aria-controls');
        expect(time).not.toHaveAttribute('aria-haspopup');
        expect(time).not.toHaveAttribute('aria-expanded');
        await user.keyboard('{Escape}');
        await waitFor(() => {
          expect(link).toHaveAttribute('aria-expanded', 'false');
        });
        expect(link).not.toHaveAttribute('aria-controls');
        expect(link).toHaveFocus();
      });

      it('opens the card when a pointer rests on the link', async () => {
        render(<Timestamp value={hourAgo()} format="relative" href="/c/1" />);
        await userEvent.hover(screen.getByRole('link'));
        await waitFor(() => {
          expect(HTMLElement.prototype.showPopover).toHaveBeenCalled();
        });
      });

      it('renders through the LinkProvider component, then `as`, and the card follows the new link', async () => {
        function OtherLink(props: React.ComponentProps<typeof RouterLink>) {
          return <RouterLink {...props} data-other="" />;
        }
        const value = hourAgo();
        const {rerender} = render(
          <LinkProvider component={RouterLink}>
            <Timestamp value={value} format="relative" href="/c/1" />
          </LinkProvider>,
        );
        const routerLink = screen.getByRole('link');
        expect(routerLink).toHaveAttribute('data-router-to', '/c/1');
        act(() => routerLink.focus());
        const firstCard = await screen.findByRole('dialog', {hidden: true});
        await waitFor(() => {
          expect(routerLink).toHaveAttribute('aria-controls', firstCard.id);
        });
        // Swap the link component while the card is open.
        rerender(
          <LinkProvider component={RouterLink}>
            <Timestamp
              value={value}
              format="relative"
              href="/c/1"
              as={OtherLink}
            />
          </LinkProvider>,
        );
        const otherLink = screen.getByRole('link');
        expect(otherLink).not.toBe(routerLink);
        expect(otherLink).toHaveAttribute('data-other');
        // The removed card is not named, and the new link is not expanded.
        expect(otherLink).toHaveAttribute('aria-expanded', 'false');
        expect(otherLink).not.toHaveAttribute('aria-controls');
        act(() => otherLink.focus());
        await waitFor(() => {
          expect(otherLink).toHaveAttribute('aria-expanded', 'true');
        });
        const card = screen.getByRole('dialog', {hidden: true});
        expect(otherLink).toHaveAttribute('aria-controls', card.id);
      });

      it('renders no link for a rejected destination, and the time keeps its tab stop', () => {
        const Custom = vi.fn(RouterLink);
        render(
          <Timestamp
            value={hourAgo()}
            format="relative"
            // eslint-disable-next-line @eslint-react/dom-no-script-url -- the test proves this URL renders no link
            href="javascript:alert(1)"
            as={Custom}
            data-testid="ts"
          />,
        );
        expect(document.querySelector('a')).toBeNull();
        expect(Custom).not.toHaveBeenCalled();
        expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '0');
      });

      it('keeps event props, onClick included, on the time inside a link', () => {
        const targets: (EventTarget | null)[] = [];
        const onClick = vi.fn((event: React.MouseEvent<HTMLTimeElement>) => {
          targets.push(event.currentTarget);
          event.preventDefault();
        });
        render(
          <Timestamp
            value={hourAgo()}
            format="date"
            href="/c/1"
            onClick={onClick}
            data-testid="ts"
          />,
        );
        const time = screen.getByTestId('ts');
        fireEvent.click(time);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(targets).toEqual([time]);
      });

      it('does not run onClick when a keyboard activates the link', async () => {
        const user = userEvent.setup();
        const onClick = vi.fn();
        render(
          <Timestamp
            value={hourAgo()}
            format="date"
            href="#comment-1"
            onClick={onClick}
          />,
        );
        const link = screen.getByRole('link');
        const onLinkClick = vi.fn();
        link.addEventListener('click', onLinkClick);
        act(() => link.focus());
        await user.keyboard('{Enter}');
        expect(onLinkClick).toHaveBeenCalledTimes(1);
        expect(onClick).not.toHaveBeenCalled();
      });

      it('keeps an open card when a LinkProvider component changes without a link', async () => {
        const value = hourAgo();
        const {rerender} = render(
          <LinkProvider component={RouterLink}>
            <Timestamp value={value} format="relative" data-testid="ts" />
          </LinkProvider>,
        );
        const time = screen.getByTestId('ts');
        act(() => time.focus());
        const card = await screen.findByRole('dialog', {hidden: true});
        await waitFor(() => {
          expect(time).toHaveAttribute('aria-controls', card.id);
        });
        function OtherLink(props: React.ComponentProps<typeof RouterLink>) {
          return <RouterLink {...props} />;
        }
        rerender(
          <LinkProvider component={OtherLink}>
            <Timestamp value={value} format="relative" data-testid="ts" />
          </LinkProvider>,
        );
        expect(time).toHaveAttribute('aria-controls', card.id);
      });

      it('links an absolute timestamp with no card and no popup state', () => {
        render(
          <Timestamp
            value={hourAgo()}
            format="date"
            href="/c/1"
            data-testid="ts"
          />,
        );
        const link = screen.getByRole('link');
        expect(link).not.toHaveAttribute('aria-haspopup');
        expect(link).not.toHaveAttribute('aria-expanded');
        expect(screen.getByTestId('ts')).not.toHaveAttribute('tabindex');
      });
    });
  });

  // --- Default hover card (no tooltipEntries) ---

  describe('default hover card (no tooltipEntries)', () => {
    const originalShowPopover = HTMLElement.prototype.showPopover;
    const originalHidePopover = HTMLElement.prototype.hidePopover;

    beforeEach(() => {
      // The card content renders inline in a (mocked) popover; real timers let
      // RTL's findBy* and the async clipboard write resolve (the outer
      // beforeEach installs fake timers).
      vi.useRealTimers();
      HTMLElement.prototype.showPopover = vi.fn();
      HTMLElement.prototype.hidePopover = vi.fn();
      // jsdom does not implement the async Clipboard API.
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: vi.fn().mockResolvedValue(undefined)},
        configurable: true,
      });
    });

    afterEach(() => {
      HTMLElement.prototype.showPopover = originalShowPopover;
      HTMLElement.prototype.hidePopover = originalHidePopover;
      __resetLiveRegionsForTest();
    });

    it('renders the unified copyable card with a single default absolute row', async () => {
      render(
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          data-testid="ts"
        />,
      );
      // With no entries the hover surface is still the copyable card — one
      // surface, one styling — never the old read-only tooltip. (The copy
      // button carries its own small "Copy" tooltip; that is not the hover
      // surface, so exclude it.)
      expect(
        screen
          .queryAllByRole('tooltip', {hidden: true})
          .filter(el => !/^(Copy|Copied)$/.test(el.textContent?.trim() ?? '')),
      ).toHaveLength(0);
      const card = await openTimestampHoverCard();
      // The default card is the named details card, exactly as the configured
      // one is.
      expect(card).toHaveAttribute('aria-label', 'Timestamp details');
      // Exactly one row, carrying the full absolute time in its visible form
      // (short timezone abbreviation) with its own copy button. The
      // aria-label spells the timezone out in full (WCAG 3.1.4), so the two
      // strings intentionally differ — compare the row against an
      // independently formatted short-form string.
      // Without labels the card is still a description list: the value is
      // named by its long time-zone name, which is visually hidden.
      expect(card.querySelectorAll('dl > div > dd')).toHaveLength(1);
      expect(card.querySelector('dl > div > dt')?.textContent).toBe(
        longZoneName(),
      );
      expect(card.querySelectorAll('button')).toHaveLength(1);

      const normalize = (s: string) => s.replace(/\s+/g, ' ');
      const datetime = new Date(
        screen.getByTestId('ts').getAttribute('datetime') ?? '',
      );
      const expected = new Intl.DateTimeFormat('en', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      }).format(datetime);
      expect(normalize(card.textContent ?? '')).toContain(normalize(expected));
    });

    it("copies the default absolute row's value", async () => {
      render(<Timestamp value={Date.now() / 1000 - 3600} format="relative" />);
      const card = await openTimestampHoverCard();
      const rowValue = card.querySelector('dd > span')?.textContent ?? '';
      expect(rowValue).toBeTruthy();
      fireEvent.click(card.querySelector('button')!);
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(rowValue);
      // Let the async copy resolve and flip the button into its copied state
      // so the state update settles inside act().
      await waitFor(() => {
        expect(
          screen.getByRole('button', {name: 'Copied', hidden: true}),
        ).toBeInTheDocument();
      });
    });

    it('shows the copied state for 1.5 seconds, then returns to rest (FR8)', async () => {
      render(<Timestamp value={Date.now() / 1000 - 3600} format="relative" />);
      const card = await openTimestampHoverCard();
      const button = card.querySelector('button')!;
      const restName = button.getAttribute('aria-label');
      vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
      try {
        await act(async () => {
          fireEvent.click(button);
        });
        expect(button).toHaveAccessibleName('Copied');
        act(() => {
          vi.advanceTimersByTime(1499);
        });
        expect(button).toHaveAccessibleName('Copied');
        act(() => {
          vi.advanceTimersByTime(1);
        });
        expect(button).toHaveAttribute('aria-label', restName ?? '');
      } finally {
        vi.useRealTimers();
      }
    });

    it('names and announces a failed copy, then returns to rest', async () => {
      (
        navigator.clipboard.writeText as ReturnType<typeof vi.fn>
      ).mockRejectedValueOnce(new Error('clipboard denied'));
      render(<Timestamp value={Date.now() / 1000 - 3600} format="relative" />);
      const card = await openTimestampHoverCard();
      const button = card.querySelector('button')!;
      const restName = button.getAttribute('aria-label');
      fireEvent.mouseEnter(button);
      fireEvent.pointerMove(button);
      fireEvent.click(button);
      await waitFor(() =>
        expect(button).toHaveAccessibleName(
          'Failed to copy value to clipboard.',
        ),
      );
      // The tooltip says the same, in step with the name.
      await waitFor(() =>
        expect(
          screen.getByText('Failed to copy value to clipboard.', {
            selector: '[role="tooltip"] *, [role="tooltip"]',
          }),
        ).toBeInTheDocument(),
      );
      // A failure is an error, so it goes to the assertive region.
      await waitFor(() =>
        expect(
          document.querySelector('[data-astryx-live-region="assertive"]'),
        ).toHaveTextContent('Failed to copy value to clipboard.'),
      );
      await waitFor(
        () => expect(button).toHaveAttribute('aria-label', restName ?? ''),
        {timeout: 3000},
      );
    });

    it("shows a 'Copy' tooltip on the copy button, flipping to 'Copied' after a copy", async () => {
      render(<Timestamp value={Date.now() / 1000 - 3600} format="relative" />);
      const card = await openTimestampHoverCard();
      const button = card.querySelector('button')!;
      // The visible tooltip content defaults to the short imperative 'Copy'
      // (the full "Copy <value>" string stays the button's aria-label).
      fireEvent.mouseEnter(button);
      fireEvent.pointerMove(button);
      await waitFor(() =>
        expect(
          screen.getByText('Copy', {
            selector: '[role="tooltip"] *, [role="tooltip"]',
          }),
        ).toBeInTheDocument(),
      );
      fireEvent.click(button);
      // After a successful copy the tooltip content flips to 'Copied' in step
      // with the icon/aria-label.
      await waitFor(() =>
        expect(
          screen.getByText('Copied', {
            selector: '[role="tooltip"] *, [role="tooltip"]',
          }),
        ).toBeInTheDocument(),
      );
    });

    it("names the copy button 'Copy <value>' once: its 'Copy' tooltip adds no description", async () => {
      render(<Timestamp value={Date.now() / 1000 - 3600} format="relative" />);
      const card = await openTimestampHoverCard();
      const button = card.querySelector('button')!;
      expect(button.getAttribute('aria-label')).toMatch(/^Copy /);
      expect(button).toHaveAccessibleDescription('');
    });

    describe('copy icon slot', () => {
      // Label each shared icon's artwork, so a test reads which name rendered.
      const icons = {
        copy: <span data-icon="copy" />,
        check: <span data-icon="check" />,
        clock: <span data-icon="clock" />,
        checkDouble: <span data-icon="checkDouble" />,
        close: <span data-icon="close" />,
      };

      async function renderCard(componentIcons?: ComponentIconMap<never>) {
        const theme = defineTheme({
          name: `timestamp-copy-slot-${slotThemeCount++}`,
          icons,
          componentIcons,
        });
        render(
          <Theme theme={theme}>
            <Timestamp value={Date.now() / 1000 - 3600} format="relative" />
          </Theme>,
        );
        const card = await openTimestampHoverCard();
        return card.querySelector('button')!;
      }

      const glyph = (button: HTMLElement) =>
        button.querySelector('[data-icon]')?.getAttribute('data-icon') ?? null;

      async function copy(button: HTMLElement) {
        fireEvent.click(button);
        await waitFor(() => expect(button).toHaveAccessibleName('Copied'));
      }

      it('draws copy, then check while copied, when the theme maps nothing', async () => {
        const button = await renderCard();
        expect(glyph(button)).toBe('copy');
        await copy(button);
        expect(glyph(button)).toBe('check');
      });

      it('draws close while a failed copy shows, when the theme maps nothing', async () => {
        (
          navigator.clipboard.writeText as ReturnType<typeof vi.fn>
        ).mockRejectedValueOnce(new Error('clipboard denied'));
        const button = await renderCard();
        fireEvent.click(button);
        await waitFor(() =>
          expect(button).toHaveAccessibleName(
            'Failed to copy value to clipboard.',
          ),
        );
        expect(glyph(button)).toBe('close');
      });

      it('passes `copied: false` to a slot function while a failure that follows a success shows', async () => {
        const slot = vi.fn(({copied}: {copied: boolean}) => ({
          icon: copied ? ('checkDouble' as const) : ('clock' as const),
        }));
        const button = await renderCard({'timestamp-copy': slot});
        await copy(button);
        expect(slot).toHaveBeenLastCalledWith({copied: true});

        // A second write fails within the 1.5 seconds the success shows.
        (
          navigator.clipboard.writeText as ReturnType<typeof vi.fn>
        ).mockRejectedValueOnce(new Error('clipboard denied'));
        fireEvent.click(button);
        await waitFor(() =>
          expect(button).toHaveAccessibleName(
            'Failed to copy value to clipboard.',
          ),
        );
        expect(slot).toHaveBeenLastCalledWith({copied: false});
        expect(glyph(button)).toBe('clock');
      });

      it('passes `copied` to a slot function and draws the name it returns', async () => {
        const slot = vi.fn(({copied}: {copied: boolean}) => ({
          icon: copied ? ('checkDouble' as const) : ('clock' as const),
        }));
        const button = await renderCard({'timestamp-copy': slot});

        expect(glyph(button)).toBe('clock');
        expect(slot).toHaveBeenLastCalledWith({copied: false});
        await copy(button);
        expect(glyph(button)).toBe('checkDouble');
        expect(slot).toHaveBeenLastCalledWith({copied: true});
      });

      it('hides only the glyph for null; the button keeps its name and copy action', async () => {
        const button = await renderCard({'timestamp-copy': null});

        expect(button.querySelector('.astryx-icon')).toBeNull();
        expect(button).toHaveClass('astryx-timestamp-copy-button');
        expect(button.getAttribute('aria-label')).toMatch(/^Copy /);
        await copy(button);
        expect(navigator.clipboard.writeText).toHaveBeenCalled();
      });

      it('changes only the icon size for a size request, not the button', async () => {
        const button = await renderCard({'timestamp-copy': {size: 'lg'}});

        expect(button.querySelector('.astryx-icon')).toHaveAttribute(
          'data-size',
          'lg',
        );
        expect(glyph(button)).toBe('copy');
        expect(button).toHaveAttribute('data-size', 'sm');
      });
    });
  });

  // --- Multi-zone / multi-format copyable hover card (tooltipEntries) ---

  describe('tooltipEntries copyable hover card', () => {
    // A fixed instant that lands on a different calendar day in Tokyo, so a
    // zone-blind implementation is visible in the output.
    const VALUE = '2026-02-19T17:00:00Z';

    const originalShowPopover = HTMLElement.prototype.showPopover;
    const originalHidePopover = HTMLElement.prototype.hidePopover;

    beforeEach(() => {
      // The card content renders inline in a (mocked) popover, so its rows are
      // in the DOM without opening it. Real timers so RTL's findBy* and the
      // async clipboard write resolve (the outer beforeEach installs fake ones).
      vi.useRealTimers();
      HTMLElement.prototype.showPopover = vi.fn();
      HTMLElement.prototype.hidePopover = vi.fn();
      // jsdom does not implement the async Clipboard API.
      Object.defineProperty(navigator, 'clipboard', {
        value: {writeText: vi.fn().mockResolvedValue(undefined)},
        configurable: true,
      });
    });

    afterEach(() => {
      HTMLElement.prototype.showPopover = originalShowPopover;
      HTMLElement.prototype.hidePopover = originalHidePopover;
      __resetLiveRegionsForTest();
    });

    it('presents configured entries as a named card, not a read-only tooltip', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[{label: 'Local'}, {timezoneID: 'UTC', label: 'UTC'}]}
        />,
      );
      // Entries present — the surface is the interactive card, never the
      // lightweight read-only tooltip. (The copy button's own "Copy" tooltip
      // is not the hover surface, so exclude it.)
      expect(
        screen
          .queryAllByRole('tooltip', {hidden: true})
          .filter(el => !/^(Copy|Copied)$/.test(el.textContent?.trim() ?? '')),
      ).toHaveLength(0);
      const card = await openTimestampHoverCard();
      expect(card).toHaveAttribute('aria-label', 'Timestamp details');
    });

    it('gives each card value the direction of its format', async () => {
      render(
        <div dir="ltr">
          <InternationalizationProvider locale="ar" dir="ltr">
            <Timestamp
              value={VALUE}
              format="relative"
              tooltipEntries={[
                {timezoneID: 'UTC', format: 'date_time'},
                {timezoneID: 'UTC', format: 'system_date_time'},
              ]}
            />
          </InternationalizationProvider>
        </div>,
      );
      const card = await openTimestampHoverCard();
      const directions = [...card.querySelectorAll('dd span[dir]')].map(value =>
        value.getAttribute('dir'),
      );
      expect(directions).toEqual(['rtl', 'ltr']);
    });

    it('renders one row per configured entry, read-only by default', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[
            {label: 'Local'},
            {timezoneID: 'UTC', label: 'UTC'},
            {timezoneID: 'Asia/Tokyo', label: 'Tokyo'},
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      expect(card.querySelectorAll('dd')).toHaveLength(3);
      // Entries are read-only unless they opt in, so no copy buttons and no
      // trailing action column are rendered.
      expect(card.querySelectorAll('button')).toHaveLength(0);
      expect(card.textContent).toContain('Local');
      expect(card.textContent).toContain('UTC');
      expect(card.textContent).toContain('Tokyo');
    });

    it('renders a copy button only on rows that opt into isCopyable', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[
            {label: 'Local'},
            {timezoneID: 'UTC', label: 'UTC'},
            {
              timezoneID: 'UTC',
              format: 'system_date_time',
              label: 'ISO',
              isCopyable: true,
            },
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      // Three rows, but only the opted-in row carries a copy button.
      expect(card.querySelectorAll('dd')).toHaveLength(3);
      expect(card.querySelectorAll('button')).toHaveLength(1);
    });

    it('renders each entry in the time zone it names', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[
            {timezoneID: 'UTC', format: 'system_date_time', label: 'UTC'},
            {
              timezoneID: 'Asia/Tokyo',
              format: 'system_date_time',
              label: 'Tokyo',
            },
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      const values = Array.from(card.querySelectorAll('dd')).map(
        el => el.textContent,
      );
      // Machine formats are locale- and host-timezone-independent, so these
      // hold on any developer machine and on CI.
      expect(values).toEqual(['2026-02-19 17:00:00', '2026-02-20 02:00:00']);
    });

    it("copies an opted-in row's value and flips the button to the copied state", async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[
            {
              label: 'ISO',
              format: 'system_date_time',
              timezoneID: 'UTC',
              isCopyable: true,
            },
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      // The row's visible text: the copy button's tooltip description, a
      // hidden sibling, is not part of the value.
      const [rowValue] = Array.from(card.querySelectorAll('dd')).map(el => {
        const visible = el.cloneNode(true) as HTMLElement;
        visible
          .querySelectorAll('span[hidden][id$="-description"]')
          .forEach(piece => piece.remove());
        return visible.textContent ?? '';
      });
      const copyButton = card.querySelectorAll('button')[0];

      fireEvent.click(copyButton);
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(rowValue);

      // The button announces and flips its icon/label to the copied state.
      await waitFor(() => {
        expect(
          screen.getByRole('button', {name: 'Copied', hidden: true}),
        ).toBeInTheDocument();
      });
    });

    it('announces the copy to a polite live region through the i18n catalog', async () => {
      render(
        <InternationalizationProvider
          locale="fr"
          overrides={{fr: {'@astryx.timestamp.copied': 'Copié'}}}>
          <Timestamp
            value={VALUE}
            format="relative"
            tooltipEntries={[
              {timezoneID: 'UTC', label: 'UTC', isCopyable: true},
            ]}
          />
        </InternationalizationProvider>,
      );
      const card = await openTimestampHoverCard();
      fireEvent.click(card.querySelector('button')!);
      await waitFor(() => {
        expect(
          document.querySelector('[data-astryx-live-region="polite"]'),
        ).toHaveTextContent('Copié');
      });
    });

    it('shows the card for absolute formats once entries are configured', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="date_time"
          tooltipEntries={[{timezoneID: 'UTC', label: 'UTC'}]}
          data-testid="ts"
        />,
      );
      // Without entries an absolute format has no hover surface at all;
      // configuring entries must not be silently ignored.
      const card = await openTimestampHoverCard();
      expect(card.textContent).toContain('UTC');
      // ...and the anchor becomes keyboard-reachable, as it is for relative.
      expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '0');
    });

    it('treats an empty entry list exactly like no configuration', () => {
      render(
        <Timestamp
          value={VALUE}
          format="date_time"
          tooltipEntries={[]}
          data-testid="ts"
        />,
      );
      // An empty array is not a way to configure the card — with no lines to
      // show, an absolute format stays surface-less (no tab stop, no card).
      expect(screen.getByTestId('ts')).not.toHaveAttribute('tabindex');
      expect(screen.queryByRole('dialog', {hidden: true})).toBeNull();
    });

    it('stays inert when hasTooltip is false even with entries configured', () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          hasTooltip={false}
          tooltipEntries={[{timezoneID: 'UTC', label: 'UTC'}]}
          data-testid="ts"
        />,
      );
      // hasTooltip stays the on/off switch: false suppresses the surface even
      // when entries would otherwise upgrade it to the card.
      expect(screen.queryByRole('dialog', {hidden: true})).toBeNull();
      expect(
        screen
          .queryAllByRole('tooltip', {hidden: true})
          .filter(el => !/^(Copy|Copied)$/.test(el.textContent?.trim() ?? '')),
      ).toHaveLength(0);
      expect(screen.getByTestId('ts')).not.toHaveAttribute('tabindex');
      expect(
        screen.getByTestId('ts').getAttribute('aria-describedby'),
      ).toBeNull();
    });

    it('leaves the accessible name unchanged when entries are configured', () => {
      const value = Date.now() / 1000 - 3600;
      const {unmount} = render(
        <Timestamp value={value} format="relative" data-testid="a" />,
      );
      const before = screen.getByTestId('a').getAttribute('aria-label');
      unmount();

      render(
        <Timestamp
          value={value}
          format="relative"
          tooltipEntries={[{timezoneID: 'UTC', label: 'UTC'}]}
          data-testid="b"
        />,
      );
      // The accessible name stays the canonical absolute time in the viewer's
      // own zone; the extra zones reach assistive tech through the card, not
      // by being stuffed into the name.
      expect(screen.getByTestId('b').getAttribute('aria-label')).toBe(before);
    });

    it('does not add an accessible name to absolute formats with entries', () => {
      render(
        <Timestamp
          value={VALUE}
          format="date_time"
          tooltipEntries={[{timezoneID: 'UTC'}]}
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts').getAttribute('aria-label')).toBeNull();
    });

    it('renders nothing for an unparseable value even with entries', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const {container} = render(
          <Timestamp
            value="not-a-date"
            tooltipEntries={[{timezoneID: 'UTC', label: 'UTC'}]}
          />,
        );
        // The invalid-value bail-out runs before any hover-surface work, so
        // there is no half-rendered card anchored to nothing.
        expect(container).toBeEmptyDOMElement();
      } finally {
        warn.mockRestore();
      }
    });

    it('shows configured entries when auto resolves to an absolute format', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="auto"
          autoThreshold={0}
          tooltipEntries={[
            {timezoneID: 'UTC', format: 'system_date_time', label: 'UTC'},
          ]}
          data-testid="ts"
        />,
      );
      // autoThreshold={0} forces the absolute branch regardless of the clock.
      const card = await openTimestampHoverCard();
      expect(card.textContent).toContain('2026-02-19 17:00:00');
      expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '0');
    });

    it('accepts a unix-seconds value alongside entries', async () => {
      render(
        <Timestamp
          value={Date.parse(VALUE) / 1000}
          format="relative"
          tooltipEntries={[
            {timezoneID: 'UTC', format: 'system_date_time', label: 'UTC'},
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      expect(card.textContent).toContain('2026-02-19 17:00:00');
    });

    it('pairs exactly one label cell with one value cell per entry', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[
            {timezoneID: 'UTC', label: 'UTC'},
            {timezoneID: 'Asia/Tokyo'},
            {timezoneID: 'Europe/London', label: 'London'},
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      // An unlabeled entry still emits its label cell, so the grid stays
      // aligned; its zone's long name, visually hidden, names its value.
      expect(card.querySelectorAll('dt')).toHaveLength(3);
      expect(card.querySelectorAll('dd')).toHaveLength(3);
      expect(card.querySelectorAll('dt')[1].textContent).toBe(
        longZoneName('Asia/Tokyo', new Date(VALUE)),
      );
    });

    it('keeps a copyable labelled card a valid description list', async () => {
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          tooltipEntries={[
            {timezoneID: 'UTC', label: 'UTC', isCopyable: true},
            {timezoneID: 'Asia/Tokyo', label: 'Tokyo'},
          ]}
        />,
      );
      const card = await openTimestampHoverCard();
      const list = card.querySelector('dl')!;
      // Each group holds only its dt and dd (WCAG 2.2 1.3.1); the copy
      // button sits inside the value.
      for (const group of Array.from(list.children)) {
        expect(group.tagName).toBe('DIV');
        expect(Array.from(group.children, el => el.tagName)).toEqual([
          'DT',
          'DD',
        ]);
      }
      expect(list.querySelectorAll('dd button')).toHaveLength(1);
    });

    it('gives the tab stop back when entries are removed', () => {
      const {rerender} = render(
        <Timestamp
          value={VALUE}
          format="date_time"
          tooltipEntries={[{timezoneID: 'UTC'}]}
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).toHaveAttribute('tabindex', '0');

      rerender(<Timestamp value={VALUE} format="date_time" data-testid="ts" />);
      // The surface is driven purely by entry presence, so dropping the prop
      // must also drop the tab stop rather than stranding one.
      expect(screen.getByTestId('ts')).not.toHaveAttribute('tabindex');
    });

    it('does not crash on an unknown time zone', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        render(
          <Timestamp
            value={VALUE}
            format="relative"
            tooltipEntries={[
              {timezoneID: 'Not/AZone', format: 'system_date_time'},
              {timezoneID: 'UTC', format: 'system_date_time'},
            ]}
          />,
        );
        const card = await openTimestampHoverCard();
        const values = Array.from(card.querySelectorAll('dd')).map(
          el => el.textContent,
        );
        expect(values).toHaveLength(2);
        expect(values[1]).toBe('2026-02-19 17:00:00');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('Not/AZone'));
      } finally {
        warn.mockRestore();
      }
    });
  });

  describe('one formatter behind both surfaces', () => {
    // The rendered text and a tooltip line are two views of the same instant.
    // They are meant to come from one formatter parameterized by zone, not two
    // that happen to agree: a format added or reshaped on one surface and not
    // the other is a silent drift, invisible until someone compares them.
    // These assertions compare the two surfaces directly, so re-forking either
    // one fails here. Locale- and timezone-agnostic: nothing is pinned to a
    // literal, only the two paths to each other.
    const VALUE = '2026-02-19T17:00:00Z';

    const SHARED_FORMATS = [
      'date',
      'date_long',
      'date_weekday',
      'date_time',
      'time',
      'system_date',
      'system_date_time',
      'system_time',
    ] as const;

    it.each(SHARED_FORMATS)(
      'renders %s identically as text and as a zone-less tooltip line',
      format => {
        render(
          <Timestamp
            value={VALUE}
            format={format}
            hasTooltip={false}
            data-testid="ts"
          />,
        );
        const [line] = formatTooltipLines(new Date(VALUE), [{format}], 'en');
        expect(line.value).toBe(screen.getByTestId('ts').textContent);
      },
    );

    it('renders the full style as the aria-label and as a line, differing only in zone-name spelling', () => {
      // 'full' is the one member with no visible-text counterpart — it backs
      // the accessible name of a relative timestamp and the tooltip's default
      // line. The two must not drift apart on anything but the zone name: the
      // aria-label spells the zone out in full for assistive tech (WCAG 3.1.4),
      // the visible line keeps the abbreviation. Comparing them after swapping
      // the abbreviation for the spelled-out form keeps this a direct
      // surface-to-surface check, so re-forking either path still fails here.
      render(
        <Timestamp
          value={VALUE}
          format="relative"
          hasTooltip={false}
          data-testid="ts"
        />,
      );
      const date = new Date(VALUE);
      const tzPart = (form: 'short' | 'long') =>
        new Intl.DateTimeFormat('en', {timeZoneName: form})
          .formatToParts(date)
          .find(p => p.type === 'timeZoneName')?.value ?? '';
      const [line] = formatTooltipLines(date, [{format: 'full'}], 'en');
      const time = screen.getByTestId('ts');
      expect(time.getAttribute('aria-label')).toBe(
        `${time.textContent ?? ''}, ${line.value.replace(tzPart('short'), tzPart('long'))}`,
      );
    });
  });
});

describe('Timestamp pass-through props', () => {
  it('forwards pass-through props to the time element', () => {
    render(
      <Timestamp
        value="2024-01-15T10:30:00Z"
        format="date_time"
        aria-label="Published"
        id="published-at"
        data-source="cms"
        data-testid="stamp"
      />,
    );
    const time = screen.getByTestId('stamp');
    expect(time.tagName).toBe('TIME');
    expect(time).toHaveAttribute('aria-label', 'Published');
    expect(time).toHaveAttribute('id', 'published-at');
    expect(time).toHaveAttribute('data-source', 'cms');
  });

  it("keeps a caller's aria-label on a relative timestamp (FR5)", () => {
    render(
      <Timestamp
        value={Date.now()}
        format="relative"
        aria-label="Caller label"
        data-source="cms"
        data-testid="stamp"
      />,
    );
    const stamp = screen.getByTestId('stamp');
    expect({
      ariaLabel: stamp.getAttribute('aria-label'),
      dataSource: stamp.getAttribute('data-source'),
    }).toEqual({ariaLabel: 'Caller label', dataSource: 'cms'});
  });

  it('names a relative timestamp by the full date when the caller names nothing (FR5)', () => {
    render(
      <Timestamp
        value={Date.now()}
        format="relative"
        aria-label={undefined}
        data-testid="stamp"
      />,
    );
    expect(screen.getByTestId('stamp').getAttribute('aria-label')).toMatch(
      /\d{4}/,
    );
  });
});

/**
 * Counts `new Date()` calls with no argument (reads of the current time) made
 * while `run` executes.
 */
function countClockReads(run: () => void): number {
  const ActiveDate = globalThis.Date;
  let reads = 0;
  class CountingDate extends ActiveDate {
    constructor(...args: [] | [string | number | Date]) {
      if (args.length === 0) {
        reads += 1;
      }
      super(...(args as [string | number | Date]));
    }
  }
  globalThis.Date = CountingDate as DateConstructor;
  try {
    run();
  } finally {
    globalThis.Date = ActiveDate;
  }
  return reads;
}

describe('Timestamp server rendering', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-25T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const originalTZ = process.env.TZ;

  afterEach(() => {
    if (originalTZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTZ;
    }
  });

  it.each(['date', 'date_time', 'time', 'unix_seconds'] as const)(
    'never reads the current time for the absolute %s format',
    format => {
      const element = (
        <Timestamp value="2026-03-25T10:00:00Z" format={format} />
      );
      expect(countClockReads(() => renderToString(element))).toBe(0);
      expect(countClockReads(() => render(element))).toBe(0);
    },
  );

  it.each(['relative', 'relative_short', 'auto'] as const)(
    'renders the %s format as the full date and time in UTC on the server without reading the clock',
    format => {
      const value = '2026-03-25T10:00:00Z';
      let html = '';
      expect(
        countClockReads(() => {
          html = renderToString(<Timestamp value={value} format={format} />);
        }),
      ).toBe(0);
      const host = document.createElement('div');
      host.innerHTML = html;
      expect(host.textContent).toBe(
        formatInstant(new Date(value), 'date_time', 'en-US', {
          timeZone: 'UTC',
          isTimezoneShown: true,
        }),
      );
    },
  );

  it('never commits the UTC placeholder when a client Timestamp switches to a relative format', () => {
    const value = Date.now() / 1000 - 7200;
    const committed: string[] = [];
    function Spy({format}: {format: 'date' | 'relative'}) {
      return (
        <Profiler
          id="ts"
          onRender={() => {
            committed.push(document.querySelector('time')?.textContent ?? '');
          }}>
          <Timestamp value={value} format={format} hasTooltip={false} />
        </Profiler>
      );
    }
    const {rerender} = render(<Spy format="date" />);
    committed.length = 0;
    rerender(<Spy format="relative" />);
    expect(screen.getByText('2 hours ago')).toBeInTheDocument();
    expect(committed.some(text => text.includes('UTC'))).toBe(false);
  });

  describe('across time zones', () => {
    it('writes the same server markup whatever the server time zone', () => {
      const element = (
        <Timestamp value="2026-03-25T10:00:00Z" format="relative" />
      );
      process.env.TZ = 'UTC';
      const utc = renderToString(element);
      process.env.TZ = 'Asia/Tokyo';
      expect(renderToString(element)).toBe(utc);
    });

    it('hydrates server markup from another time zone without a mismatch', () => {
      const value = Date.now() / 1000 - 7200;
      const element = (
        <Timestamp value={value} format="relative" hasTooltip={false} />
      );
      process.env.TZ = 'UTC';
      const host = document.createElement('div');
      document.body.appendChild(host);
      host.innerHTML = renderToString(element);

      process.env.TZ = 'America/Los_Angeles';
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      let root: Root | undefined;
      try {
        act(() => {
          root = hydrateRoot(host, element, {
            onRecoverableError: error => {
              throw error;
            },
          });
        });
        expect(host.textContent).toBe('2 hours ago');
        expect(errors).not.toHaveBeenCalled();
      } finally {
        errors.mockRestore();
        act(() => root?.unmount());
        host.remove();
      }
    });
  });

  it('hydrates the server markup without a mismatch, then shows the relative phrase', () => {
    const value = Date.now() / 1000 - 7200;
    const element = (
      <Timestamp value={value} format="relative" hasTooltip={false} />
    );
    const host = document.createElement('div');
    document.body.appendChild(host);
    host.innerHTML = renderToString(element);
    expect(host.textContent).not.toBe('2 hours ago');

    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    let root: Root | undefined;
    try {
      act(() => {
        root = hydrateRoot(host, element);
      });
      expect(host.textContent).toBe('2 hours ago');
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
      act(() => root?.unmount());
      host.remove();
    }
  });

  it('renders an explicit time zone identically whatever the host zone', () => {
    // Oct 15 in UTC, Oct 14 in Los Angeles: without the prop the host zone
    // decides which day renders.
    const element = (
      <Timestamp
        value={1665792474000}
        format="date"
        timezoneID="UTC"
        hasTooltip={false}
      />
    );
    process.env.TZ = 'UTC';
    const utc = renderToString(element);
    expect(utc).toContain('Oct 15, 2022');
    process.env.TZ = 'America/Los_Angeles';
    expect(renderToString(element)).toBe(utc);
    process.env.TZ = 'Asia/Tokyo';
    expect(renderToString(element)).toBe(utc);
  });

  it('shifts the reading into the named zone', () => {
    process.env.TZ = 'UTC';
    const {rerender} = render(
      <Timestamp
        value={1665792474000}
        format="date"
        timezoneID="America/Los_Angeles"
        hasTooltip={false}
      />,
    );
    expect(screen.getByText('Oct 14, 2022')).toBeInTheDocument();
    rerender(
      <Timestamp
        value={1665792474000}
        format="date"
        timezoneID="Asia/Tokyo"
        hasTooltip={false}
      />,
    );
    expect(screen.getByText('Oct 15, 2022')).toBeInTheDocument();
  });

  it('hydrates explicit-zone server markup from another host zone without a mismatch', () => {
    const element = (
      <Timestamp
        value={1665792474000}
        format="date_time"
        timezoneID="UTC"
        hasTooltip={false}
      />
    );
    process.env.TZ = 'UTC';
    const host = document.createElement('div');
    document.body.appendChild(host);
    host.innerHTML = renderToString(element);

    process.env.TZ = 'America/Los_Angeles';
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    let root: Root | undefined;
    try {
      act(() => {
        root = hydrateRoot(host, element, {
          onRecoverableError: error => {
            throw error;
          },
        });
      });
      expect(host.textContent).toContain('Oct 15, 2022');
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
      act(() => root?.unmount());
      host.remove();
    }
  });

  it('keeps the UTC-labelled placeholder for a relative format with timezoneID', () => {
    // FR3/ORD1: while the clock is pending the server placeholder is UTC
    // with its label, whatever `timezoneID` pins.
    const element = (
      <Timestamp
        value={new Date('2026-03-25T10:00:00Z').getTime() / 1000}
        format="relative"
        timezoneID="America/Los_Angeles"
        hasTooltip={false}
      />
    );
    process.env.TZ = 'America/Los_Angeles';
    const html = renderToString(element);
    expect(html).toContain('UTC');
    expect(html).not.toContain('PDT');
  });

  it('ignores timezoneID in the relative accessible name', () => {
    const value = Date.now() / 1000 - 3600;
    const {rerender} = render(
      <Timestamp
        value={value}
        format="relative"
        hasTooltip={false}
        data-testid="ts"
      />,
    );
    const viewerLabel = screen.getByTestId('ts').getAttribute('aria-label');
    rerender(
      <Timestamp
        value={value}
        format="relative"
        timezoneID="Asia/Tokyo"
        hasTooltip={false}
        data-testid="ts"
      />,
    );
    expect(screen.getByTestId('ts').getAttribute('aria-label')).toBe(
      viewerLabel,
    );
  });

  it('falls back to the viewer zone on an unknown time zone', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      process.env.TZ = 'UTC';
      render(
        <Timestamp
          value={1665792474000}
          format="date"
          timezoneID="Never/Whence"
          hasTooltip={false}
        />,
      );
      expect(screen.getByText('Oct 15, 2022')).toBeInTheDocument();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('Never/Whence'),
      );
    } finally {
      warn.mockRestore();
    }
  });
});

describe('Timestamp calendar systems', () => {
  const INSTANT = new Date('2026-10-30T12:00:00Z');
  const VALUE = INSTANT.toISOString();

  // Independent option bags: the date-bearing formats as Intl spells them.
  const DATE_OPTIONS = {
    full: {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short',
    },
    date: {year: 'numeric', month: 'short', day: 'numeric'},
    date_long: {year: 'numeric', month: 'long', day: 'numeric'},
    date_weekday: {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    },
    date_time: {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    },
  } as const satisfies Record<string, Intl.DateTimeFormatOptions>;
  const DATE_FORMATS = Object.keys(
    DATE_OPTIONS,
  ) as (keyof typeof DATE_OPTIONS)[];
  const CALENDAR_LOCALES = [
    {calendar: 'persian', locale: 'en', year: '1405'},
    {calendar: 'persian', locale: 'fa', year: '۱۴۰۵'},
    {calendar: 'hebrew', locale: 'en', year: '5787'},
    {calendar: 'hebrew', locale: 'he', year: '5787'},
    {calendar: 'buddhist', locale: 'en', year: '2569'},
    {calendar: 'buddhist', locale: 'th', year: '2569'},
  ] as const;

  afterEach(() => {
    __resetDevWarnings();
    vi.restoreAllMocks();
  });

  describe.each(CALENDAR_LOCALES)(
    'formatInstant in $calendar under $locale',
    ({calendar, locale, year}) => {
      it.each(DATE_FORMATS)('writes %s in the calendar', format => {
        const value = formatInstant(INSTANT, format, locale, {
          timeZone: 'UTC',
          calendar,
        });
        expect(value).toBe(
          new Intl.DateTimeFormat(locale, {
            ...DATE_OPTIONS[format],
            timeZone: 'UTC',
            calendar,
          }).format(INSTANT),
        );
        expect(value).toContain(year);
        expect(value).not.toContain('2026');
      });

      it.each([
        'time',
        'system_date',
        'system_date_time',
        'system_time',
        'unix_seconds',
      ] as const)('keeps %s unchanged', format => {
        expect(
          formatInstant(INSTANT, format, locale, {timeZone: 'UTC', calendar}),
        ).toBe(formatInstant(INSTANT, format, locale, {timeZone: 'UTC'}));
      });
    },
  );

  it.each(DATE_FORMATS)('defaults %s to the Gregorian calendar', format => {
    expect(formatInstant(INSTANT, format, 'fa', {timeZone: 'UTC'})).toBe(
      formatInstant(INSTANT, format, 'fa', {
        timeZone: 'UTC',
        calendar: 'gregory',
      }),
    );
    expect(formatInstant(INSTANT, format, 'en', {timeZone: 'UTC'})).toContain(
      '2026',
    );
  });

  it('keeps the system formats Gregorian ISO in every calendar', () => {
    expect(
      formatInstant(INSTANT, 'system_date_time', 'fa', {
        timeZone: 'UTC',
        calendar: 'persian',
      }),
    ).toBe('2026-10-30 12:00:00');
  });

  function renderTimestamp(
    provider: {locale: string; calendar?: CalendarSystem},
    format: 'date_long' | 'date_time' | 'system_date' | 'relative',
  ) {
    return render(
      <InternationalizationProvider {...provider}>
        <Timestamp
          value={VALUE}
          format={format}
          hasTooltip={false}
          data-testid="ts"
        />
      </InternationalizationProvider>,
    );
  }

  it.each(CALENDAR_LOCALES)(
    'renders date_long in the provider calendar $calendar under $locale',
    ({calendar, locale, year}) => {
      renderTimestamp({locale, calendar}, 'date_long');
      const text = screen.getByTestId('ts').textContent;
      expect(text).toBe(
        formatInstant(INSTANT, 'date_long', locale, {calendar}),
      );
      expect(text).toContain(year);
    },
  );

  it('keeps the time of day of date_time in the provider calendar', () => {
    renderTimestamp({locale: 'en', calendar: 'persian'}, 'date_time');
    const text = screen.getByTestId('ts').textContent ?? '';
    expect(text).toBe(
      formatInstant(INSTANT, 'date_time', 'en', {calendar: 'persian'}),
    );
    expect(text).toContain('Aban');
    expect(text).toMatch(/\d:\d\d/);
  });

  it('keeps system_date Gregorian ISO under a provider calendar', () => {
    renderTimestamp({locale: 'fa', calendar: 'persian'}, 'system_date');
    expect(screen.getByTestId('ts').textContent).toBe(
      formatInstant(INSTANT, 'system_date', 'fa'),
    );
    expect(screen.getByTestId('ts').textContent).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('names relative output with the full date in the provider calendar', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(INSTANT.getTime() + 2 * 3600 * 1000));
    try {
      renderTimestamp({locale: 'en', calendar: 'hebrew'}, 'relative');
      const time = screen.getByTestId('ts');
      const name = time.getAttribute('aria-label') ?? '';
      expect(name).toBe(
        `${time.textContent ?? ''}, ` +
          formatInstant(INSTANT, 'full', 'en', {
            calendar: 'hebrew',
            timeZoneNameStyle: 'long',
          }),
      );
      expect(name).toContain('5787');
      expect(screen.getByTestId('ts').textContent).toBe('2 hours ago');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps Gregorian dates for a -u-ca- keyword in the provider locale', () => {
    renderTimestamp({locale: 'th-TH-u-ca-buddhist'}, 'date_long');
    const ts = screen.getByTestId('ts');
    expect(ts).toHaveTextContent('2026');
    expect(ts).not.toHaveTextContent('2569');
  });

  it('keeps Gregorian dates when the locale names no calendar', () => {
    renderTimestamp({locale: 'fa-IR'}, 'date_long');
    expect(screen.getByTestId('ts').textContent).toBe(
      formatInstant(INSTANT, 'date_long', 'fa-IR'),
    );
  });

  it('writes tooltip rows in the provider calendar', async () => {
    await import('./TimestampHoverCard');
    const originalShowPopover = HTMLElement.prototype.showPopover;
    HTMLElement.prototype.showPopover = vi.fn();
    onTestFinished(() => {
      HTMLElement.prototype.showPopover = originalShowPopover;
    });
    render(
      <InternationalizationProvider locale="en" calendar="persian">
        <Timestamp
          value={VALUE}
          format="date"
          tooltipEntries={[
            {timezoneID: 'UTC', label: 'UTC'},
            {timezoneID: 'UTC', format: 'system_date_time', label: 'ISO'},
          ]}
          data-testid="ts"
        />
      </InternationalizationProvider>,
    );
    const card = await openTimestampHoverCard();
    expect(
      within(card).getByText(
        formatInstant(INSTANT, 'full', 'en', {
          timeZone: 'UTC',
          calendar: 'persian',
        }),
      ),
    ).toBeInTheDocument();
    expect(within(card).getByText('2026-10-30 12:00:00')).toBeInTheDocument();
  });

  describe('without Temporal', () => {
    const globals = globalThis as {Temporal?: unknown};
    let savedTemporal: unknown;

    beforeAll(() => {
      savedTemporal = globals.Temporal;
      delete globals.Temporal;
    });

    afterAll(() => {
      globals.Temporal = savedTemporal;
    });

    it('shows Gregorian dates for a calendar that needs Temporal', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      renderTimestamp({locale: 'en', calendar: 'persian'}, 'date_long');
      expect(screen.getByTestId('ts').textContent).toBe(
        formatInstant(INSTANT, 'date_long', 'en'),
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('needs a Temporal that supports it'),
      );
    });

    it('still shows the buddhist calendar, which needs no Temporal', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      renderTimestamp({locale: 'en', calendar: 'buddhist'}, 'date_long');
      expect(screen.getByTestId('ts')).toHaveTextContent('2569');
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it.each(['date', 'date_long', 'date_weekday', 'date_time', 'full'] as const)(
    'writes %s in the `chinese` calendar on the day that Calendar shows',
    format => {
      const value = withChineseTemporalAheadOfIntl(() =>
        formatInstant(new Date('2027-02-06T12:00:00Z'), format, 'en', {
          timeZone: 'UTC',
          calendar: 'chinese',
        }),
      );
      // Intl alone names the 30th day of the Twelfth Month of 2026.
      expect(value).toMatch(/\b(Mo1|First Month) 1, 2027/);
    },
  );

  it.each(['date_time', 'full'] as const)(
    'writes %s in `iso8601` as in `gregory`',
    format => {
      expect(
        formatInstant(INSTANT, format, 'en', {
          timeZone: 'UTC',
          calendar: 'iso8601',
        }),
      ).toBe(formatInstant(INSTANT, format, 'en', {timeZone: 'UTC'}));
    },
  );

  it('hydrates a clock format rendered on a server without Temporal', () => {
    const value = Date.now() / 1000 - 7200;
    const element = (
      <InternationalizationProvider locale="en" calendar="persian">
        <Timestamp value={value} format="relative" hasTooltip={false} />
      </InternationalizationProvider>
    );
    const globals = globalThis as {Temporal?: unknown};
    const savedTemporal = globals.Temporal;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const host = document.createElement('div');
    delete globals.Temporal;
    try {
      host.innerHTML = renderToString(element);
    } finally {
      globals.Temporal = savedTemporal;
    }
    document.body.appendChild(host);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recovered: unknown[] = [];
    let root: Root | undefined;
    try {
      act(() => {
        root = hydrateRoot(host, element, {
          onRecoverableError: error => recovered.push(error),
        });
      });
      expect(host.textContent).toBe('2 hours ago');
      expect(recovered).toEqual([]);
      expect(errors).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
      warn.mockRestore();
      act(() => root?.unmount());
      host.remove();
    }
  });
});

describe('Timestamp formatter builds', () => {
  const RealDateTimeFormat = Intl.DateTimeFormat;
  /** The options of each formatter built since the last reset. */
  let builds: Intl.DateTimeFormatOptions[] = [];
  const FULL: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    calendar: 'gregory',
  };
  const HOUR_SECONDS = 3600;
  const originalTZ = process.env.TZ;

  beforeAll(async () => {
    // The hover card loads lazily. Load its chunk before any count.
    await import('./TimestampHoverCard');
  });

  beforeEach(() => {
    builds = [];
    Intl.DateTimeFormat = new Proxy(RealDateTimeFormat, {
      construct(target, args: unknown[], newTarget) {
        builds.push((args[1] as Intl.DateTimeFormatOptions | undefined) ?? {});
        return Reflect.construct(target, args, newTarget) as object;
      },
    });
  });

  afterEach(() => {
    Intl.DateTimeFormat = RealDateTimeFormat;
    if (originalTZ === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTZ;
    }
  });

  /** Ends the task, so the next render runs in a task of its own. */
  async function nextTask(): Promise<void> {
    await new Promise(resolve => {
      setTimeout(resolve, 0);
    });
  }

  /** A palette's twelve rows, each an hour before `now`. */
  function Rows({now}: {now: number}) {
    return (
      <ul>
        {Array.from({length: 12}, (_, index) => (
          <li key={index}>
            <Timestamp
              value={now - (index + 1) * HOUR_SECONDS}
              format="relative"
            />
          </li>
        ))}
      </ul>
    );
  }

  /** What a formatter built for the call writes, as each one did before. */
  function fresh(
    date: Date,
    locale: string,
    options: Intl.DateTimeFormatOptions,
  ): string {
    return new RealDateTimeFormat(locale, options).format(date);
  }

  /** Hovers the first time on the page and waits for its card. */
  async function openFirstCard(): Promise<HTMLElement> {
    const time = document.querySelector('time');
    if (time == null) {
      throw new Error('Expected Timestamp to render a <time> element');
    }
    await userEvent.hover(time);
    return waitFor(() => screen.getByRole('dialog', {hidden: true}));
  }

  /** The long zone name a formatter built for the call writes. */
  function freshZoneName(
    date: Date,
    locale: string,
    timeZone?: string,
  ): string {
    return (
      new RealDateTimeFormat(locale, {timeZoneName: 'long', timeZone})
        .formatToParts(date)
        .find(part => part.type === 'timeZoneName')?.value ?? ''
    );
  }

  it('builds only the accessible names for a list of relative timestamps whose cards are closed', async () => {
    // The first render builds the formatters that are kept, such as the
    // calendar's.
    render(<Rows now={Date.now() / 1000} />).unmount();
    await nextTask();
    builds = [];
    render(<Rows now={Date.now() / 1000} />);
    // Each row's accessible name carries its full date in the viewer's zone.
    // The host can change that zone at any time, so each row builds that
    // formatter.
    expect(builds).toEqual(
      Array.from({length: 12}, () => ({...FULL, timeZoneName: 'long'})),
    );
  });

  it('formats a hover card line only when the card shows, with the same text', async () => {
    const value = new Date('2026-03-25T10:00:00Z');
    process.env.TZ = 'UTC';
    render(<Timestamp value={value.getTime() / 1000} format="relative" />);
    expect(builds.filter(options => options.timeZoneName === 'short')).toEqual(
      [],
    );
    const card = await openFirstCard();
    expect(card.textContent).toContain(
      fresh(value, 'en-US', {...FULL, timeZoneName: 'short'}),
    );
    expect(card.textContent).toContain(freshZoneName(value, 'en-US'));
  });

  it('builds no formatter on a later render of a timestamp in the time format pinned to a zone', async () => {
    const view = (value: number) => (
      <Timestamp
        value={value}
        format="time"
        timezoneID="Asia/Tokyo"
        hasTooltip={false}
      />
    );
    const {rerender} = render(view(1665792474));
    await nextTask();
    builds = [];
    rerender(view(1665792534));
    expect(builds).toEqual([]);
  });

  it('writes a zone the host changes between two renders into the second', () => {
    const value = new Date('2026-03-25T10:00:00Z');
    const view = (key: string) => (
      <Timestamp key={key} value={value.getTime() / 1000} format="relative" />
    );
    process.env.TZ = 'UTC';
    const {rerender} = render(view('utc'));
    expect(
      document.querySelector('time')?.getAttribute('aria-label'),
    ).toContain('Coordinated Universal Time');
    process.env.TZ = 'Asia/Tokyo';
    rerender(view('tokyo'));
    expect(
      document.querySelector('time')?.getAttribute('aria-label'),
    ).toContain('Japan Standard Time');
  });

  it('warns about an unknown zone in an entry as the timestamp renders, before its card shows', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(
        <Timestamp
          value={1665792474}
          format="relative"
          tooltipEntries={[{timezoneID: 'Never/Shown'}]}
        />,
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('Never/Shown'));
    } finally {
      warn.mockRestore();
    }
  });

  describe('writes the text of a formatter built for the call', () => {
    const cases: ReadonlyArray<{zone: string; at: string}> = [
      {zone: 'UTC', at: '2026-03-25T10:00:00Z'},
      {zone: 'Asia/Kolkata', at: '2026-03-25T10:00:00Z'},
      // The last second of Pacific standard time, and the first of daylight
      // time.
      {zone: 'America/Los_Angeles', at: '2026-03-08T09:59:59Z'},
      {zone: 'America/Los_Angeles', at: '2026-03-08T10:00:00Z'},
      // Lord Howe Island moves its clocks by half an hour: the last second of
      // daylight time, and the first of standard time.
      {zone: 'Australia/Lord_Howe', at: '2026-04-04T14:59:59Z'},
      {zone: 'Australia/Lord_Howe', at: '2026-04-04T15:00:00Z'},
    ];
    const locales = ['en-US', 'de-DE', 'ja-JP', 'ar-EG'];

    for (const {zone, at} of cases) {
      for (const locale of locales) {
        it(`${locale}, ${zone}, ${at}`, async () => {
          process.env.TZ = zone;
          const date = new Date(at);
          const value = date.getTime() / 1000;
          const time: Intl.DateTimeFormatOptions = {
            hour: 'numeric',
            minute: '2-digit',
          };
          const view = render(
            <InternationalizationProvider locale={locale}>
              <Timestamp value={value} format="relative" />
              <Timestamp value={value} format="time" hasTooltip={false} />
              <Timestamp
                value={value}
                format="time"
                timezoneID={zone}
                hasTooltip={false}
              />
            </InternationalizationProvider>,
          );
          const [relative, local, pinned] = document.querySelectorAll('time');
          expect(relative.getAttribute('aria-label')).toContain(
            fresh(date, locale, {...FULL, timeZoneName: 'long'}),
          );
          expect(local.textContent).toBe(fresh(date, locale, time));
          // A formatter pinned to a zone is kept. Each zone's second case
          // reads the first case's formatter across its daylight-saving
          // change.
          expect(pinned.textContent).toBe(
            fresh(date, locale, {...time, timeZone: zone}),
          );
          const card = await openFirstCard();
          expect(card.textContent).toContain(
            fresh(date, locale, {...FULL, timeZoneName: 'short'}),
          );
          expect(card.textContent).toContain(freshZoneName(date, locale));
          view.unmount();

          render(
            <InternationalizationProvider locale={locale}>
              <Timestamp
                value={value}
                format="relative"
                tooltipEntries={[{timezoneID: zone}]}
              />
            </InternationalizationProvider>,
          );
          const pinnedCard = await openFirstCard();
          expect(pinnedCard.textContent).toContain(
            fresh(date, locale, {
              ...FULL,
              timeZoneName: 'short',
              timeZone: zone,
            }),
          );
          expect(pinnedCard.textContent).toContain(
            freshZoneName(date, locale, zone),
          );
        });
      }
    }
  });
});

describe('Timestamp text direction', () => {
  function timeIn(
    locale: string,
    pageDir: 'ltr' | 'rtl',
    props: Partial<Parameters<typeof Timestamp>[0]> = {},
  ) {
    const {container} = render(
      <div dir={pageDir}>
        <InternationalizationProvider locale={locale} dir={pageDir}>
          <Timestamp
            value="2026-03-21T14:51:00Z"
            format="date"
            timezoneID="UTC"
            {...props}
          />
        </InternationalizationProvider>
      </div>,
    );
    return container.querySelector('time')!;
  }

  it('gives a left-to-right locale its direction on a right-to-left page', () => {
    expect(timeIn('de-DE', 'rtl')).toHaveAttribute('dir', 'ltr');
    expect(timeIn('en-US', 'rtl', {format: 'time'})).toHaveAttribute(
      'dir',
      'ltr',
    );
  });

  it('gives a right-to-left locale its direction on a left-to-right page', () => {
    expect(timeIn('ar', 'ltr')).toHaveAttribute('dir', 'rtl');
    expect(timeIn('he', 'ltr', {format: 'date_time'})).toHaveAttribute(
      'dir',
      'rtl',
    );
    expect(timeIn('fa', 'ltr', {format: 'relative'})).toHaveAttribute(
      'dir',
      'rtl',
    );
  });

  it("keeps a caller's dir", () => {
    expect(timeIn('ar', 'ltr', {dir: 'auto'})).toHaveAttribute('dir', 'auto');
  });

  it('reads the system and unix shapes left to right on any page', () => {
    expect(
      timeIn('de-DE', 'rtl', {format: 'system_date_time'}),
    ).toHaveAttribute('dir', 'ltr');
    expect(timeIn('ar', 'rtl', {format: 'unix_seconds'})).toHaveAttribute(
      'dir',
      'ltr',
    );
  });
});

const callerStyles = stylex.create({
  wrapper: {marginBlockStart: 4},
});

/** The atomic StyleX classes on an element, without debug or target names. */
function atomicClassesOf(element: Element): Set<string> {
  return new Set(
    element.className.split(/\s+/).filter(name => /^x[a-z0-9]+$/.test(name)),
  );
}

describe('Timestamp target, wrapper, and instant attributes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-25T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const targetOf = () =>
    screen.getByTestId('ts').closest('.astryx-timestamp') as HTMLElement;

  it('reflects the resolved format on the timestamp target (FR1)', () => {
    const {rerender} = render(
      <Timestamp value="2026-03-25T11:00:00Z" data-testid="ts" />,
    );
    expect(targetOf()).toHaveAttribute('data-format', 'relative');
    expect(targetOf()).toHaveAttribute('data-type', 'supporting');
    expect(targetOf()).toHaveAttribute('data-color', 'secondary');
    rerender(<Timestamp value="2025-01-01T00:00:00Z" data-testid="ts" />);
    expect(targetOf()).toHaveAttribute('data-format', 'date_time');
    rerender(
      <Timestamp
        value="2025-01-01T00:00:00Z"
        format="unix_seconds"
        data-testid="ts"
      />,
    );
    expect(targetOf()).toHaveAttribute('data-format', 'unix_seconds');
  });

  it("puts the caller's xstyle on the Text wrapper, not the time (FR9)", () => {
    render(
      <Timestamp
        value="2026-03-25T10:00:00Z"
        format="date"
        xstyle={callerStyles.wrapper}
        data-testid="ts"
      />,
    );
    const caller = atomicClassesOf({
      className: stylex.props(callerStyles.wrapper).className ?? '',
    } as Element);
    expect(caller.size).toBeGreaterThan(0);
    const wrapper = atomicClassesOf(targetOf());
    const time = atomicClassesOf(screen.getByTestId('ts'));
    for (const name of caller) {
      expect(wrapper).toContain(name);
      expect(time).not.toContain(name);
    }
  });

  it("names a relative timestamp by the caller's aria-labelledby (FR9)", () => {
    render(
      <>
        <span id="edited-label">Last edited</span>
        <Timestamp
          value={Date.now() / 1000 - 3600}
          format="relative"
          aria-labelledby="edited-label"
          data-testid="ts"
        />
      </>,
    );
    expect(screen.getByTestId('ts')).toHaveAccessibleName('Last edited');
  });

  // The clock-dependent path and an absolute date.
  it.each(['relative', 'date_long'] as const)(
    'carries the exact ISO instant in datetime for %s (AR1)',
    format => {
      render(
        <Timestamp
          value="2026-03-25T10:00:00Z"
          format={format}
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).toHaveAttribute(
        'datetime',
        '2026-03-25T10:00:00.000Z',
      );
    },
  );

  it('reads a seconds value and a milliseconds value as the same instant (AR1)', () => {
    const {rerender} = render(
      <Timestamp value={1774432800} format="date" data-testid="ts" />,
    );
    expect(screen.getByTestId('ts')).toHaveAttribute(
      'datetime',
      '2026-03-25T10:00:00.000Z',
    );
    rerender(
      <Timestamp value={1774432800000} format="date" data-testid="ts" />,
    );
    expect(screen.getByTestId('ts')).toHaveAttribute(
      'datetime',
      '2026-03-25T10:00:00.000Z',
    );
  });
});

describe('Timestamp live refresh cadence (FR4, PR1)', () => {
  const NOW = new Date('2026-03-25T12:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Each case starts where the next visible change lands sooner than the
  // tier's interval, so the change shows only when the interval elapses.
  it.each([
    {
      tier: 'under a minute',
      now: NOW,
      ageSeconds: 15,
      intervalMs: 1000,
      before: '15 seconds ago',
      after: '16 seconds ago',
    },
    {
      tier: 'under an hour',
      now: NOW,
      ageSeconds: 10 * 60 + 45,
      intervalMs: 30_000,
      before: '10 minutes ago',
      after: '11 minutes ago',
    },
    {
      tier: 'under a day',
      now: NOW,
      ageSeconds: 3 * 3600 - 15,
      intervalMs: 60_000,
      before: '2 hours ago',
      after: '3 hours ago',
    },
    {
      tier: 'a day or more',
      // Local times, so the next day starts at the next tick in any zone: 47
      // hours and 55 minutes back, on the previous calendar day.
      now: new Date(2026, 2, 25, 23, 55),
      ageSeconds: 47 * 3600 + 55 * 60,
      intervalMs: 300_000,
      before: 'yesterday',
      after: '2 days ago',
    },
  ])(
    'refreshes $tier every $intervalMs ms',
    ({now, ageSeconds, intervalMs, before, after}) => {
      vi.setSystemTime(now);
      render(
        <Timestamp
          value={Date.now() / 1000 - ageSeconds}
          format="relative"
          hasTooltip={false}
          isLive
          data-testid="ts"
        />,
      );
      expect(screen.getByTestId('ts')).toHaveTextContent(before);
      act(() => {
        vi.advanceTimersByTime(intervalMs - 1);
      });
      expect(screen.getByTestId('ts')).toHaveTextContent(before);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getByTestId('ts')).toHaveTextContent(after);
    },
  );

  it('releases its timer on unmount and when it stops being live', () => {
    const value = NOW.getTime() / 1000 - 15;
    const {rerender, unmount} = render(
      <Timestamp value={value} format="relative" hasTooltip={false} isLive />,
    );
    expect(vi.getTimerCount()).toBe(1);
    rerender(
      <Timestamp
        value={value}
        format="relative"
        hasTooltip={false}
        isLive={false}
      />,
    );
    expect(vi.getTimerCount()).toBe(0);
    rerender(
      <Timestamp value={value} format="relative" hasTooltip={false} isLive />,
    );
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('runs no timer for live absolute output', () => {
    render(
      <Timestamp
        value={NOW.getTime() / 1000 - 15}
        format="date_time"
        hasTooltip={false}
        isLive
      />,
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Timestamp value changes (FR2, FR4)', () => {
  const MOUNT = new Date('2026-03-25T10:00:00Z');
  const LATER = new Date('2026-03-25T13:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(MOUNT);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const view = (value: string, isLive: boolean) => (
    <Timestamp
      value={value}
      format="relative"
      hasTooltip={false}
      isLive={isLive}
      data-testid="ts"
    />
  );

  it.each([{isLive: false}, {isLive: true}])(
    'reads a value set to the current time as "now" (isLive: $isLive)',
    ({isLive}) => {
      const {rerender} = render(view('2026-03-25T08:00:00Z', isLive));
      expect(screen.getByTestId('ts')).toHaveTextContent('2 hours ago');

      vi.setSystemTime(LATER);
      rerender(view('2026-03-25T13:00:00Z', isLive));

      expect(screen.getByTestId('ts')).toHaveTextContent(/^now$/);
      expect(screen.getByTestId('ts').getAttribute('aria-label')).toMatch(
        /^now,/,
      );
    },
  );

  it.each([{isLive: false}, {isLive: true}])(
    'reads a new past value against the current clock (isLive: $isLive)',
    ({isLive}) => {
      const {rerender} = render(view('2026-03-25T08:00:00Z', isLive));

      vi.setSystemTime(LATER);
      rerender(view('2026-03-25T11:00:00Z', isLive));

      expect(screen.getByTestId('ts')).toHaveTextContent('2 hours ago');
    },
  );

  it('still reads a genuinely future value as the future', () => {
    const {rerender} = render(view('2026-03-25T08:00:00Z', false));

    vi.setSystemTime(LATER);
    rerender(view('2026-03-25T16:00:00Z', false));

    expect(screen.getByTestId('ts')).toHaveTextContent('in 3 hours');
  });

  it('keeps its clock through a re-render with the same value', () => {
    const {rerender} = render(view('2026-03-25T09:59:45Z', false));
    expect(screen.getByTestId('ts')).toHaveTextContent('15 seconds ago');

    vi.setSystemTime(LATER);
    rerender(view('2026-03-25T09:59:45Z', false));

    expect(screen.getByTestId('ts')).toHaveTextContent('15 seconds ago');
  });

  it('refreshes a new value at its own tier, not the old value\u2019s', () => {
    const {rerender} = render(view('2026-03-25T07:00:00Z', true));
    expect(screen.getByTestId('ts')).toHaveTextContent('3 hours ago');

    // The old value refreshed once a minute. The new one is seconds old, so
    // it refreshes once a second.
    vi.setSystemTime(LATER);
    rerender(view('2026-03-25T13:00:00Z', true));
    act(() => {
      vi.advanceTimersByTime(11_000);
    });

    expect(screen.getByTestId('ts')).toHaveTextContent('11 seconds ago');
  });
});

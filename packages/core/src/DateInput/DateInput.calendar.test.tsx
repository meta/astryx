// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DateInput.calendar.test.tsx
 * @input Uses vitest, Testing Library, temporal-polyfill, DateInput
 * @output Typed entry in calendar systems: partial input, digits, Adar,
 *   Japanese eras, rejected dates, bounds, onChange counts, hint, description
 * @position Testing; validates DateInput typed entry with a calendar
 */

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {Temporal as TemporalPolyfill} from 'temporal-polyfill/full';
import {DateInput, type DateInputProps} from './DateInput';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {formatCalendarDateHint} from '../utils/calendarDateParser';
import type {ISODateString} from '../utils/dateTypes';
import {plainDateFromISO} from '../utils/plainDate';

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

function renderField(locale: string, props: Partial<DateInputProps> = {}) {
  const onChange = vi.fn();
  const result = render(
    <InternationalizationProvider locale={locale}>
      <DateInput label="Date" onChange={onChange} {...props} />
    </InternationalizationProvider>,
  );
  const input = screen.getByRole('combobox');
  return {...result, input, onChange};
}

// A shown status describes the input and announces itself; the alert stays
// empty, so nothing is spoken twice.
function expectShown(input: HTMLElement, box: HTMLElement, text: string) {
  expect(input).toHaveAccessibleDescription(expect.stringContaining(text));
  expect(within(box).getByRole('alert')).toHaveTextContent('');
}

/** Types text one character at a time, as a person does. */
function typeSlowly(input: HTMLElement, text: string) {
  let typed = '';
  for (const ch of text) {
    typed += ch;
    fireEvent.change(input, {target: {value: typed}});
  }
}

describe('DateInput typed entry with a calendar', () => {
  it('reports one Persian date typed in Persian digits, only when complete', () => {
    const {input, onChange} = renderField('fa-IR', {calendar: 'persian'});
    typeSlowly(input, '۱۴۰۵/۸/۱۱');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('2026-11-02');
  });

  it('takes the calendar from the provider', () => {
    const onChange = vi.fn();
    render(
      <InternationalizationProvider locale="fa-IR" calendar="persian">
        <DateInput label="Date" onChange={onChange} />
      </InternationalizationProvider>,
    );
    typeSlowly(screen.getByRole('combobox'), '1405/8/11');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-02');
  });

  it('writes the committed value in the calendar and keeps ISO values', () => {
    renderField('en', {calendar: 'persian', value: '2026-11-02'});
    expect(screen.getByRole('combobox')).toHaveValue('Aban 11, 1405 AP');
  });

  it('keeps system_date ISO and reads ISO input with it', () => {
    const {input, onChange} = renderField('fa-IR', {
      calendar: 'persian',
      format: 'system_date',
      value: '2026-11-02',
    });
    expect(input).toHaveValue('2026-11-02');
    fireEvent.change(input, {target: {value: '2026-11-03'}});
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-03');
  });

  it('reads a plain Adar in a Hebrew leap year as Adar II', () => {
    const {input, onChange} = renderField('en', {calendar: 'hebrew'});
    fireEvent.change(input, {target: {value: '1 Adar 5784'}});
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2024-03-11');
  });

  it('reads Japanese era dates and rejects a year outside its era', () => {
    const {input, onChange, container} = renderField('en', {
      calendar: 'japanese',
    });
    fireEvent.change(input, {target: {value: 'May 1, 1 Reiwa'}});
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2019-05-01');

    fireEvent.change(input, {target: {value: 'May 1, 31 Heisei'}});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expectShown(input, container, 'Enter a real date (Japanese Calendar)');
  });

  it('rejects a date the calendar does not have and keeps it on blur', () => {
    const {input, onChange, container} = renderField('en', {
      calendar: 'persian',
      value: '2026-11-02',
      status: {type: 'warning', message: 'Check the date'},
    });
    fireEvent.change(input, {target: {value: '12/30/1404 AP'}});
    expectShown(input, container, 'Enter a real date (Persian Calendar)');
    fireEvent.blur(input);
    expect(input).toHaveValue('12/30/1404 AP');
    expectShown(input, container, 'Enter a real date (Persian Calendar)');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows an out-of-range error with the bounds in the calendar', () => {
    const {input, onChange, container} = renderField('en', {
      calendar: 'buddhist',
      min: '2026-01-01',
      max: '2026-12-31',
    });
    // A Gregorian year typed into a Buddhist field is Buddhist year 2026.
    fireEvent.change(input, {target: {value: '11/2/2026'}});
    expect(onChange).not.toHaveBeenCalled();
    expectShown(
      input,
      container,
      'Enter a date from January 1, 2569 BE to December 31, 2569 BE',
    );
    fireEvent.change(input, {target: {value: '11/2/2569'}});
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-02');
  });

  it('announces a different message for each kind of rejection', () => {
    const {input, container} = renderField('en', {
      calendar: 'persian',
      max: '2026-12-31',
    });
    fireEvent.change(input, {target: {value: 'abc'}});
    fireEvent.blur(input);
    expectShown(input, container, 'Invalid date');
    fireEvent.change(input, {target: {value: '12/30/1404 AP'}});
    expectShown(input, container, 'Enter a real date (Persian Calendar)');
    fireEvent.change(input, {target: {value: '1/1/1406 AP'}});
    expectShown(input, container, 'on or before Dey 10, 1405 AP');
  });

  it('reports nothing for partial input and stays silent while it grows', () => {
    const {input, onChange, container} = renderField('fa-IR', {
      calendar: 'persian',
    });
    for (const text of [
      '۱',
      '۱۴۰۵',
      '۱۴۰۵/',
      '۱۴۰۵/۸',
      '۱۴۰۵/۸/',
      '۱۴۰۵/۸/۱',
    ]) {
      fireEvent.change(input, {target: {value: text}});
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(within(container).getByRole('alert')).toHaveTextContent('');
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('commits a partial-looking date on blur', () => {
    const {input, onChange} = renderField('fa-IR', {calendar: 'persian'});
    fireEvent.change(input, {target: {value: '۱۴۰۵/۸/۱'}});
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-10-23');
  });

  it('shows a format hint in the empty focused field', () => {
    const {input} = renderField('en', {calendar: 'persian'});
    expect(input).toHaveAttribute('placeholder', 'Select a date');
    fireEvent.focus(input);
    expect(input.getAttribute('placeholder')).toMatch(
      /^e\.g\., \d+\/\d+\/\d+ AP$/,
    );
    fireEvent.blur(input);
    expect(input).toHaveAttribute('placeholder', 'Select a date');
  });

  describe('format hint example date', () => {
    // 2026-11-07 is a Saturday.
    beforeEach(() => {
      vi.useFakeTimers({toFake: ['Date']});
      vi.setSystemTime(new Date(2026, 10, 7, 12));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    function hintFor(props: Partial<DateInputProps>) {
      const {input} = renderField('en', {calendar: 'persian', ...props});
      fireEvent.focus(input);
      return input.getAttribute('placeholder');
    }
    const hintOf = (iso: ISODateString) =>
      `e.g., ${formatCalendarDateHint(plainDateFromISO(iso), 'en', 'persian')}`;

    it('uses max when max is before today', () => {
      expect(hintFor({max: '2026-03-15'})).toBe(hintOf('2026-03-15'));
    });

    it('uses min when min is after today', () => {
      expect(hintFor({min: '2027-02-01'})).toBe(hintOf('2027-02-01'));
    });

    it('uses the nearest weekday when today is a disabled Saturday', () => {
      expect(
        hintFor({
          dateConstraints: [date => date.getDay() !== 0 && date.getDay() !== 6],
        }),
      ).toBe(hintOf('2026-11-06'));
    });
  });

  it('shows a caller placeholder instead of the format hint', () => {
    const {input} = renderField('en', {
      calendar: 'persian',
      placeholder: 'Pick a day',
    });
    fireEvent.focus(input);
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', 'Pick a day');
  });

  it('opens its calendar in the same calendar', () => {
    const {input} = renderField('en', {
      calendar: 'persian',
      value: '2026-11-02',
    });
    fireEvent.keyDown(input, {key: 'ArrowDown'});
    expect(document.querySelector('[role="grid"]')).toHaveAccessibleName(
      'Aban 1405 AP',
    );
  });

  it('names the calendar in the description', () => {
    const {input} = renderField('en', {calendar: 'hebrew'});
    expect(input).toHaveAccessibleDescription('Dates use the Hebrew Calendar');
  });

  it('names no calendar when the field uses the provider calendar', () => {
    render(
      <InternationalizationProvider locale="fa-IR" calendar="persian">
        <DateInput label="Date" onChange={vi.fn()} />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('combobox');
    expect(input).not.toHaveAttribute('aria-describedby');
    fireEvent.focus(input);
    expect(input.getAttribute('placeholder')).toMatch(/^e\.g\./);
  });

  it('names the Gregorian calendar inside a Persian provider', () => {
    render(
      <InternationalizationProvider locale="en" calendar="persian">
        <DateInput label="Date" calendar="gregory" onChange={vi.fn()} />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('combobox');
    expect(input).toHaveAccessibleDescription(
      'Dates use the Gregorian Calendar',
    );
    fireEvent.focus(input);
    expect(input).toHaveAttribute('placeholder', 'Select a date');
  });

  it('names no calendar for an iso8601 field in a Gregorian provider', () => {
    const {input} = renderField('en', {calendar: 'iso8601'});
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('names the Persian calendar without a provider calendar', () => {
    const {input} = renderField('en', {calendar: 'persian'});
    expect(input).toHaveAccessibleDescription('Dates use the Persian Calendar');
  });

  it('keeps the Gregorian field free of a hint and a calendar description', () => {
    const {input} = renderField('en');
    fireEvent.focus(input);
    expect(input).toHaveAttribute('placeholder', 'Select a date');
    expect(input).not.toHaveAttribute('aria-describedby');
  });
});

describe('DateInput onChange while typing a Gregorian date', () => {
  it('fires once for a day-first date typed one key at a time', () => {
    const {input, onChange} = renderField('en-GB');
    typeSlowly(input, '12/01/2026');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-01-12');
  });

  it('commits a two-digit year in the locale order on blur', () => {
    const {input, onChange} = renderField('en-GB');
    typeSlowly(input, '12/01/90');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('1990-01-12');
  });

  it('commits Gregorian text that only parseDateInput reads, on blur only', () => {
    const {input, onChange, container} = renderField('en-US');
    fireEvent.change(input, {target: {value: '2026-01-25 10:00'}});
    expect(onChange).not.toHaveBeenCalled();
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(within(container).getByRole('alert')).toHaveTextContent('');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-01-25');
  });

  it.each([
    ['en-US', 'meeting 3', 'Invalid date'],
    ['en-US', 'marketing 9', 'Invalid date'],
    ['en-US', '2026/04/31', 'Enter a real date'],
    ['en-GB', '2026/04/31', 'Enter a real date'],
    ['en-US', '2/30/26', 'Enter a real date'],
    ['en-US', '2026-02-30T10:00', 'Enter a real date'],
    ['en-US', '2026-02-30 10:00', 'Enter a real date'],
    ['en-US', '2/30/26 10:00 AM', 'Enter a real date'],
    ['en-US', 'meeting 3 10:00', 'Invalid date'],
    ['en-US', '11/9/2026 25:00', 'Invalid date'],
    // A signed number after a time is a zone only when it can be one.
    ['en-US', 'Nov 9 10:30 -2026', 'Invalid date'],
  ])(
    'keeps text that no known form reads as a date (%s %s)',
    (locale, text, message) => {
      const {input, onChange, container} = renderField(locale);
      fireEvent.change(input, {target: {value: text}});
      fireEvent.blur(input);
      expect(input).toHaveValue(text);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expectShown(input, container, message);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['en-GB', '2026-11-09T10:00'],
    ['en-GB', '2026-11-09T00:30:00Z'],
    ['en-GB', '2026-11-09T23:30:00.000-11:00'],
    // Kyrgyz writes the day before the month after a leading year.
    ['ky-KG', '2026-11-09T10:00'],
    ['en-US', '11/9/2026 10:30 AM'],
    ['en-GB', '9/11/2026 10:30 AM'],
    ['en-US', 'Nov 9, 2026 at 10:30 PM'],
    ['fr-FR', '9 nov. 2026, 10:30'],
    ['hu-HU', '2026. 11. 09. 10:30'],
    ['en-US', 'Mon, 09 Nov 2026 00:30:00 GMT'],
    ['en-US', 'Mon Nov 09 2026 10:30:00 GMT-0800 (Pacific Standard Time)'],
    ['en-US', '11/9/2026, 1:30 PM GMT+1'],
    ['en-US', '11/9/2026, 1:30 PM GMT+5:30'],
    ['en-US', '11/9/2026, 11:30 PM PST'],
    ['en-US', 'Nov 9, 2026, 12:30 AM EDT'],
    // French writes a minus sign, not a hyphen, before the offset.
    ['fr-FR', '9 nov. 2026, 23:30 UTC\u221211'],
    ['en-US', '11/9/2026,10:30'],
    // PostgreSQL writes an offset with hours only.
    ['en-US', '2026-11-09 23:30:00-05'],
    ['en-US', '11/9/2026 , 10:30  AM  EST  (New York)'],
    // Chinese writes the zone before the time.
    ['zh-CN', '2026/11/9 GMT-5 23:30'],
  ])(
    'commits the written date of text that ends in a time (%s %s)',
    (locale, text) => {
      const {input, onChange} = renderField(locale);
      fireEvent.change(input, {target: {value: text}});
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-09');
    },
  );

  it('reports a date once when its time is typed one key at a time', () => {
    const {input, onChange} = renderField('en-US');
    typeSlowly(input, '11/9/2026 10:30 AM');
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-09');
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('commits a day-first date that parseDateInput reads, on Enter only', () => {
    const {input, onChange} = renderField('en-US');
    fireEvent.change(input, {target: {value: '25/1/2026'}});
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-01-25');
  });

  it('commits a day-first date that does not exist month-first, on blur only', () => {
    const {input, onChange} = renderField('en-US');
    typeSlowly(input, '13/5/2026');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-05-13');
  });

  it('commits a month-first date that does not exist day-first, on blur', () => {
    const {input, onChange} = renderField('en-GB');
    fireEvent.change(input, {target: {value: '5/13/2026'}});
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-05-13');
  });

  it('never falls back to a month-first reading in a day-first locale', () => {
    const {input, onChange} = renderField('en-GB');
    fireEvent.change(input, {target: {value: '12/01/2026 10:00'}});
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-01-12');
  });

  it.each(['blur', 'Enter'])(
    'keeps a one-digit year on %s and announces it as invalid',
    commit => {
      const {input, onChange, container} = renderField('en-US');
      typeSlowly(input, '1/5/2');
      const alert = within(container).getByRole('alert');
      expect(alert).toHaveTextContent('');
      if (commit === 'blur') {
        fireEvent.blur(input);
      } else {
        fireEvent.keyDown(input, {key: 'Enter'});
      }
      expect(input).toHaveValue('1/5/2');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expectShown(input, container, 'Invalid date');
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['en-GB', '31/02/2026'],
    ['en-US', '2/30/2026'],
  ])(
    'still rejects a Gregorian date that does not exist in either order (%s %s)',
    (locale, text) => {
      const {input, onChange, container} = renderField(locale);
      fireEvent.change(input, {target: {value: text}});
      fireEvent.blur(input);
      expect(input).toHaveValue(text);
      expectShown(input, container, 'Enter a real date');
      // The default calendar is not named.
      expect(input).toHaveAccessibleDescription('Enter a real date');
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it("leaves the calendar's name out when the field uses the provider's calendar", () => {
    const onChange = vi.fn();
    const {container} = render(
      <InternationalizationProvider locale="en" calendar="persian">
        <DateInput label="Date" onChange={onChange} />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: '12/30/1404 AP'}});
    expectShown(input, container, 'Enter a real date');
    expect(input).toHaveAccessibleDescription('Enter a real date');
  });

  it('asks for an available date when a date constraint rules the day out', () => {
    const {input, onChange, container} = renderField('en-US', {
      // 2026-03-15 is a Sunday.
      dateConstraints: [date => date.getDay() !== 0 && date.getDay() !== 6],
    });
    fireEvent.change(input, {target: {value: '03/15/2026'}});
    expect(onChange).not.toHaveBeenCalled();
    expectShown(input, container, 'Enter an available date');
  });

  it('never reads a date that does not exist in another calendar with parseDateInput', () => {
    const {input, onChange, container} = renderField('en', {
      calendar: 'persian',
    });
    fireEvent.change(input, {target: {value: '13/5/1405 AP'}});
    fireEvent.blur(input);
    expect(input).toHaveValue('13/5/1405 AP');
    expectShown(input, container, 'Enter a real date (Persian Calendar)');
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['fa-IR', 'persian', '1404/12/30'],
    ['sv-SE', 'gregory', '2026-02-30'],
  ] as const)(
    'reports no date while %s %s text grows to a day the month lacks',
    (locale, calendar, text) => {
      const {input, onChange} = renderField(locale, {calendar});
      typeSlowly(input, text);
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it('reports a retyped date again after the caller keeps its value', () => {
    const {input, onChange} = renderField('en-US', {value: '2026-01-01'});
    for (let round = 1; round <= 2; round += 1) {
      typeSlowly(input, '11/2/2026');
      fireEvent.blur(input);
      expect(onChange).toHaveBeenCalledTimes(round);
    }
  });

  it('does not fire again on blur for a date it already reported', () => {
    const {input, onChange} = renderField('en-US');
    fireEvent.change(input, {target: {value: '11/2/2026'}});
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-02');
  });
});

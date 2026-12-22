// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library under Hermes's Intl (test/hermesIntl.ts removes what the doc site's Release engine lacks): every
 * example of each component with an Intl path renders, NumberInput commits on a native submit event, the date fields
 * take typed entry, and the shared helper (i18n/intlSupport.ts) reads native digits and separators. Before the
 * NumberInput fix, the submit test here failed with "formatToParts is not a function".
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {describeWithHermesIntl, installHermesIntl} from '../../test/hermesIntl';
import {renderWithTheme} from '../../test/render';
import {pointWithMouse} from '../../test/tree';
import {renderEveryExample} from '../../test/renderEveryExample';
import {examples as avatar} from '../Avatar/Avatar.examples';
import {examples as calendar} from '../Calendar/Calendar.examples';
import {DateInput} from '../DateInput/DateInput';
import {examples as dateInput} from '../DateInput/DateInput.examples';
import {examples as dateRangeInput} from '../DateRangeInput/DateRangeInput.examples';
import {DateTimeInput} from '../DateTimeInput/DateTimeInput';
import {examples as dateTimeInput} from '../DateTimeInput/DateTimeInput.examples';
import {NumberInput} from '../NumberInput/NumberInput';
import {examples as numberInput} from '../NumberInput/NumberInput.examples';
import {parseLocaleNumber} from '../NumberInput/internal/number';
import {examples as pagination} from '../Pagination/Pagination.examples';
import {examples as progressBar} from '../ProgressBar/ProgressBar.examples';
import {examples as textArea} from '../TextArea/TextArea.examples';
import {TimeInput} from '../TimeInput/TimeInput';
import {examples as timeInput} from '../TimeInput/TimeInput.examples';
import {examples as timer} from '../Timer/Timer.examples';
import {examples as timestamp} from '../Timestamp/Timestamp.examples';
import {
  formatRelativeTime,
  intlSupport,
  normalizeNumberText,
  numberSymbols,
  toAsciiDigits,
} from './intlSupport';

const inputs = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'TextInput');
const submit = (text: string) => ({
  nativeEvent: {text, target: 12, eventCount: 1},
});

describeWithHermesIntl('the library', () => {
  it('the helper reports the members Hermes lacks as missing and keeps what it has', () => {
    expect(intlSupport.numberFormat()).toBe(true);
    expect(intlSupport.dateTimeFormat()).toBe(true);
    expect(intlSupport.dateTimeFormatToParts()).toBe(true);
    expect(intlSupport.numberFormatToParts()).toBe(false);
    expect(intlSupport.dateTimeFormatRange()).toBe(false);
    expect(intlSupport.relativeTimeFormat()).toBe(false);
    expect(intlSupport.pluralRules()).toBe(false);
    expect(intlSupport.segmenter()).toBe(false);
    expect(intlSupport.locale()).toBe(false);
  });

  it("relative time: English from CLDR's patterns (as Intl writes it for en), other locales null (callers show an absolute date)", () => {
    expect(formatRelativeTime('en-US', -2, 'hour')).toBe('2 hours ago');
    expect(formatRelativeTime('en-GB', 1, 'day', {style: 'narrow'})).toBe(
      'in 1d',
    );
    expect(formatRelativeTime('en-US', -3, 'minute', {style: 'short'})).toBe(
      '3 minutes ago',
    );
    expect(formatRelativeTime('fr-FR', -2, 'hour')).toBeNull();
    expect(formatRelativeTime('ar-EG', -2, 'hour')).toBeNull();
  });

  it.each([
    ['NumberInput', numberInput],
    ['Timestamp', timestamp],
    ['Timer', timer],
    ['DateInput', dateInput],
    ['TimeInput', timeInput],
    ['DateTimeInput', dateTimeInput],
    ['DateRangeInput', dateRangeInput],
    ['Calendar', calendar],
    ['TextArea', textArea],
    ['Avatar', avatar],
    ['ProgressBar', progressBar],
    ['Pagination', pagination],
  ] as const)('%s: every example and state renders', (_name, set) => {
    expect(
      renderEveryExample(set as never, {themes: ['neutral']}).length,
    ).toBeGreaterThan(0);
  });

  it('NumberInput: Return/Done and the blur commit (a native submit event) parse without formatToParts', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <NumberInput label="Quantity" value={1} onChange={onChange} />,
    );
    const field = () => inputs(tree.root)[0]!;
    act(() => field().props.onFocus({nativeEvent: {target: 12}}));
    act(() => field().props.onSubmitEditing(submit('1')));
    act(() => field().props.onChangeText('1,234.5'));
    act(() => field().props.onSubmitEditing(submit('1,234.5')));
    act(() => field().props.onBlur({nativeEvent: {target: 12}}));
    expect(onChange).toHaveBeenLastCalledWith(1234.5);
  });

  it('DateInput, TimeInput and DateTimeInput: typed entry, Return and blur commit', () => {
    const onDate = jest.fn();
    const onTime = jest.fn();
    const onDateTime = jest.fn();
    const tree = renderWithTheme(
      <>
        <DateInput
          label="Due"
          value="2026-03-21"
          onChange={onDate}
          presentation="bottom-sheet"
        />
        <TimeInput
          label="At"
          value="14:30"
          onChange={onTime}
          presentation="text-input"
        />
        <DateTimeInput
          label="Starts"
          value="2026-03-21T14:30"
          onChange={onDateTime}
          presentation="bottom-sheet"
        />
      </>,
    );
    // The typed date fields (a mouse or trackpad seen on them); on touch the date opens its calendar instead.
    pointWithMouse(tree.root);
    const type = (index: number, text: string) => {
      act(() =>
        inputs(tree.root)[index]!.props.onFocus({nativeEvent: {target: index}}),
      );
      act(() => inputs(tree.root)[index]!.props.onChangeText(text));
      act(() => inputs(tree.root)[index]!.props.onSubmitEditing(submit(text)));
      act(() =>
        inputs(tree.root)[index]!.props.onBlur({nativeEvent: {target: index}}),
      );
    };
    type(0, '12/31/2026');
    type(1, '9:15 pm');
    type(2, '04/01/2026');
    type(3, '07:45');
    expect(onDate).toHaveBeenLastCalledWith('2026-12-31');
    expect(onTime).toHaveBeenLastCalledWith('21:15');
    // value stays the prop (uncontrolled here): each part commits against it
    expect(onDateTime.mock.calls).toEqual([
      ['2026-04-01T14:30'],
      ['2026-03-21T07:45'],
    ]);
  });
});

describe('relative time with Intl.RelativeTimeFormat (Node; a future Hermes)', () => {
  it('uses the engine for every locale', () => {
    expect(formatRelativeTime('fr-FR', -2, 'hour')).toBe(
      new Intl.RelativeTimeFormat('fr-FR', {numeric: 'always'}).format(
        -2,
        'hour',
      ),
    );
    expect(formatRelativeTime('en-US', -1, 'day', {numeric: 'auto'})).toBe(
      'yesterday',
    );
  });
});

describe.each([
  ['with formatToParts (Android, Node)', false],
  ['without formatToParts (iOS Hermes)', true],
])('number text under native digits and separators, %s', (_label, hermes) => {
  let restore: () => void = () => undefined;
  beforeEach(() => {
    if (hermes) {
      restore = installHermesIntl();
    }
  });
  afterEach(() => restore());

  it.each([
    ['ar-EG', '١٬٢٣٤٫٥', 1234.5],
    ['ar-EG', '\u061c-١٢', -12],
    ['ar-EG', '1234.5', 1234.5],
    ['fa-IR', '۱۲۳٫۵', 123.5],
    ['fa-IR', '\u200e\u2212۱۲', -12],
    ['bn-BD', '১,২৩৪.৫', 1234.5],
    ['th-TH-u-nu-thai', '๑,๒๓๔.๕', 1234.5],
    ['hi-IN-u-nu-deva', '१,२३४.५', 1234.5],
    ['de-DE', '1.234,5', 1234.5],
    ['fr-FR', '1\u202f234,5', 1234.5],
    ['en-US', '１２３', 123],
  ])('%s reads %j as %d', (locale, text, expected) => {
    expect(parseLocaleNumber(text, locale)).toBe(expected);
  });

  it.each([
    'ar-EG',
    'fa-IR',
    'bn-BD',
    'th-TH-u-nu-thai',
    'hi-IN-u-nu-deva',
    'de-DE',
    'fr-FR',
    'de-CH',
    'en-IN',
  ])('%s reads its own formatted numbers back', locale => {
    for (const value of [-1234.5, 1234567.25, 0.5, 42]) {
      expect(
        parseLocaleNumber(new Intl.NumberFormat(locale).format(value), locale),
      ).toBe(value);
    }
  });

  it('separators carry no bidi marks; digits from every listed block become ASCII', () => {
    expect(numberSymbols('ar-EG').minus).toBe('-');
    expect(numberSymbols('fa-IR').decimal).toBe('\u066b');
    expect(toAsciiDigits('٠١٢٣٤٥٦٧٨٩ ۰۱۲ ০১২ ๐๑๒ ०१२ ０１２')).toBe(
      '0123456789 012 012 012 012 012',
    );
    expect(normalizeNumberText('\u200f١٬٢٣٤', 'ar-EG')).toBe('1234');
  });
});

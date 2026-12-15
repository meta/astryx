// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Calendar. These tests check what the view tree sets (day buttons, their names and states, the values reported,
 * announcement and focus calls), not what VoiceOver or TalkBack read.
 */
import React from 'react';
import {Dimensions} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {finger} from '../../test/responder';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {Calendar} from './Calendar';
import {CALENDAR_CONTRACT} from './Calendar.contract';
import {examples} from './Calendar.examples';
import {
  CalendarView,
  columnFloorOf,
  fittedColumnOf,
  headsAreNarrow,
  textFitOf,
} from './internal/CalendarView';
import {
  addMonths,
  isoWeekNumber,
  monthGrid,
  parseInterval,
  rangeSpan,
  violatesSpan,
} from './internal/dates';
import {EN_US_STRINGS} from '../i18n/strings';
import {
  formatDateRange,
  narrowFromShort,
  numericDateOrder,
  parseDateText,
  relativeWords,
} from './internal/intl';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {CALENDAR_TODAY_RING_WIDTH} from './Calendar.styles';

/** The day button whose spoken name starts with the given words ("Sunday, March 22, 2026"). */
function day(root: ReactTestInstance, label: string): ReactTestInstance {
  const hit = findAllByRole(root, 'button').find(node =>
    String(node.props.accessibilityLabel).startsWith(label),
  );
  if (!hit) {
    throw new Error(`no day button ${label}`);
  }
  return hit;
}
const queryDay = (root: ReactTestInstance, label: string) =>
  findAllByRole(root, 'button').find(node =>
    String(node.props.accessibilityLabel).startsWith(label),
  ) ?? null;

/** The host View that holds a day's numeral (the selected disc). */
function disc(text: ReactTestInstance): ReactTestInstance {
  let node: ReactTestInstance | null = text.parent;
  while (node && (node.type as unknown) !== 'View') {
    node = node.parent;
  }
  return node ?? text;
}

beforeEach(() => {
  jest.setSystemTime(new Date(2026, 2, 15, 12));
});

describe('Calendar', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: core defaults; dateConstraints and handleRef web-only; ISO strings and numeric weekStartsOn overrides', () => {
    expect(CALENDAR_CONTRACT.core.mode?.default).toBe('single');
    expect(CALENDAR_CONTRACT.core.numberOfMonths?.values).toEqual([1, 2]);
    expect(CALENDAR_CONTRACT.core.hasOutsideDays?.default).toBe(true);
    expect(CALENDAR_CONTRACT.core.weekStartsOn?.default).toBe(0);
    expect(CALENDAR_CONTRACT.webOnly).toEqual([
      'dateConstraints',
      'handleRef',
      'calendar',
    ]);
    expect(CALENDAR_CONTRACT.typeOverrides).toEqual(
      expect.arrayContaining(['value', 'onChange', 'weekStartsOn']),
    );
  });

  it('date math: ISO weeks, month grids, month arithmetic, intervals and spans', () => {
    expect(isoWeekNumber('2026-01-01')).toBe(1);
    expect(isoWeekNumber('2021-01-03')).toBe(53);
    expect(isoWeekNumber('2026-03-21')).toBe(12);
    expect(monthGrid('2026-03-01', 0, false)).toHaveLength(6);
    expect(monthGrid('2026-03-01', 0, true)).toHaveLength(5);
    expect(monthGrid('2026-03-01', 1, true)[0]?.days[0]?.iso).toBe(
      '2026-02-23',
    );
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(parseInterval('2026-03-25/2026-03-21')).toEqual({
      start: '2026-03-21',
      end: '2026-03-25',
    });
    expect(parseInterval('2026-02-30/2026-03-01')).toBeNull();
    expect(rangeSpan('2026-03-01', '2026-03-07')).toBe(7);
    expect(violatesSpan('2026-03-10', '2026-03-17', undefined, 7)).toBe(true);
    expect(violatesSpan('2026-03-10', '2026-03-11', 3, undefined)).toBe(true);
  });

  it('Intl: locale field order and typed dates; ranges joined by formatRange or an en dash', () => {
    expect(numericDateOrder('en-US')).toEqual(['m', 'd', 'y']);
    expect(numericDateOrder('de-DE')).toEqual(['d', 'm', 'y']);
    expect(numericDateOrder('ja-JP')).toEqual(['y', 'm', 'd']);
    expect(parseDateText('3/21/2026', 'en-US')).toBe('2026-03-21');
    expect(parseDateText('21.03.2026', 'de-DE')).toBe('2026-03-21');
    expect(parseDateText('March 21, 2026', 'en-US')).toBe('2026-03-21');
    expect(parseDateText('21 mars 2026', 'fr-FR')).toBe('2026-03-21');
    expect(parseDateText('3/21', 'en-US', '2026-01-01')).toBe('2026-03-21');
    expect(parseDateText('2/30/2026', 'en-US')).toBeNull();
    expect(parseDateText('soon', 'en-US')).toBeNull();
    expect(
      formatDateRange('2026-03-21', '2026-03-25', EN_US_STRINGS, 'date'),
    ).toMatch(/Mar 21\s?–\s?25, 2026/);
  });

  it('Intl fallbacks: without RelativeTimeFormat the relative words come from the catalog; without formatRange the dates are joined', () => {
    const intl = Intl as unknown as {RelativeTimeFormat?: unknown};
    const saved = intl.RelativeTimeFormat;
    const proto = Intl.DateTimeFormat.prototype as unknown as {
      formatRange?: unknown;
    };
    const savedRange = proto.formatRange;
    try {
      delete intl.RelativeTimeFormat;
      delete proto.formatRange;
      expect(relativeWords({...EN_US_STRINGS, locale: 'de-AT'})).toEqual({
        today: 'today',
        nextMonth: 'next month',
        previousMonth: 'last month',
        nextDay: 'tomorrow',
        previousDay: 'yesterday',
      });
      expect(
        formatDateRange('2026-03-21', '2026-03-25', EN_US_STRINGS, 'date'),
      ).toBe('Mar 21, 2026 – Mar 25, 2026');
      // The fallbacks are catalog members, so an app's InternationalizationProvider overrides reach them.
      expect(
        relativeWords({...EN_US_STRINGS, locale: 'de-AT', today: 'heute'})
          .today,
      ).toBe('heute');
      expect(
        formatDateRange(
          '2026-03-21',
          '2026-03-25',
          {...EN_US_STRINGS, dateRangeSeparator: ' bis '},
          'date',
        ),
      ).toBe('Mar 21, 2026 bis Mar 25, 2026');
    } finally {
      intl.RelativeTimeFormat = saved;
      proto.formatRange = savedRange;
    }
    expect(relativeWords({...EN_US_STRINGS, locale: 'de-DE'}).today).toBe(
      'heute',
    );
  });

  it('single mode: a day press reports its ISO date; the selected day is selected; uncontrolled keeps its own value', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={onChange} />,
    );
    expectAccessible(day(tree.root, 'Saturday, March 21, 2026'), {
      role: 'button',
      state: {selected: true, disabled: false},
    });
    press(day(tree.root, 'Sunday, March 22, 2026'));
    expect(onChange).toHaveBeenCalledWith('2026-03-22');
    const own = renderWithTheme(<Calendar defaultValue="2026-03-03" />);
    press(day(own.root, 'Thursday, March 5, 2026'));
    expect(
      day(own.root, 'Thursday, March 5, 2026').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      day(own.root, 'Tuesday, March 3, 2026').props.accessibilityState.selected,
    ).toBe(false);
  });

  it('range mode: start then end reports one interval (sorted); the days between are selected; the start again commits one day', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar mode="range" value="" onChange={onChange} />,
    );
    press(day(tree.root, 'Friday, March 20'));
    expect(onChange).not.toHaveBeenCalled();
    expect(day(tree.root, 'Friday, March 20').props.accessibilityLabel).toMatch(
      /start date$/,
    );
    press(day(tree.root, 'Monday, March 16'));
    expect(onChange).toHaveBeenLastCalledWith('2026-03-16/2026-03-20');
    press(day(tree.root, 'Tuesday, March 10'));
    press(day(tree.root, 'Tuesday, March 10'));
    expect(onChange).toHaveBeenLastCalledWith('2026-03-10/2026-03-10');
    const shown = renderWithTheme(
      <Calendar
        mode="range"
        value="2026-03-09/2026-03-13"
        onChange={() => undefined}
      />,
    );
    expect(
      day(shown.root, 'Wednesday, March 11').props.accessibilityState.selected,
    ).toBe(true);
    expect(
      day(shown.root, 'Friday, March 13').props.accessibilityLabel,
    ).toMatch(/end date$/);
    expect(
      day(shown.root, 'Saturday, March 14').props.accessibilityState.selected,
    ).toBe(false);
  });

  it('range spans: days too close or too far from the start are disabled; a longer minimum cancels on the start', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar
        mode="range"
        value=""
        onChange={onChange}
        minRangeSpan={3}
        maxRangeSpan={5}
      />,
    );
    press(day(tree.root, 'Tuesday, March 10'));
    expect(
      day(tree.root, 'Wednesday, March 11').props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      day(tree.root, 'Thursday, March 12').props.accessibilityState.disabled,
    ).toBe(false);
    expect(
      day(tree.root, 'Sunday, March 15').props.accessibilityState.disabled,
    ).toBe(true);
    press(day(tree.root, 'Tuesday, March 10'));
    expect(onChange).not.toHaveBeenCalled();
    expect(
      day(tree.root, 'Wednesday, March 11').props.accessibilityState.disabled,
    ).toBe(false);
  });

  it('min/max disable days outside the window and stop navigation at its ends', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar
        value="2026-03-18"
        onChange={onChange}
        min="2026-03-10"
        max="2026-04-20"
      />,
    );
    const early = day(tree.root, 'Monday, March 9');
    expectAccessible(early, {state: {disabled: true}});
    press(early);
    expect(onChange).not.toHaveBeenCalled();
    const [previous, next] = findAllByRole(tree.root, 'button').filter(node =>
      /^(Previous|Next), /.test(String(node.props.accessibilityLabel)),
    );
    expect(previous?.props.accessibilityState.disabled).toBe(true);
    expect(next?.props.accessibilityState.disabled).toBe(false);
    expect(
      flattenedStyle(
        early.findAll(node => (node.type as unknown) === 'Text')[0]!,
      ).opacity,
    ).toBeUndefined();
  });

  it('navigation: previous/next name the target month, report focusDate, and announce the new month once (not at mount)', () => {
    const onFocusDateChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={() => undefined} />,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    const next = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Next, April 2026',
    );
    press(next!);
    expect(findByText(tree.root, 'April 2026')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['April 2026']);
    const controlled = renderWithTheme(
      <Calendar
        value="2026-03-21"
        onChange={() => undefined}
        focusDate="2026-05-01"
        onFocusDateChange={onFocusDateChange}
      />,
    );
    expect(findByText(controlled.root, 'May 2026')).toBeTruthy();
    press(
      findAllByRole(controlled.root, 'button').find(
        node => node.props.accessibilityLabel === 'Previous, April 2026',
      )!,
    );
    expect(onFocusDateChange).toHaveBeenCalledWith('2026-04-01');
    expect(findByText(controlled.root, 'May 2026')).toBeTruthy();
  });

  it('outside days: shown and pickable by default (bringing their month into view); hidden with hasOutsideDays false', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={onChange} />,
    );
    press(day(tree.root, 'Wednesday, April 1'));
    expect(onChange).toHaveBeenCalledWith('2026-04-01');
    expect(findByText(tree.root, 'April 2026')).toBeTruthy();
    const without = renderWithTheme(
      <Calendar
        value="2026-03-21"
        onChange={() => undefined}
        hasOutsideDays={false}
      />,
    );
    expect(queryDay(without.root, 'Saturday, February 28')).toBeNull();
    expect(queryDay(without.root, 'Sunday, March 1')).not.toBeNull();
  });

  it('week numbers, week start and today: ISO week names, Monday first, the today word from Intl', () => {
    const tree = renderWithTheme(
      <Calendar
        value="2026-03-21"
        onChange={() => undefined}
        hasWeekNumbers
        weekStartsOn={1}
      />,
    );
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'Week 12' &&
          typeof node.type === 'string',
      ).length,
    ).toBe(1);
    const headers = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        /day$/.test(String(node.props.accessibilityLabel)) &&
        node.props.accessibilityRole === undefined,
    );
    expect(headers[0]?.props.accessibilityLabel).toBe('Monday');
    expect(
      day(tree.root, 'Sunday, March 15, 2026').props.accessibilityLabel,
    ).toBe('Sunday, March 15, 2026, today');
  });

  it('locale: the InternationalizationProvider locale names months and weekdays through Intl', () => {
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={() => undefined} />,
      {strings: {locale: 'fr-FR'}},
    );
    expect(findByText(tree.root, 'mars 2026')).toBeTruthy();
    expect(day(tree.root, 'samedi 21 mars 2026')).toBeTruthy();
  });

  it('picker focus: isAutoFocus sends screen-reader focus to the selected day', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <CalendarView
            value="2026-03-21"
            onChange={() => undefined}
            isAutoFocus
          />,
        ),
      );
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    // The focused view is RN's mocked View instance; read its own props.
    expect(
      (
        fakeAccessibilityInfo.focused as Array<{
          props?: {accessibilityLabel?: string};
        }>
      ).map(node => node.props?.accessibilityLabel),
    ).toEqual(['Saturday, March 21, 2026']);
    act(() => tree!.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    const tree = renderWithTheme(
      <Calendar id="cal" value="2026-03-21" onChange={() => undefined} />,
    );
    expect(findByTestID(tree.root, 'cal').props.nativeID).toBe('cal');
    const hidden = renderWithTheme(
      <Calendar
        id="cal"
        isHidden
        value="2026-03-21"
        onChange={() => undefined}
      />,
    );
    expect(flattenedStyle(findByTestID(hidden.root, 'cal')).display).toBe(
      'none',
    );
    expect(
      findByTestID(hidden.root, 'cal').props.accessibilityElementsHidden,
    ).toBe(true);
  });

  it('web parity (core Calendar/styles.ts): accent disc only on a selection end, today ring, plain-weight numerals, header and inset', () => {
    const t = neutralTheme.light;
    const numeral = (root: ReactTestInstance, label: string) =>
      day(root, label).findAll(node => (node.type as unknown) === 'Text')[0]!;
    const ring = (color: string) => [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 0,
        spreadDistance: CALENDAR_TODAY_RING_WIDTH,
        color,
        inset: true,
      },
    ];
    const range = renderWithTheme(
      <Calendar
        id="cal"
        mode="range"
        value="2026-03-09/2026-03-17"
        onChange={() => undefined}
      />,
    );
    expect(
      flattenedStyle(disc(numeral(range.root, 'Monday, March 9')))
        .backgroundColor,
    ).toBe(t.color.accent);
    expect(
      flattenedStyle(disc(numeral(range.root, 'Wednesday, March 11')))
        .backgroundColor,
    ).toBeUndefined();
    // Today (March 15) inside the range: the textPrimary ring, primary words.
    expect(
      flattenedStyle(disc(numeral(range.root, 'Sunday, March 15'))).boxShadow,
    ).toEqual(ring(t.color.textPrimary));
    expect(flattenedStyle(numeral(range.root, 'Sunday, March 15')).color).toBe(
      t.color.textPrimary,
    );
    expect(
      flattenedStyle(numeral(range.root, 'Monday, March 9')).fontWeight,
    ).toBe(
      flattenedStyle(numeral(range.root, 'Wednesday, March 11')).fontWeight,
    );
    expect(flattenedStyle(findByTestID(range.root, 'cal')).padding).toBe(
      t.space.s3,
    );
    expect(flattenedStyle(disc(findByText(range.root, 'March 2026'))).gap).toBe(
      t.space.s2,
    );
    const single = renderWithTheme(
      <Calendar value="2026-03-21" onChange={() => undefined} />,
    );
    expect(
      flattenedStyle(disc(numeral(single.root, 'Sunday, March 15'))).boxShadow,
    ).toEqual(ring(t.color.borderEmphasized));
    expect(
      flattenedStyle(disc(numeral(single.root, 'Saturday, March 21')))
        .borderWidth,
    ).toBeUndefined();
  });

  it('reads the theme: neutral and y2k paint the selected day differently; renders with no provider', () => {
    expectTwoThemes(
      <Calendar value="2026-03-21" onChange={() => undefined} />,
      root => [disc(findByText(root, '21')), findByText(root, 'March 2026')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Calendar id="cal" value="2026-03-21" onChange={() => undefined} />,
      );
    });
    expect(queryByTestID(tree!.root, 'cal')).toBeTruthy();
    act(() => tree!.unmount());
  });

  it('dayMarks (library addition): up to three dots under a marked day of the shown month, the count in its spoken name; none on outside days', () => {
    const tree = renderWithTheme(
      <Calendar
        defaultValue="2026-03-15"
        dayMarks={[
          {date: '2026-03-10', count: 1},
          {date: '2026-03-12', count: 5},
          {date: '2026-04-02', count: 2},
          {date: '2026-03-20', count: 0},
        ]}
      />,
    );
    const dots = (iso: string) => {
      const marks = queryByTestID(tree.root, `calendar-marks-${iso}`);
      return marks
        ? marks.findAll(node => typeof node.type === 'string' && node !== marks)
            .length
        : 0;
    };
    expect(dots('2026-03-10')).toBe(1);
    expect(dots('2026-03-12')).toBe(3);
    expect(dots('2026-03-20')).toBe(0);
    // April 2 shows as an outside day: no dots.
    expect(queryByTestID(tree.root, 'calendar-marks-2026-04-02')).toBeNull();
    expect(
      day(tree.root, 'Thursday, March 12, 2026').props.accessibilityLabel,
    ).toMatch(/5 events$/);
    expect(
      day(tree.root, 'Tuesday, March 10, 2026').props.accessibilityLabel,
    ).toMatch(/1 event$/);
    expect(
      day(tree.root, 'Wednesday, March 11, 2026').props.accessibilityLabel,
    ).not.toMatch(/event/);
  });

  it('hasSwipeNavigation (library addition): a horizontal swipe over the grid steps the month, short drags and vertical ones do not; off by default', () => {
    const onFocusDateChange = jest.fn();
    const tree = renderWithTheme(
      <Calendar
        defaultValue="2026-03-15"
        hasSwipeNavigation
        onFocusDateChange={onFocusDateChange}
      />,
    );
    // A drag that starts on a day button (the grid's pan handlers are on the months row above it).
    const anyDay = () =>
      findAllByRole(tree.root, 'button').find(node =>
        /, 2026/.test(String(node.props.accessibilityLabel)),
      )!;
    const release = (dx: number, dy = 0) =>
      finger(anyDay(), 200, 300)
        .move(200 + dx / 2, 300 + dy / 2)
        .move(200 + dx, 300 + dy, 200)
        .release();
    release(-120);
    expect(onFocusDateChange).toHaveBeenLastCalledWith('2026-04-01');
    release(120);
    expect(onFocusDateChange).toHaveBeenLastCalledWith('2026-03-01');
    onFocusDateChange.mockClear();
    release(-20);
    release(30, -160);
    expect(onFocusDateChange).not.toHaveBeenCalled();
    const plain = renderWithTheme(<Calendar defaultValue="2026-03-15" />);
    expect(
      plain.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.onResponderRelease === 'function' &&
          typeof node.props.onMoveShouldSetResponder === 'function' &&
          node.props.onTouchStart !== undefined,
      ).length,
    ).toBe(0);
  });

  it('AX1: one month’s seven columns fit a 402 pt phone (378 pt inside the inset); the floor is the day disc, the days keep vertical-only hit slop', () => {
    const PHONE = 402;
    // iOS AX1 body (28 / 17) and the simulator's measured AX1 day disc (50 pt from the 28 pt element: 1.79).
    for (const textScale of [28 / 17, 50 / 28]) {
      const tree = renderWithTheme(
        <Calendar id="cal" defaultValue="2026-03-21" />,
        {textScale},
      );
      const root = findByTestID(tree.root, 'cal');
      const inset = Number(flattenedStyle(root).padding ?? 0);
      const saturday = day(tree.root, 'Saturday, March 21, 2026');
      const cell = flattenedStyle(saturday);
      const floor = Number(cell.minWidth);
      expect(cell.flexBasis).toBe(floor);
      expect(7 * floor).toBeLessThanOrEqual(PHONE - 2 * inset);
      // The month's own floor (a parent that sizes to its content measures it) fits too.
      const month = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          Number(flattenedStyle(node).minWidth) === 7 * floor,
      );
      expect(month.length).toBeGreaterThan(0);
      // The floor is the disc itself: the selected day's disc is as wide as its column floor.
      const discs = saturday.findAll(
        node =>
          typeof node.type === 'string' &&
          Number(flattenedStyle(node).height) === floor,
      );
      expect(discs.length).toBeGreaterThan(0);
      // Touching days: hit slop pads vertically only (fddad654), once the cell has measured itself.
      act(() =>
        saturday.props.onLayout?.({
          nativeEvent: {layout: {x: 0, y: 0, width: floor, height: 44}},
        }),
      );
      const slop = day(tree.root, 'Saturday, March 21, 2026').props.hitSlop as
        {left?: number; right?: number} | undefined;
      if (slop) {
        expect([slop.left, slop.right]).toEqual([0, 0]);
      }
      act(() => tree.unmount());
    }
  });

  const headMeasures = (root: ReactTestInstance) =>
    root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).position === 'absolute' &&
        flattenedStyle(node).opacity === 0 &&
        typeof node.props.onLayout === 'function',
    );
  const measured = (measure: ReactTestInstance, width: number) =>
    act(() =>
      measure.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width, height: 16}},
      }),
    );
  const headTexts = (root: ReactTestInstance) =>
    root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          /^(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day$/.test(
            String(node.props.accessibilityLabel),
          ),
      )
      .map(
        cell =>
          cell.findAll(node => typeof node.props.children === 'string')[0]
            ?.props.children,
      );

  it('review: the narrow-name fallback skips a prefix every short name shares (a zh catalog gives 日 一 二…, not 周 seven times)', () => {
    expect(
      narrowFromShort(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
    ).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    expect(
      narrowFromShort(['周日', '周一', '周二', '周三', '周四', '周五', '周六']),
    ).toEqual(['日', '一', '二', '三', '四', '五', '六']);
    expect(
      narrowFromShort([
        '星期日',
        '星期一',
        '星期二',
        '星期三',
        '星期四',
        '星期五',
        '星期六',
      ]),
    ).toEqual(['日', '一', '二', '三', '四', '五', '六']);
    expect(narrowFromShort(['日', '月', '火', '水', '木', '金', '土'])).toEqual(
      ['日', '月', '火', '水', '木', '金', '土'],
    );
  });

  it('weekday heads: a column is never narrower than the widest head plus space.s0_5 either side (they ran together at the disc floor)', () => {
    expect(columnFloorOf(28, 0, 2)).toBe(28); // not measured yet: the disc
    expect(columnFloorOf(28, 28.6, 2)).toBe(33); // default text: "Mon" 28.6 pt + 2 \u00b7 2, rounded up
    expect(columnFloorOf(50, 40.2, 2)).toBe(50); // the disc wider than a head and its gaps
    const gap = Number(neutralTheme.light.space.s0_5);
    for (const textScale of [1, 28 / 17]) {
      const tree = renderWithTheme(
        <Calendar id="cal" defaultValue="2026-03-21" />,
        {textScale},
      );
      const saturday = () => day(tree.root, 'Saturday, March 21, 2026');
      const discFloor = Number(flattenedStyle(saturday()).minWidth);
      // The hidden copies of the heads: out of flow, transparent, the short and the narrow names, each at its own width.
      const [short, narrow] = headMeasures(tree.root);
      const names = (measure: ReactTestInstance | undefined) =>
        measure!
          .findAll(
            node =>
              typeof node.type === 'string' &&
              typeof node.props.children === 'string',
          )
          .map(node => node.props.children);
      expect(names(short)).toEqual([
        'Sun',
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
      ]);
      expect(names(narrow)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
      const head = 0.92 * discFloor; // wider than the disc once its gaps are added
      measured(short!, head);
      measured(narrow!, 0.4 * discFloor);
      const floor = Math.ceil(head + 2 * gap);
      expect(Number(flattenedStyle(saturday()).minWidth)).toBe(floor);
      expect(flattenedStyle(saturday()).flexBasis).toBe(floor);
      // The weekday cells and the month's own floor follow; the heads stay the short names.
      const heads = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Monday',
      );
      expect(Number(flattenedStyle(heads[0]!).minWidth)).toBe(floor);
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            Number(flattenedStyle(node).minWidth) === 7 * floor,
        ).length,
      ).toBeGreaterThan(0);
      expect(headTexts(tree.root)).toEqual([
        'Sun',
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
      ]);
      act(() => tree.unmount());
    }
  });

  it('weekday heads: where seven short-name columns would not fit the window (AX1 on a phone), the heads are the narrow names and the disc is the floor again', () => {
    // A 402 pt phone, the calendar's s3 inset: 378 pt. AX1 in this theme: ~54 pt short heads, a 50 pt disc.
    expect(headsAreNarrow(columnFloorOf(50, 54, 2), 0, 402, 12)).toBe(true); // 7 \u00d7 58 > 378
    expect(headsAreNarrow(columnFloorOf(28, 28.6, 2), 0, 402, 12)).toBe(false); // default text: 7 \u00d7 33
    expect(headsAreNarrow(columnFloorOf(50, 0, 2), 0, 402, 12)).toBe(false); // not measured yet
    expect(headsAreNarrow(columnFloorOf(44, 46, 2), 0, 402, 12)).toBe(false); // 7 \u00d7 50 = 350
    expect(headsAreNarrow(columnFloorOf(44, 46, 2), 33, 402, 12)).toBe(true); // + a week-number column: 383
    // Rendered in the test renderer's window (750 pt wide): short heads too wide for it switch to the narrow names.
    const tree = renderWithTheme(<Calendar defaultValue="2026-03-21" />);
    const [short, narrow] = headMeasures(tree.root);
    const discFloor = Number(
      flattenedStyle(day(tree.root, 'Saturday, March 21, 2026')).minWidth,
    );
    measured(short!, 120);
    measured(narrow!, 12);
    expect(headTexts(tree.root)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    expect(
      Number(
        flattenedStyle(day(tree.root, 'Saturday, March 21, 2026')).minWidth,
      ),
    ).toBe(
      Math.max(
        discFloor,
        Math.ceil(12 + 2 * Number(neutralTheme.light.space.s0_5)),
      ),
    );
    // The long names stay on the cells for assistive technology.
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Wednesday',
      ).length,
    ).toBe(1);
  });

  it('example audit A1: the width the calendar is given decides too — narrow heads, then columns and discs fitted to it', () => {
    // The pure rule: the floor where seven fit, else the room there is (unmeasured keeps the floor); under the minimum the
    // numerals shrink to the room (textFitOf) instead of pushing columns off the screen.
    expect(fittedColumnOf(46, 0, 12, 0, 34)).toBe(46); // not laid out yet
    expect(fittedColumnOf(46, 400, 12, 0, 34)).toBe(46); // room for seven floors
    expect(fittedColumnOf(46, 296, 12, 0, 34)).toBe(38); // (296 - 24) / 7 = 38.9
    expect(fittedColumnOf(46, 200, 12, 0, 34)).toBe(25); // (200 - 24) / 7 = 25.1: seven columns always fit
    expect(textFitOf(25, 34)).toBeCloseTo(25 / 34);
    expect(textFitOf(38, 34)).toBe(1);
    expect(textFitOf(38, 0)).toBe(1);
    expect(fittedColumnOf(46, 296, 12, 0, 0)).toBe(46); // minimum not measured yet
    // AX1 in a container narrower than the window (a 296 pt stage, a card): the root reports its width.
    const tree = renderWithTheme(
      <Calendar id="cal" defaultValue="2026-03-21" />,
      {textScale: 28 / 17},
    );
    const [short, narrow, numeral] = headMeasures(tree.root);
    measured(short!, 47);
    measured(narrow!, 14);
    measured(numeral!, 31);
    const root = findByTestID(tree.root, 'cal');
    const inset = Number(flattenedStyle(root).padding ?? 0);
    expect(headTexts(tree.root)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]); // the window still fits them
    act(() =>
      root.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 296, height: 400}},
      }),
    );
    expect(headTexts(tree.root)).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    const saturday = day(tree.root, 'Saturday, March 21, 2026');
    const column = Number(flattenedStyle(saturday).minWidth);
    expect(7 * column).toBeLessThanOrEqual(296 - 2 * inset);
    expect(column).toBeGreaterThanOrEqual(
      Math.ceil(31 + 2 * Number(neutralTheme.light.space.s0_5)),
    );
    // The disc shrinks to the column, so neighbouring days never overlap.
    expect(
      saturday.findAll(
        node =>
          typeof node.type === 'string' &&
          Number(flattenedStyle(node).width) === column &&
          Number(flattenedStyle(node).height) === column,
      ).length,
    ).toBeGreaterThan(0);
  });

  it.each([402, 320])(
    'AX5 on a %i pt phone: seven columns fit (the day numerals and heads shrink to them, as the platform caps its day numbers) and the month title has its own line',
    width => {
      const ax5 = 53 / 17;
      const tree = renderWithTheme(
        <Calendar id="cal" defaultValue="2026-11-21" />,
        {textScale: ax5},
      );
      const [short, narrow, numeral] = headMeasures(tree.root);
      // AX5 in this theme: two-digit numerals ~66 pt, narrow heads ~36 pt, at their own (unshrunk) size.
      measured(short!, 120);
      measured(narrow!, 36);
      measured(numeral!, 66);
      const root = findByTestID(tree.root, 'cal');
      const inset = Number(flattenedStyle(root).padding ?? 0);
      act(() =>
        root.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width, height: 900}},
        }),
      );
      const saturday = day(tree.root, 'Saturday, November 21, 2026');
      const column = Number(flattenedStyle(saturday).minWidth);
      expect(7 * column).toBeLessThanOrEqual(width - 2 * inset);
      const gap = Number(neutralTheme.light.space.s0_5);
      const fit = column / (66 + 2 * gap);
      expect(fit).toBeLessThan(1);
      // The numeral is drawn at the fitted size; the hidden measuring copy keeps the full size (no feedback loop).
      const numeralText = saturday.findAll(
        node => typeof node.type === 'string' && node.props.children === '21',
      )[0]!;
      const full = Number(
        flattenedStyle(
          numeral!.findAll(
            node =>
              typeof node.type === 'string' &&
              typeof node.props.children === 'string',
          )[0]!,
        ).fontSize,
      );
      expect(Number(flattenedStyle(numeralText).fontSize)).toBeCloseTo(
        full * fit,
      );
      // The weekday heads shrink with them.
      const mondayHead = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Monday',
      )[0]!;
      const headText = mondayHead.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.children === 'string',
      )[0]!;
      expect(Number(flattenedStyle(headText).fontSize)).toBeLessThan(full);
      // The month title is not between the arrows: it is the header's first line, over the arrow row.
      const title = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'header' &&
          node.props.children === 'November 2026',
      )[0]!;
      const arrows = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.accessibilityLabel === 'string' &&
          node.props.accessibilityLabel.startsWith('Previous'),
      );
      expect(arrows.length).toBeGreaterThan(0);
      // The nearest host view holding both the title and an arrow.
      const sharesRow = (node: ReactTestInstance) => {
        for (
          let at: ReactTestInstance | null = node.parent;
          at;
          at = at.parent
        ) {
          if (
            typeof at.type === 'string' &&
            at.findAll(other => other === arrows[0]).length > 0
          ) {
            return at;
          }
        }
        return null;
      };
      const commonWithArrow = sharesRow(title)!;
      expect(flattenedStyle(commonWithArrow).flexDirection).not.toBe('row');
      act(() => tree.unmount());
    },
  );

  it('AX5 full width on a 402 pt phone (the Showcase Calendar month): the zero-height sizer never asks for more than the window allows, and the squeezed columns are capped, so the day rows lay out in the fitted columns', () => {
    // On device the sizer was seven theme discs wide (7 × 100 = 700 pt at AX5) inside a 402 pt root: the
    // month fitted to 378 pt, but its day and weekday rows laid out seven 100 pt cells (Saturday at x 612, off screen).
    const ax5 = 100 / 28; // React Native's AX-XXXL multiplier (3.571): the 28 pt day disc is 100 pt
    const before = Dimensions.get('window');
    act(() => Dimensions.set({window: {...before, width: 402, height: 874}}));
    try {
      const tree = renderWithTheme(
        <Calendar
          id="cal"
          defaultValue="2026-03-11"
          hasSwipeNavigation
          hasVariableRowCount
          dayMarks={[{date: '2026-03-07', count: 2}]}
        />,
        {textScale: ax5},
      );
      const [short, narrow, numeral] = headMeasures(tree.root);
      // Measured at AX5: the widest short head 102.7 pt, narrow 48 pt, the "28" numeral 67.3 pt.
      measured(short!, 102.7);
      measured(narrow!, 48);
      measured(numeral!, 67.3);
      const root = findByTestID(tree.root, 'cal');
      const inset = Number(flattenedStyle(root).padding ?? 0);
      act(() =>
        root.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 402, height: 900}},
        }),
      );
      const sizer = root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).height === 0 &&
          typeof flattenedStyle(node).width === 'number',
      )[0]!;
      expect(Number(flattenedStyle(sizer).width)).toBeLessThanOrEqual(
        402 - 2 * inset,
      );
      const saturday = flattenedStyle(
        day(tree.root, 'Saturday, March 7, 2026'),
      );
      const column = Number(saturday.minWidth);
      expect(7 * column).toBeLessThanOrEqual(402 - 2 * inset);
      // The squeezed column is its own ceiling too: with only the floor and flexGrow, each cell grew to the theme disc's
      // 100 pt in the full-width month (device frames), Saturday at x 612.
      expect(saturday.maxWidth).toBe(column);
      const mondayHead = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Monday',
      )[0]!;
      expect(flattenedStyle(mondayHead).maxWidth).toBe(column);
      act(() => tree.unmount());
    } finally {
      act(() => Dimensions.set({window: before}));
    }
  });

  it('default text: the month title sits between the arrows in one row', () => {
    const tree = renderWithTheme(
      <Calendar id="cal" defaultValue="2026-11-21" />,
    );
    const title = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'header' &&
        node.props.children === 'November 2026',
    )[0]!;
    let row: ReactTestInstance | null = title.parent;
    while (row && typeof row.type !== 'string') {
      row = row.parent;
    }
    expect(flattenedStyle(row!).flexDirection).toBe('row');
  });

  it('example audit A1: a parent that sizes to its content keeps the short heads (the root never measures narrower than the short-name sizer)', () => {
    const tree = renderWithTheme(
      <Calendar id="cal" defaultValue="2026-03-21" />,
    );
    const [short, narrow, numeral] = headMeasures(tree.root);
    measured(short!, 28.6);
    measured(narrow!, 9);
    measured(numeral!, 18);
    const root = findByTestID(tree.root, 'cal');
    const inset = Number(flattenedStyle(root).padding ?? 0);
    const sizer = root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).height === 0 &&
        typeof flattenedStyle(node).width === 'number',
    )[0]!;
    const width = Number(flattenedStyle(sizer).width);
    expect(width).toBe(
      7 * Math.ceil(28.6 + 2 * Number(neutralTheme.light.space.s0_5)),
    );
    // Content-sized: the root is exactly its content (the sizer plus the inset); the heads stay short.
    act(() =>
      root.props.onLayout({
        nativeEvent: {
          layout: {x: 0, y: 0, width: width + 2 * inset - 0.3, height: 400},
        },
      }),
    );
    expect(headTexts(tree.root)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]);
  });

  it('weekday heads: two months side by side keep the touch floor, raised by a wider head, and ask for seven such columns each', () => {
    const tree = renderWithTheme(
      <Calendar defaultValue="2026-03-21" numberOfMonths={2} />,
    );
    const measures = headMeasures(tree.root);
    expect(measures.length).toBe(3); // the first month's heads only (short and narrow) and its widest day numeral
    const monday = () =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Monday',
      )[0]!;
    expect(Number(flattenedStyle(monday()).minWidth)).toBe(44);
    measured(measures[0]!, 30);
    expect(Number(flattenedStyle(monday()).minWidth)).toBe(44); // a narrower head keeps the touch floor
    measured(measures[0]!, 47.3);
    const floor = Math.ceil(47.3 + 2 * Number(neutralTheme.light.space.s0_5));
    expect(Number(flattenedStyle(monday()).minWidth)).toBe(floor);
    expect(
      Number(
        flattenedStyle(day(tree.root, 'Saturday, March 21, 2026')).minWidth,
      ),
    ).toBe(floor);
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).flexBasis === 7 * floor,
      ).length,
    ).toBe(2);
  });
});

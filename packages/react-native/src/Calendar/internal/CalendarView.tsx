// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Calendar/internal/CalendarView.tsx
 * @input Calendar's props (mode, value/defaultValue/onChange, numberOfMonths, min/max, range spans, focusDate pair,
 *   outside days, week numbers, row count, week start) plus `isAutoFocus` for the B15 pickers
 * @output The month header(s) with previous/next buttons, the weekday row, the day grid of day buttons, the week
 *   numbers; selection, range anchoring and month navigation
 * Library additions (Calendar showcase app): `dayMarks` draws up to three dots under a marked day and adds its count to
 *   the day's spoken name; `hasSwipeNavigation` moves the month on a horizontal swipe over the grid (a gesture owner of
 *   left and right drags; mirrored under RTL).
 * @position The one calendar body: public Calendar renders it; DateInput, DateTimeInput and DateRangeInput render it
 *   inside their BottomSheet with `isAutoFocus` (screen-reader focus lands on the selected day, else today, else the
 *   first enabled day of the month, when the sheet opens). Dates are Gregorian ISO strings (`dates.ts`); every word
 *   and numeral is formatted by `Intl` for `useStrings().locale` (`intl.ts`).
 */
import React from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {IconButton} from '../../IconButton/IconButton';
import {formatCountMessage, useStrings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {resolveBackGesture, useDragOwner} from '../../platform/dragOwner';
import {useAstryx} from '../../theme/useAstryx';
import {
  composeLabel,
  useAccessibilityFocus,
  useAnnounceOnChange,
  useTargetAudit,
} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {useControlledWarning} from '../../internal/controlled';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {
  MIN_TOUCH_TARGET as MIN_TOUCH_TARGET_DP,
  PRESS_SLOP as PRESS_SLOP_DP,
} from '../../platform/constants';
import {textRamp} from '../../theme/typography';
import {useStackAtLargeText} from '../../platform/useSystemSettings';
import type {CalendarCoreProps} from '../Calendar.contract';
import {
  CALENDAR_NAV_ICONS,
  DAYS_PER_WEEK,
  useCalendarStyles,
} from '../Calendar.styles';
import {
  addMonths,
  clampISO,
  compareISO,
  formatInterval,
  isOutOfBounds,
  isSameMonth,
  monthGrid,
  parseISODate,
  parseInterval,
  startOfMonth,
  todayISO,
  violatesSpan,
  weekdayOrder,
  type GridDay,
  type ISORange,
  type WeekStart,
} from './dates';
import {
  formatDayLabel,
  formatDayNumber,
  formatMonthTitle,
  relativeWords,
  weekdayNames,
} from './intl';
import {carryInspect} from '../../platform/inspect/registry';
import {screenReaderElementProps} from '../../internal/screenReaderElement';
import {FloatingReserveContext} from '../../internal/floatingReserve';

/** The month swipe's directions (hasSwipeNavigation). */
const MONTH_SWIPE_OWNS = Object.freeze({left: true, right: true});

export interface CalendarViewProps extends CalendarCoreProps {
  /** B15 pickers: move screen-reader focus to the selected day (else today, else the month's first enabled day) on mount. */
  readonly isAutoFocus?: boolean;
  /** The public Calendar on a screen draws core's own inset; inside a picker's BottomSheet the sheet's padding replaces it. */
  readonly isStandalone?: boolean;
  /**
   * The calendar is the first thing in a clipping parent, such as the date popover's scroll body. The header row keeps
   * room above it for the month arrows' top hit slop.
   */
  readonly hasArrowSlopInset?: boolean;
}

/** The selection a value string holds in a mode: a single date, or a range (a single date reads as a one-day range). */
function readSelection(
  mode: 'single' | 'range',
  text: string | undefined,
): ISORange | null {
  if (!text) {
    return null;
  }
  if (mode === 'range') {
    return parseInterval(text);
  }
  const parts = parseISODate(text);
  if (!parts) {
    return null;
  }
  const iso = text.trim();
  return {start: iso, end: iso};
}

interface DayState {
  readonly isSelected: boolean;
  readonly isStart: boolean;
  readonly isEnd: boolean;
  readonly isInRange: boolean;
  readonly isToday: boolean;
  readonly isDisabled: boolean;
}

/** The range band of one day (core rangeBg): drawn, and where it caps (range ends, week-row edges, breaks). */
interface DayBand {
  readonly roundStart: boolean;
  readonly roundEnd: boolean;
}

interface DayCellProps {
  readonly day: GridDay;
  readonly state: DayState;
  readonly band: DayBand | null;
  readonly isVisible: boolean;
  readonly locale: string;
  readonly mode: 'single' | 'range';
  readonly todayWord: string;
  readonly onPick: (iso: string) => void;
  readonly register: (iso: string, node: HostInstance | null) => void;
  /** One month that may be narrower than seven touch floors: the cell shrinks and pads its target by hit slop. */
  readonly isCompact: boolean;
  /** The column's floor (`columnFloorOf`): the day disc (compact) or the touch floor, or the widest weekday head plus its gap. */
  readonly column: {minWidth: number; flexBasis?: number};
  /** `dayMarks`: the day's item count (dots under the numeral), and whether the calendar has marks at all (room for them). */
  readonly markCount: number;
  readonly hasMarks: boolean;
  /** The day disc's size where the column is narrower than the theme's disc (`fittedColumnOf`); undefined keeps the theme's. */
  readonly disc?: number;
  /** The day numeral's scale where seven columns only fit with smaller numerals (`textFitOf`); 1 keeps the text size. */
  readonly textFit: number;
}

/**
 * A column's floor: `base` (a compact month's day disc, else the touch floor), or the widest weekday head (`head`,
 * measured; 0 before it is) with `gap` either side, whichever is wider. Rounded up to a whole point.
 */
export function columnFloorOf(base: number, head: number, gap: number): number {
  return head > 0 ? Math.max(base, Math.ceil(head + 2 * gap)) : base;
}

/**
 * Whether the weekday heads are the narrow names: seven columns at the floor the short names need (`shortFloor`), plus
 * the week-number column, would not fit the window (`window`) inside the calendar's own inset either side (`inset`). A
 * fixed reference (the window, not the calendar's own width), so a parent that sizes to its content gets the same heads
 * whatever it measures first. 0 (not measured) is never narrow.
 */
export function headsAreNarrow(
  shortFloor: number,
  weekNumbers: number,
  window: number,
  inset: number,
): boolean {
  return (
    window > 0 &&
    DAYS_PER_WEEK * shortFloor + weekNumbers > window - 2 * inset + 0.5
  );
}

/**
 * The column a month gets from the width its calendar was given (`given`, the root's laid-out width; 0 before layout):
 * the floor (`floor`, from the heads and the disc) where seven of them fit inside the inset and the week-number column,
 * else the room there is (0 for `minimum` — the widest day numeral or narrow head plus its gap, not measured yet — keeps
 * the floor). Seven columns always fit: where the room is under `minimum` (the largest accessibility sizes on a phone),
 * the numerals and heads shrink to it (`textFitOf`), as the platform's month view caps its day numbers, instead of
 * pushing Thursday to Saturday off the screen. Rounded down to a whole point.
 */
export function fittedColumnOf(
  floor: number,
  given: number,
  inset: number,
  weekNumbers: number,
  minimum: number,
): number {
  if (given <= 0 || minimum <= 0) {
    return floor;
  }
  const room = Math.floor((given - 2 * inset - weekNumbers) / DAYS_PER_WEEK);
  return room >= floor ? floor : Math.max(1, Math.min(floor, room));
}

/** The scale the day numerals and weekday heads take so the widest (`minimum`, with its gap) fits `column`; 1 when it does. */
export function textFitOf(column: number, minimum: number): number {
  return minimum > 0 && column < minimum ? column / minimum : 1;
}

/** `style`'s font size and line height times `fit` (unchanged at 1). */
function fitted<T extends {fontSize?: number; lineHeight?: number}>(
  style: T,
  fit: number,
): T | null {
  if (fit >= 1) {
    return null;
  }
  return {
    ...(style.fontSize !== undefined ? {fontSize: style.fontSize * fit} : null),
    ...(style.lineHeight !== undefined
      ? {lineHeight: style.lineHeight * fit}
      : null),
  } as T;
}

/** A release faster than this (points per millisecond) steps the month even short of the touch floor's travel. */
const SWIPE_FLING_VELOCITY = 0.5;

/** The most dots a marked day draws (a count above it still draws three; the spoken count is exact). */
export const CALENDAR_MAX_MARKS = 3;

function DayCell({
  day,
  state,
  band,
  isVisible,
  locale,
  mode,
  todayWord,
  onPick,
  register,
  isCompact,
  column,
  markCount,
  hasMarks,
  disc,
  textFit,
}: DayCellProps): React.JSX.Element {
  const s = useCalendarStyles();
  const strings = useStrings();
  const ref = React.useRef<HostInstance>(null);
  // A cell meets the touch floor by its minWidth/minHeight (Calendar.styles). A compact month's narrower cell takes only
  // vertical hit slop: horizontal slop would reach into the neighbouring day (touching cells), so a tap near the edge
  // could pick the next day. Its width is then under the floor (the audit lists it).
  const {hitSlop: slop, onLayout} = useHitSlopLayout();
  const hitSlop = React.useMemo(
    () =>
      slop === undefined
        ? undefined
        : {top: slop.top ?? 0, bottom: slop.bottom ?? 0, left: 0, right: 0},
    [slop],
  );
  useTargetAudit(ref, {component: 'Calendar', part: 'day', hitSlop});
  React.useEffect(() => {
    if (!isVisible) {
      return undefined;
    }
    register(day.iso, ref.current);
    return () => register(day.iso, null);
  }, [day.iso, isVisible, register]);
  const parts = parseISODate(day.iso);
  if (!isVisible || !parts) {
    return <View style={[s.cell, column, hasMarks && s.cellWithMarks]} />;
  }

  // Core dayCellStyles/dayCellTheme: only a day of the shown month carries selection looks; the accent disc marks a
  // single selection or a range end (days inside a range sit on the band), and today's ring is borderEmphasized, or
  // textPrimary inside a range.
  const isEndpoint = day.isInMonth && (state.isStart || state.isEnd);
  const isInShownRange =
    mode === 'range' &&
    day.isInMonth &&
    (state.isInRange || state.isStart || state.isEnd);
  const todayRing =
    state.isToday && day.isInMonth && !(mode === 'single' && isEndpoint)
      ? isInShownRange
        ? s.discTodayInRange
        : s.discToday
      : null;
  const label = composeLabel(strings, [
    formatDayLabel(day.iso, locale),
    state.isToday && todayWord,
    mode === 'range' && state.isStart && strings.rangeStart,
    mode === 'range' && state.isEnd && !state.isStart && strings.rangeEnd,
    markCount > 0 &&
      day.isInMonth &&
      formatCountMessage(
        strings,
        strings.calendarDayMarks,
        markCount,
        strings.calendarDayMarksOne,
      ),
  ]);
  const dots = day.isInMonth
    ? Math.min(CALENDAR_MAX_MARKS, Math.max(0, Math.floor(markCount)))
    : 0;
  return (
    <Pressable
      ref={ref}
      style={[s.cell, column, hasMarks && s.cellWithMarks]}
      {...(isCompact ? {onLayout, hitSlop} : null)}
      onPress={() => {
        if (!state.isDisabled) {
          onPick(day.iso);
        }
      }}
      {...(state.isDisabled ? {disabled: true} : null)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        selected: state.isSelected,
        disabled: state.isDisabled,
      }}>
      {({pressed}) => (
        <>
          {band ? (
            <View
              style={[
                s.band,
                disc !== undefined && {
                  top: (MIN_TOUCH_TARGET_DP - disc) / 2,
                  bottom: (MIN_TOUCH_TARGET_DP - disc) / 2,
                },
                band.roundStart && [
                  s.bandRoundStart,
                  disc !== undefined && {marginStart: -disc / 2},
                ],
                band.roundEnd && [
                  s.bandRoundEnd,
                  disc !== undefined && {marginEnd: -disc / 2},
                ],
              ]}
            />
          ) : null}
          <View
            style={[
              s.disc,
              disc !== undefined && {minWidth: disc, width: disc, height: disc},
              isEndpoint && s.discSelected,
              todayRing,
              pressed && !isEndpoint && !state.isDisabled && s.discPressed,
            ]}>
            <Text
              style={[
                s.dayText,
                !day.isInMonth && s.dayOutside,
                state.isDisabled && s.dayDisabled,
                state.isDisabled && day.isInMonth && s.dayDisabledStrike,
                isEndpoint && s.daySelected,
                fitted(
                  s.dayText as {fontSize?: number; lineHeight?: number},
                  textFit,
                ),
              ]}
              {...textRamp('body')}>
              {formatDayNumber(parts, locale)}
            </Text>
          </View>
          {dots > 0 ? (
            <View style={s.marks} testID={`calendar-marks-${day.iso}`}>
              {Array.from({length: dots}, (_, index) => (
                <View
                  key={index}
                  style={[s.mark, state.isDisabled && s.markDisabled]}
                />
              ))}
            </View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

export function CalendarView(props: CalendarViewProps): React.JSX.Element {
  const {
    mode = 'single',
    value,
    defaultValue,
    onChange,
    numberOfMonths = 1,
    min,
    max,
    maxRangeSpan,
    minRangeSpan,
    focusDate,
    onFocusDateChange,
    hasOutsideDays = true,
    hasWeekNumbers = false,
    hasVariableRowCount = false,
    weekStartsOn = 0,
    isAutoFocus = false,
    isStandalone = false,
    hasArrowSlopInset = false,
    dayMarks,
    hasSwipeNavigation = false,
    backGesture,
    id,
    isHidden,
  } = props;
  const a = useAstryx();
  const s = useCalendarStyles();
  const strings = useStrings();
  const locale = strings.locale;
  const today = todayISO();
  const rules = {min, max};
  useControlledWarning('Calendar', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  useControlledWarning('Calendar', {
    value: focusDate,
    onChange: onFocusDateChange,
    valueName: 'focusDate',
    onChangeName: 'onFocusDateChange',
  });

  const [ownValue, setOwnValue] = React.useState(defaultValue ?? '');
  const current = value !== undefined ? value : ownValue;
  const selection = readSelection(mode, current);
  const [anchor, setAnchor] = React.useState<string | null>(null);

  const initialFocus = () =>
    startOfMonth(selection?.start ?? clampISO(today, min, max));
  const [ownFocus, setOwnFocus] = React.useState(initialFocus);
  const focusMonth = startOfMonth(
    focusDate && parseISODate(focusDate) ? focusDate : ownFocus,
  );
  const setFocus = (iso: string) => {
    const next = startOfMonth(iso);
    if (next === focusMonth) {
      return;
    }
    if (focusDate === undefined) {
      setOwnFocus(next);
    }
    onFocusDateChange?.(next);
    // Reported with the page itself, so the surface fits the new month's reserve in the same update.
    reportReserveFor(next, rowHeight);
  };

  const marks = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const mark of dayMarks ?? []) {
      if (mark.count > 0) {
        map.set(mark.date, (map.get(mark.date) ?? 0) + mark.count);
      }
    }
    return map;
  }, [dayMarks]);
  const hasMarks = dayMarks !== undefined;

  const months = Array.from({length: numberOfMonths}, (_, index) =>
    addMonths(focusMonth, index),
  );
  const lastMonth = months[months.length - 1] ?? focusMonth;
  // One month may be narrower than seven touch floors (a card or sheet narrower than 7 × 44 + padding clipped Saturday):
  // its columns keep only the day disc's own floor and the days pad their targets back to the touch floor by hit slop.
  // Two months keep the 7 × 44 basis that decides whether they sit side by side.
  const isCompact = months.length === 1;
  // A column is never narrower than the widest weekday head plus `space.s0_5` either side, or the heads run together
  // ("SunMonTue") wherever the month is laid out at its floor: a compact month in a parent that sizes to its content (the
  // doc stage) at the disc floor, two months at AX1 at the touch floor. The heads are measured (a hidden copy of the
  // short and the narrow names at their own width, `weekdayMeasure`): their width follows the theme's font, the locale
  // and the text size. Where seven columns sized for the short names would not fit the window (AX1 on a phone: ~54 pt
  // heads, 7 × 58 > 378), the heads are the narrow names ("S M T W T F S", as the platform's own month view at
  // accessibility sizes) and the disc is the floor again, so the month still fits a phone (19877787).
  //
  // The width the calendar is given decides too (A1 audit P1: a calendar in a card, or the doc stage, narrower than the
  // window kept the short heads and clipped Saturday at AX1). The root measures its own width (`given`); where seven
  // short-name columns do not fit it, the heads are the narrow names, and where even the disc floor does not fit, a
  // single month (or months stacked because two do not fit side by side) takes the room there is: the columns and the
  // disc shrink to it, never under the widest day numeral or narrow head plus its gap. A zero-height sizer keeps the
  // root's own content width at the short-name width, so a parent that sizes to its content still measures the month
  // the window allows (the root is never narrower than its content there, so `given` never picks the narrow names
  // from its own first measurement).
  const [heads, setHeads] = React.useState<{
    short: number;
    narrow: number;
    numeral: number;
  }>({short: 0, narrow: 0, numeral: 0});
  const [given, setGiven] = React.useState(0);
  const gap = a.tokens.space.s0_5;
  const columnBase = isCompact
    ? Number(s.columnShrinks.minWidth)
    : MIN_TOUCH_TARGET_DP;
  const weekNumberColumn =
    Number(s.monthSingleWeekNumbers.minWidth) - Number(s.monthSingle.minWidth);
  const weekNumbers = hasWeekNumbers ? weekNumberColumn : 0;
  const ownInset = isStandalone ? Number(s.standalone.padding) : 0;
  const {width: windowWidth} = useWindowDimensions();
  const shortFloor = columnFloorOf(columnBase, heads.short, gap);
  const isNarrowForWindow = headsAreNarrow(
    shortFloor,
    weekNumbers,
    windowWidth,
    Number(s.standalone.padding),
  );
  const isNarrow =
    isNarrowForWindow ||
    headsAreNarrow(shortFloor, weekNumbers, given, ownInset);
  const headFloor = columnFloorOf(
    columnBase,
    isNarrow ? heads.narrow : heads.short,
    gap,
  );
  const minimumColumn =
    heads.numeral > 0 && heads.narrow > 0
      ? Math.max(
          columnFloorOf(0, heads.numeral, gap),
          columnFloorOf(0, heads.narrow, gap),
        )
      : 0;
  const columnFloor = fittedColumnOf(
    headFloor,
    given,
    ownInset,
    weekNumbers,
    minimumColumn,
  );
  const textFit = textFitOf(columnFloor, minimumColumn);
  const weekdayFit = fitted(
    s.weekday as {fontSize?: number; lineHeight?: number},
    textFit,
  );
  // At large text the month title takes the header's whole width, above the arrows: between two arrows it had a third
  // of a phone at AX5 and broke mid-word ("Novem|ber").
  const titleStacks = useStackAtLargeText();
  const isSqueezed = columnFloor < headFloor;
  const discSize = Number(s.disc.height);
  const disc = columnFloor < discSize ? columnFloor : undefined;
  // Never wider than the window's content width (inside the calendar's own inset): at the largest text sizes the
  // floor (seven 100 pt discs at AX5) is wider than a phone, and a sizer wider than the root it sits in made the day
  // rows lay out seven floors wide (100 pt cells, Thursday to Saturday off screen in a full-width month) although the
  // month itself had fitted to the room.
  const sizerRoom =
    windowWidth > 0
      ? Math.max(0, windowWidth - 2 * Number(s.standalone.padding))
      : Infinity;
  const sizerWidth = Math.min(
    DAYS_PER_WEEK *
      (isNarrowForWindow
        ? columnFloorOf(columnBase, heads.narrow, gap)
        : shortFloor) +
      weekNumbers,
    sizerRoom,
  );
  const isCompactLayout = isCompact || isSqueezed;
  // A squeezed column is also its own ceiling: with only the floor (minWidth/flexBasis) and flexGrow, a full-width month
  // at AX5 (the Showcase Calendar's) laid each weekday and day cell out at the theme disc's 100 pt, although the month
  // had fitted to 7 × 54 (Thursday to Saturday off screen); the component page's narrower card did not show it.
  const column = React.useMemo(
    () =>
      isCompactLayout
        ? {
            minWidth: columnFloor,
            flexBasis: columnFloor,
            flexShrink: 1,
            ...(isSqueezed ? {maxWidth: columnFloor} : null),
          }
        : {minWidth: columnFloor},
    [isCompactLayout, isSqueezed, columnFloor],
  );
  // A compact month never shrinks below its columns; months side by side ask for seven columns each (wrapping below each
  // other where two do not fit).
  const monthFloor = isCompactLayout
    ? {minWidth: DAYS_PER_WEEK * columnFloor + weekNumbers}
    : {flexBasis: DAYS_PER_WEEK * columnFloor};
  // A floating surface places a variable-row calendar for six rows. The calendar reports the rows it does not show as the
  // surface's reserve. Months side by side grow only to the taller one, so they count six less the taller month's rows;
  // months stacked add up. Side by side is decided from the width the layout uses: two month floors and the gap.
  const reportReserve = React.useContext(FloatingReserveContext);
  const monthsWidth =
    given > 0
      ? given - 2 * ownInset
      : Math.max(0, windowWidth - 2 * Number(s.standalone.padding));
  const sideBySide =
    numberOfMonths > 1 &&
    !isCompactLayout &&
    monthsWidth >=
      2 * (DAYS_PER_WEEK * columnFloor + weekNumbers) +
        Number(StyleSheet.flatten(s.months)?.gap ?? 0);
  const missingRowsFrom = (first: string) => {
    if (!hasVariableRowCount) {
      return 0;
    }
    const rows = Array.from(
      {length: numberOfMonths},
      (_, index) =>
        monthGrid(addMonths(first, index), weekStartsOn as WeekStart, true)
          .length,
    );
    return sideBySide
      ? 6 - Math.max(...rows)
      : rows.reduce((sum, count) => sum + (6 - count), 0);
  };
  const reportReserveFor = (first: string, height: number) => {
    if (reportReserve !== null && height > 0) {
      reportReserve(missingRowsFrom(first) * height);
    }
  };
  const [rowHeight, setRowHeight] = React.useState(0);
  // Reported from the row's own layout, so it reaches the surface in the update of the surface's first layout.
  const onRowLayout =
    reportReserve !== null && hasVariableRowCount
      ? (event: LayoutChangeEvent) => {
          const height = event.nativeEvent.layout.height;
          setRowHeight(previous =>
            Math.abs(previous - height) < 0.5 ? previous : height,
          );
          reportReserveFor(focusMonth, height);
        }
      : undefined;
  const reserve = missingRowsFrom(focusMonth) * rowHeight;
  // A month changed from outside (a controlled focusDate), or the months' layout changed, is reported after it renders.
  React.useEffect(() => {
    reportReserve?.(reserve);
  }, [reportReserve, reserve]);
  React.useEffect(() => () => reportReserve?.(0), [reportReserve]);
  const baseOnLayout = (
    props as {onLayout?: (event: LayoutChangeEvent) => void}
  ).onLayout;
  const onRootLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setGiven(previous => (Math.abs(previous - width) < 0.5 ? previous : width));
    baseOnLayout?.(event);
  };
  const onHeadsLayout =
    (which: 'short' | 'narrow' | 'numeral') => (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      setHeads(previous =>
        Math.abs(previous[which] - width) < 0.5
          ? previous
          : {...previous, [which]: width},
      );
    };
  const canGoBack =
    min === undefined ||
    compareISO(addMonths(focusMonth, 0), startOfMonth(min)) > 0;
  const canGoForward =
    max === undefined || compareISO(addMonths(lastMonth, 1), max) <= 0;

  // a11y-alternative: the header's previous and next month IconButtons run the same step(±1).
  // hasSwipeNavigation: a mostly horizontal drag past the touch floor (or a fling) over the grid steps one month, toward
  // the reading direction (a drag toward the leading edge goes forward). The grid is a gesture owner of left and right
  // drags (platform/dragOwner): JavaScript navigators and iOS's content-wide back swipe defer to it (the screen-edge one
  // still goes back); vertical drags stay the page's.
  const owner = useDragOwner({
    owns: MONTH_SWIPE_OWNS,
    enabled: hasSwipeNavigation,
    backGesture: resolveBackGesture('Calendar', backGesture),
    isRTL: a.isRTL,
  });
  const MonthsFrame = owner.Frame;
  const step = React.useRef<(delta: 1 | -1) => void>(() => undefined);
  step.current = delta => {
    if (delta > 0 ? canGoForward : canGoBack) {
      setFocus(addMonths(focusMonth, delta));
    }
  };
  const rtl = React.useRef(a.isRTL);
  rtl.current = a.isRTL;
  const swipe = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, g) =>
          Math.abs(g.dx) > PRESS_SLOP_DP && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_event, g) => {
          const travel = rtl.current ? -g.dx : g.dx;
          const flung = Math.abs(g.vx) > SWIPE_FLING_VELOCITY;
          if (Math.abs(g.dx) < MIN_TOUCH_TARGET_DP && !flung) {
            return;
          }
          step.current(travel < 0 ? 1 : -1);
        },
      }),
    [],
  );
  const words = relativeWords(strings);
  const weekdaysShort = weekdayNames(strings, 'short');
  const weekdaysNarrow = weekdayNames(strings, 'narrow');
  const weekdaysHead = isNarrow ? weekdaysNarrow : weekdaysShort;
  const weekdaysLong = weekdayNames(strings, 'long');
  const order = weekdayOrder(weekStartsOn as WeekStart);

  // Month titles are announced when the visible month changes after mount (never at mount).
  useAnnounceOnChange(
    months
      .map(month => formatMonthTitle(month, locale))
      .join(strings.listSeparator),
  );

  const commit = (next: string) => {
    if (value === undefined) {
      setOwnValue(next);
    }
    onChange?.(next);
  };
  const pick = (iso: string) => {
    // A day of an adjacent month shown in the grid also brings its month into view.
    if (!months.some(month => isSameMonth(month, iso))) {
      setFocus(iso);
    }
    if (mode === 'single') {
      commit(iso);
      return;
    }
    if (anchor === null) {
      setAnchor(iso);
      return;
    }
    if (iso === anchor) {
      // Core: picking the start again commits a one-day range when the minimum allows it, else cancels.
      setAnchor(null);
      if ((minRangeSpan ?? 1) <= 1) {
        commit(formatInterval({start: iso, end: iso}));
      }
      return;
    }
    if (violatesSpan(anchor, iso, minRangeSpan, maxRangeSpan)) {
      return;
    }
    setAnchor(null);
    commit(
      formatInterval(
        compareISO(anchor, iso) <= 0
          ? {start: anchor, end: iso}
          : {start: iso, end: anchor},
      ),
    );
  };
  // Day cells keep one stable callback that always runs the latest `pick`.
  const pickRef = React.useRef(pick);
  pickRef.current = pick;
  const onPick = React.useCallback((iso: string) => pickRef.current(iso), []);

  const shown: ISORange | null =
    mode === 'range' && anchor !== null
      ? {start: anchor, end: anchor}
      : selection;
  const dayState = (iso: string): DayState => {
    const isStart = shown !== null && iso === shown.start;
    const isEnd = shown !== null && iso === shown.end;
    const isInRange =
      shown !== null &&
      compareISO(iso, shown.start) > 0 &&
      compareISO(iso, shown.end) < 0;
    const isDisabled =
      isOutOfBounds(iso, rules) ||
      (mode === 'range' &&
        anchor !== null &&
        violatesSpan(anchor, iso, minRangeSpan, maxRangeSpan));
    return {
      isSelected: isStart || isEnd || (mode === 'range' && isInRange),
      isStart,
      isEnd,
      isInRange,
      isToday: iso === today,
      isDisabled,
    };
  };

  // Core rangeBg: the band sits under days of the shown month inside the range (a one-day range draws none), and caps at
  // the range ends, the week-row edges and wherever its neighbour has no band.
  const hasBand = (day: GridDay | undefined): boolean => {
    if (mode !== 'range' || !day || !day.isInMonth) {
      return false;
    }
    const state = dayState(day.iso);
    return (
      state.isInRange ||
      ((state.isStart || state.isEnd) && !(state.isStart && state.isEnd))
    );
  };
  const bandOf = (days: readonly GridDay[], index: number): DayBand | null => {
    const day = days[index];
    if (!hasBand(day)) {
      return null;
    }
    const state = dayState(day!.iso);
    return {
      roundStart: state.isStart || index === 0 || !hasBand(days[index - 1]),
      roundEnd:
        state.isEnd || index === days.length - 1 || !hasBand(days[index + 1]),
    };
  };

  // Screen-reader focus target for the pickers: the selected day, else today, else the first enabled day shown.
  const nodes = React.useRef(new Map<string, HostInstance>());
  const register = React.useCallback(
    (iso: string, node: HostInstance | null) => {
      if (node) {
        nodes.current.set(iso, node);
      } else {
        nodes.current.delete(iso);
      }
    },
    [],
  );
  const focusTarget = () => {
    for (const iso of [shown?.start, today]) {
      if (iso && nodes.current.has(iso)) {
        return nodes.current.get(iso) ?? null;
      }
    }
    for (const month of months) {
      for (const week of monthGrid(
        month,
        weekStartsOn as WeekStart,
        hasVariableRowCount,
      )) {
        for (const day of week.days) {
          if (
            day.isInMonth &&
            !dayState(day.iso).isDisabled &&
            nodes.current.has(day.iso)
          ) {
            return nodes.current.get(day.iso) ?? null;
          }
        }
      }
    }
    return null;
  };
  useAccessibilityFocus(focusTarget, isAutoFocus);

  const hidden = isHidden !== undefined ? {isHidden} : null;
  const base = baseTargetProps(
    carryInspect(props, {...(id !== undefined ? {id} : null), ...hidden}),
  );

  return (
    <View
      {...base}
      style={[s.root, isStandalone && s.standalone, base.style]}
      onLayout={onRootLayout}>
      <View pointerEvents="none" style={{width: sizerWidth, height: 0}} />
      <MonthsFrame
        style={s.months}
        {...owner.frameProps}
        {...(hasSwipeNavigation
          ? {...swipe.panHandlers, ...owner.touchProps}
          : null)}>
        {months.map((month, index) => {
          const title = formatMonthTitle(month, locale);
          const weeks = monthGrid(
            month,
            weekStartsOn as WeekStart,
            hasVariableRowCount,
          );
          const isFirst = index === 0;
          const isLast = index === months.length - 1;
          return (
            <View key={month} style={[s.month, monthFloor]}>
              {titleStacks ? (
                // Large text: the title on its own line over the arrows, so it wraps only between words.
                <Text
                  style={[s.title, s.titleStacked]}
                  accessibilityRole="header"
                  {...textRamp('label')}>
                  {title}
                </Text>
              ) : null}
              <View
                style={[
                  s.header,
                  hasArrowSlopInset && !titleStacks && s.headerSlopInset,
                ]}>
                {isFirst ? (
                  // Outside a Stack an IconButton pins itself to the top of its parent (ButtonFrame's column placement);
                  // in its own wrapper that applies inside the wrapper, and the centred header row centres the wrapper.
                  <View style={s.nav}>
                    <IconButton
                      label={composeLabel(strings, [
                        strings.previous,
                        formatMonthTitle(addMonths(focusMonth, -1), locale),
                      ])}
                      icon={CALENDAR_NAV_ICONS.previous}
                      variant="ghost"
                      size="md"
                      isDisabled={!canGoBack}
                      onClick={() => setFocus(addMonths(focusMonth, -1))}
                    />
                  </View>
                ) : (
                  <View style={s.navSpacer} />
                )}
                {titleStacks ? (
                  <View style={s.headerFill} />
                ) : (
                  <Text
                    style={s.title}
                    accessibilityRole="header"
                    {...textRamp('label')}>
                    {title}
                  </Text>
                )}
                {isLast ? (
                  <View style={s.nav}>
                    <IconButton
                      label={composeLabel(strings, [
                        strings.next,
                        formatMonthTitle(addMonths(focusMonth, 1), locale),
                      ])}
                      icon={CALENDAR_NAV_ICONS.next}
                      variant="ghost"
                      size="md"
                      isDisabled={!canGoForward}
                      onClick={() => setFocus(addMonths(focusMonth, 1))}
                    />
                  </View>
                ) : (
                  <View style={s.navSpacer} />
                )}
              </View>
              <View
                style={s.row}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                {hasWeekNumbers ? (
                  <View style={s.weekNumberCell}>
                    <Text style={s.weekday} {...textRamp('supporting')}>
                      {strings.weekColumn}
                    </Text>
                  </View>
                ) : null}
                {order.map(weekday => (
                  <View
                    key={weekday}
                    style={[s.weekdayCell, column]}
                    accessibilityLabel={weekdaysLong[weekday]}>
                    <Text
                      style={[s.weekday, weekdayFit]}
                      {...textRamp('supporting')}>
                      {weekdaysHead[weekday]}
                    </Text>
                  </View>
                ))}
                {isFirst
                  ? (['short', 'narrow'] as const).map(which => (
                      <View
                        key={which}
                        pointerEvents="none"
                        style={s.weekdayMeasure}
                        onLayout={onHeadsLayout(which)}>
                        {order.map(weekday => (
                          <Text
                            key={weekday}
                            style={s.weekday}
                            {...textRamp('supporting')}>
                            {
                              (which === 'short'
                                ? weekdaysShort
                                : weekdaysNarrow)[weekday]
                            }
                          </Text>
                        ))}
                      </View>
                    ))
                  : null}
                {isFirst ? (
                  <View
                    pointerEvents="none"
                    style={s.weekdayMeasure}
                    onLayout={onHeadsLayout('numeral')}>
                    <Text style={s.dayText} {...textRamp('body')}>
                      {formatDayNumber({year: 2026, month: 2, day: 28}, locale)}
                    </Text>
                  </View>
                ) : null}
              </View>
              {weeks.map((week, row) => (
                <View
                  key={week.days[0]?.iso}
                  style={s.row}
                  {...(isFirst && row === 0 && onRowLayout
                    ? {onLayout: onRowLayout}
                    : null)}>
                  {hasWeekNumbers ? (
                    <View
                      style={s.weekNumberCell}
                      {...screenReaderElementProps()}
                      accessibilityLabel={formatCountMessage(
                        strings,
                        strings.weekNumber,
                        week.weekNumber,
                      )}>
                      <Text style={s.weekNumber} {...textRamp('supporting')}>
                        {formatNumber(locale, week.weekNumber)}
                      </Text>
                    </View>
                  ) : null}
                  {week.days.map((day, dayIndex) => (
                    <DayCell
                      key={day.iso}
                      day={day}
                      state={dayState(day.iso)}
                      band={bandOf(week.days, dayIndex)}
                      isVisible={day.isInMonth || hasOutsideDays}
                      locale={locale}
                      mode={mode}
                      todayWord={words.today}
                      onPick={onPick}
                      register={register}
                      isCompact={isCompactLayout}
                      column={column}
                      markCount={marks.get(day.iso) ?? 0}
                      hasMarks={hasMarks}
                      {...(disc !== undefined ? {disc} : null)}
                      textFit={textFit}
                    />
                  ))}
                </View>
              ))}
            </View>
          );
        })}
      </MonthsFrame>
    </View>
  );
}

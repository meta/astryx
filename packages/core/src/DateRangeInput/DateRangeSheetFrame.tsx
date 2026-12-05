// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DateRangeSheetFrame.tsx
 * @input Uses BottomSheet and its presence hook, Button, Calendar's MonthGrid
 *   and picking rules, the month model, and RangeMonthList
 * @output Exports DateRangeSheetFrame, the bottom sheet DateRangeInput opens
 *   under a coarse pointer, and DateRangeSheetProps
 * @position Internal surface of DateRangeInput, loaded on the field's first
 *   intent through DateRangeSheet.tsx
 *
 * The sheet is titled with the field label. Picks build a draft: a pick
 * marks a start, and the next pick ends the range, in date order. Apply
 * commits the draft and closes the sheet; a close without Apply drops it.
 *
 * SYNC: When modified, update DateRangeInput.doc.mjs and
 * DateRangeInputSheet.test.tsx.
 */

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {useSheetPresence} from '../BottomSheet/useSheetPresence';
import {revealInScrollport} from '../utils/revealInScrollport';
import {Button} from '../Button/Button';
import {MonthGrid} from '../Calendar/Calendar';
import {
  type NavigationUnit,
  cancelsRangeStart,
  pickRangeDay,
  rangePickMessage,
  resolveKeyTarget,
} from '../Calendar/calendarPicking';
import {getInitialFocusDate} from '../Calendar/getInitialFocusDate';
import {getWeekdayHeaders} from '../Calendar/getWeekdayHeaderNames';
import {useCalendarConstraints} from '../Calendar/hooks/useCalendarConstraints';
import {
  DEFAULT_MONTH_REACH,
  createMonthModel,
} from '../DateInput/monthGeometry';
import {useAnnounce} from '../hooks/useAnnounce';
import {useMediaQuery} from '../hooks/useMediaQuery';
import {useToday} from '../hooks/useToday';
import {useLocale} from '../i18n/useLocale';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/DateRangeInput/DateRangeSheetFrame.generated';
import {
  colorVars,
  fontWeightVars,
  spacingVars,
  typeScaleVars,
  borderVars,
} from '../theme/tokens.stylex';
import {
  type CalendarSystem,
  formatCalendarMonthLabel,
} from '../utils/calendarSystem';
import {
  type DateRange,
  type DayOfWeek,
  type DayOfWeekName,
  type ISODateString,
  normalizeDayOfWeek,
} from '../utils/dateTypes';
import {
  type PlainDate,
  plainDateFromISO,
  plainDateToISO,
} from '../utils/plainDate';
import {observeResize} from '../utils/sharedResizeObserver';
import {useCompactDefinition} from '../utils/touchPresentation';
import type {DateRangePreset} from './DateRangeInput';
import {DateRangePresetList, isRangeEqual} from './DateRangePresetList';
import {RangeMonthList, type RangeMonthListHandle} from './RangeMonthList';

registerEnglishFallback(english);

/**
 * The compact sheet's lower stop, from the design. The sheet opens at its
 * tallest stop and drags down to this one.
 */
const COMPACT_LOWER_STOP = '448px';

export interface DateRangeSheetProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** The field label: the sheet's title and accessible name. */
  label: string;
  /** The range the field shows. */
  value: DateRange | null;
  /** Emits the draft range Apply commits. */
  onRangeComplete: (range: DateRange) => void;
  /** True while the field is disabled or busy: picks, presets, and Apply do nothing. */
  isCommitBlocked: boolean;
  /** The field's own disabled state, which the presets show as in the Popover. */
  isDisabled: boolean;
  calendar: CalendarSystem;
  min?: ISODateString;
  max?: ISODateString;
  dateConstraints?: ReadonlyArray<(date: Date) => boolean>;
  maxRangeSpan?: number;
  minRangeSpan?: number;
  weekStartsOn?: DayOfWeek | DayOfWeekName;
  presets?: ReadonlyArray<DateRangePreset>;
  /** Describes each preset, such as the field's disabled reason. */
  presetDescribedBy?: string;
  /** Focused when the sheet closes. */
  finalFocusRef: RefObject<HTMLElement | null>;
}

const styles = stylex.create({
  // Isolates the sticky header's and footer's layer in this content, so the
  // sheet's grab handle, a layer above the content, still paints above them.
  body: {
    display: 'flex',
    flexDirection: 'column',
    // The content inset; the preset scroller bleeds out of it.
    paddingInline: spacingVars['--spacing-4'],
    isolation: 'isolate',
  },
  // The header rises into the band the sheet keeps under its grab bar and
  // keeps its own padding there, so it clears the bar at rest and while
  // stuck.
  header: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    marginBlockStart: `calc(-1 * ${spacingVars['--spacing-6']})`,
    paddingBlockStart: spacingVars['--spacing-6'],
    backgroundColor: colorVars['--color-background-surface'],
  },
  // The chips run to the sheet's inline edges and scroll under its content
  // inset. As padding, the inset puts the first chip on the content column
  // at rest and leaves the same space after the last chip. As scroll
  // padding, it keeps a focused chip clear of the edges.
  presetScroller: {
    display: 'flex',
    marginInline: `calc(-1 * ${spacingVars['--spacing-4']})`,
    paddingInline: spacingVars['--spacing-4'],
    scrollPaddingInline: spacingVars['--spacing-4'],
    overflowX: 'auto',
    overscrollBehaviorX: 'contain',
    scrollbarWidth: 'none',
  },
  title: {
    margin: 0,
    paddingBlockEnd: spacingVars['--spacing-3'],
    color: colorVars['--color-text-primary'],
    fontSize: typeScaleVars['--text-large-size'],
    lineHeight: typeScaleVars['--text-large-leading'],
    fontWeight: fontWeightVars['--font-weight-semibold'],
  },
  weekdayRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(7, minmax(min-content, 1fr))',
    paddingBlockEnd: spacingVars['--spacing-1'],
    borderBlockEndWidth: borderVars['--border-width'],
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: colorVars['--color-border'],
  },
  weekday: {
    textAlign: 'center',
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    color: colorVars['--color-text-secondary'],
  },
  monthTitle: {
    margin: 0,
    paddingBlockStart: spacingVars['--spacing-4'],
    paddingBlockEnd: spacingVars['--spacing-2'],
    color: colorVars['--color-text-primary'],
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
    fontWeight: fontWeightVars['--font-weight-semibold'],
  },
  monthTitleCentered: {
    paddingBlockStart: 0,
    textAlign: 'center',
  },
  // In the vertical scroll the title takes whole rows of the list's pitch,
  // with its text on the last one.
  monthTitleRows: (blockSize: number) => ({
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'flex-end',
    blockSize,
  }),
  footer: {
    position: 'sticky',
    insetBlockEnd: 0,
    zIndex: 1,
    paddingBlock: spacingVars['--spacing-3'],
    backgroundColor: colorVars['--color-background-surface'],
  },
});

/**
 * The bottom sheet DateRangeInput opens under a coarse pointer. Its months
 * stack in one vertical scroll on a compact screen and sit two side by side
 * otherwise.
 */
export function DateRangeSheetFrame({
  isOpen,
  onOpenChange,
  label,
  value,
  onRangeComplete,
  isCommitBlocked,
  isDisabled,
  calendar,
  min,
  max,
  dateConstraints,
  maxRangeSpan,
  minRangeSpan,
  weekStartsOn: weekStartsOnProp = 0,
  presets,
  presetDescribedBy,
  finalFocusRef,
}: DateRangeSheetProps) {
  const t = useComponentTranslator();
  const locale = useLocale();
  const announce = useAnnounce();
  const today = useToday();
  const isCompact = useMediaQuery(useCompactDefinition().query);
  const weekStartsOn = normalizeDayOfWeek(weekStartsOnProp);
  const model = useMemo(() => createMonthModel(calendar), [calendar]);

  // The draft the picks build: the start the first pick marks, and the
  // range a second pick ends. Only Apply commits the range; a close drops
  // both, and the next opening starts from the value. `undefined` means no
  // pick has ended a range yet, so the draft is the value.
  const [start, setStart] = useState<ISODateString | null>(null);
  const [draft, setDraft] = useState<DateRange | null | undefined>(undefined);
  if (!isOpen && (start !== null || draft !== undefined)) {
    setStart(null);
    setDraft(undefined);
  }
  const draftRange = draft === undefined ? value : draft;
  const [hoveredDate, setHoveredDate] = useState<ISODateString | null>(null);
  const [pendingFocus, setPendingFocus] = useState<ISODateString | null>(null);
  const listRef = useRef<RangeMonthListHandle | null>(null);
  // The sheet stays mounted through its exit and leaves once the exit ends,
  // so a closed sheet adds no element to the page.
  const {isMounted, panelRef} = useSheetPresence(isOpen);
  const [headerSize, setHeaderSize] = useState(0);

  const shownRange = start == null ? draftRange : null;
  const isRangeShown = shownRange != null;

  // The month each opening shows first, as the popover Calendar opens: the
  // range's start, else today, clamped into min and max. It is read once per
  // opening, so a pick does not move the months.
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setOpenIndex(null);
    }
  }
  if (isOpen && wasOpen && openIndex == null) {
    const openDate = getInitialFocusDate({
      value: value ?? undefined,
      min,
      max,
      numberOfMonths: isCompact ? 1 : 2,
      today,
      calendar,
    });
    if (openDate != null) {
      setOpenIndex(model.indexOf(openDate));
    }
  }
  const firstIndex =
    openIndex == null
      ? 0
      : Math.min(
          openIndex,
          min != null
            ? model.indexOf(plainDateFromISO(min))
            : openIndex - DEFAULT_MONTH_REACH,
        );
  const lastIndex =
    openIndex == null
      ? -1
      : Math.max(
          openIndex,
          max != null
            ? model.indexOf(plainDateFromISO(max))
            : openIndex + DEFAULT_MONTH_REACH,
        );

  const rangeAnchor = useMemo(
    () => (start == null ? null : plainDateFromISO(start)),
    [start],
  );
  const {isDateDisabled} = useCalendarConstraints({
    min,
    max,
    dateConstraints,
    maxRangeSpan,
    minRangeSpan,
    rangeAnchor,
  });
  const minDate = useMemo(() => (min ? plainDateFromISO(min) : null), [min]);
  const maxDate = useMemo(() => (max ? plainDateFromISO(max) : null), [max]);

  const handleDayClick = useCallback(
    (date: PlainDate) => {
      if (isCommitBlocked) {
        return;
      }
      const pick = pickRangeDay(start, date, minRangeSpan);
      if (pick.kind === 'complete') {
        setStart(null);
        setDraft(pick.range);
      } else {
        setStart(pick.kind === 'start' ? pick.start : null);
      }
      announce(rangePickMessage(pick, date, t, calendar, locale));
    },
    [announce, calendar, isCommitBlocked, locale, minRangeSpan, start, t],
  );

  // Apply commits the draft: a range that differs from the value is emitted,
  // and the sheet closes.
  const handleApply = useCallback(() => {
    if (isCommitBlocked || start !== null || draftRange == null) {
      return;
    }
    if (!isRangeEqual(draftRange, value)) {
      onRangeComplete(draftRange);
    }
    onOpenChange(false);
  }, [
    draftRange,
    isCommitBlocked,
    onOpenChange,
    onRangeComplete,
    start,
    value,
  ]);

  // A key that leaves a month: resolve its target day, bring its month into
  // view, and hand focus to the grid that shows it.
  const navigate = useCallback(
    (
      delta: number,
      focusedDate: ISODateString,
      offset: number,
      unit?: NavigationUnit,
    ) => {
      const target = resolveKeyTarget({
        from: plainDateFromISO(focusedDate),
        delta,
        offset,
        unit,
        calendar,
        min: minDate,
        max: maxDate,
        isDateDisabled,
      });
      if (target == null) {
        return;
      }
      listRef.current?.showMonth(model.indexOf(target));
      setPendingFocus(plainDateToISO(target));
    },
    [calendar, isDateDisabled, maxDate, minDate, model],
  );

  // A preset puts its range in the draft, as two picks do, and Apply commits
  // it. Its disabled state uses the field's bounds without a marked start.
  const {isDateDisabled: isPresetDateDisabled} = useCalendarConstraints({
    min,
    max,
    dateConstraints,
  });
  const handlePresetSelect = useCallback(
    (range: DateRange) => {
      if (isCommitBlocked) {
        return;
      }
      setStart(null);
      setDraft(range);
      announce(
        rangePickMessage(
          {kind: 'complete', range},
          plainDateFromISO(range.start),
          t,
          calendar,
          locale,
        ),
      );
    },
    [announce, calendar, isCommitBlocked, locale, t],
  );

  // A browser scrolls a focused chip into view only when the chip is fully
  // hidden. This reveal also brings a partly hidden chip inside the inset.
  const revealFocusedPreset = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) {
        revealInScrollport(event.currentTarget, event.target);
      }
    },
    [],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      // Escape clears a marked start and keeps the sheet open, as in the
      // popover Calendar.
      if (cancelsRangeStart(event, start)) {
        setStart(null);
      }
    },
    [start],
  );

  const weekdays = useMemo(
    () => getWeekdayHeaders(locale, weekStartsOn),
    [locale, weekStartsOn],
  );

  // The months scroll under the header, so the list needs its size: a
  // larger text size or a wrapped title grows it.
  const headerMeasureRef = useCallback((element: HTMLDivElement | null) => {
    if (element == null) {
      return;
    }
    return observeResize(element, () => {
      setHeaderSize(element.getBoundingClientRect().height);
    });
  }, []);

  const renderMonth = (
    index: number,
    titleBlockSize: number | undefined,
  ): ReactNode => {
    const month = model.monthAt(index);
    return (
      <>
        <div
          aria-hidden="true"
          {...stylex.props(
            styles.monthTitle,
            !isCompact && styles.monthTitleCentered,
            titleBlockSize != null && styles.monthTitleRows(titleBlockSize),
          )}>
          <span>{formatCalendarMonthLabel(calendar, month, locale)}</span>
        </div>
        <MonthGrid
          month={month}
          calendar={calendar}
          value={shownRange ?? undefined}
          mode="range"
          rangeSelectionStart={start}
          hoveredDate={hoveredDate}
          min={min}
          max={max}
          dateConstraints={dateConstraints}
          maxRangeSpan={maxRangeSpan}
          minRangeSpan={minRangeSpan}
          hasOutsideDays={false}
          hasWeekNumbers={false}
          hasVariableRowCount={isCompact}
          weekStartsOn={weekStartsOn}
          onDayClick={handleDayClick}
          onDayHover={date =>
            setHoveredDate(date ? plainDateToISO(date) : null)
          }
          today={today}
          onNavigatePrevious={(focusedDate, offset, unit) =>
            navigate(-1, focusedDate, offset, unit)
          }
          onNavigateNext={(focusedDate, offset, unit) =>
            navigate(1, focusedDate, offset, unit)
          }
          pendingFocus={pendingFocus}
          onPendingFocusHandled={() => setPendingFocus(null)}
          isWeekdayRowHidden={isCompact}
        />
      </>
    );
  };

  if (!isMounted) {
    return null;
  }
  return (
    <BottomSheet
      ref={panelRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      label={label}
      height={isCompact ? 'tall' : 'hug'}
      snapPoints={isCompact ? [COMPACT_LOWER_STOP] : undefined}
      padding={0}
      finalFocusRef={finalFocusRef}>
      <div onKeyDown={handleKeyDown} {...stylex.props(styles.body)}>
        <div ref={headerMeasureRef} {...stylex.props(styles.header)}>
          <h2 {...stylex.props(styles.title)}>{label}</h2>
          {presets != null && presets.length > 0 && (
            <div
              {...stylex.props(styles.presetScroller)}
              onFocus={revealFocusedPreset}>
              <DateRangePresetList
                layout="row"
                presets={presets}
                value={shownRange}
                isDisabled={isDisabled}
                isDateDisabled={isPresetDateDisabled}
                minRangeSpan={minRangeSpan}
                maxRangeSpan={maxRangeSpan}
                describedBy={presetDescribedBy}
                onSelect={handlePresetSelect}
              />
            </div>
          )}
          {isCompact && (
            <div aria-hidden="true" {...stylex.props(styles.weekdayRow)}>
              {weekdays.map(({dayOfWeek, name}) => (
                <div key={dayOfWeek} {...stylex.props(styles.weekday)}>
                  {name}
                </div>
              ))}
            </div>
          )}
        </div>
        {openIndex != null && (
          <RangeMonthList
            handleRef={listRef}
            model={model}
            firstIndex={firstIndex}
            lastIndex={lastIndex}
            openIndex={openIndex}
            weekStartsOn={weekStartsOn}
            isCompact={isCompact}
            stickyStartSize={headerSize}
            renderMonth={renderMonth}
          />
        )}
        <div {...stylex.props(styles.footer)}>
          <Button
            variant="primary"
            size="md"
            width="100%"
            label={t('@astryx.dateRangeInput.apply')}
            isDisabled={!isRangeShown || isCommitBlocked}
            onClick={handleApply}
          />
        </div>
      </div>
    </BottomSheet>
  );
}

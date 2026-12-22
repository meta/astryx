// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useMemo, useRef} from 'react';
import {PanResponder, ScrollView, View} from 'react-native';
import {Text as InkText} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {Text, useAstryx} from '@astryxdesign/react-native';
import {SurroundingText} from '@astryxdesign/react-native';
import {
  useDragOwner,
  MIN_TOUCH_TARGET,
  PRESS_SLOP,
  Pressable,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {calendarOf, isWeekend, layoutDay, occurrencesOn} from '../data';
import type {CalendarEvent, Occurrence} from '../data';
import {
  clockTime,
  hourLabel,
  hourLabelParts,
  isNoonLine,
  longDate,
  timeLabel,
} from '../dates';
import type {ISODate} from '../dates';
import {spokenOccurrence, useClock, useLocale} from '../hooks';
import {STRINGS} from '../strings';
import {
  calendarColors,
  gridMetrics,
  gutterLabelCap,
  HOUR_NUMERAL_MAX_SCALE,
  HOUR_SUFFIX_MAX_SCALE,
  systemRed,
  useCalendarAppStyles,
} from '../styles';
import {WeekHead} from './WeekHead';
import {usePlainScrollContentStyle} from '../../../hostControl';

/** The day/week swipe's directions. */
const DAY_SWIPE_OWNS = Object.freeze({left: true, right: true});

const HOURS = Array.from({length: 24}, (_, hour) => hour);
/** Today's hour labels this close to now (minutes) give way to the now label, as the system calendars do. */
const NOW_LABEL_CLEARANCE = 15;
/** A block shows its time under the title from this many minutes, and its place from twice that. */
const TIME_LINE_MINUTES = 45;

export interface TimeGridProps {
  days: readonly ISODate[];
  events: readonly CalendarEvent[];
  onOpen: (occurrence: Occurrence) => void;
  onCreate: (date: ISODate, minutes: number) => void;
  /** Week view: a day's head was tapped (the app shows that day). */
  onPickDay?: (date: ISODate) => void;
  /** A swipe asks for the next (1) or previous (-1) day or week. */
  onStep: (delta: 1 | -1) => void;
  testID?: string;
}

function Block({
  placed,
  isWide,
  onOpen,
}: {
  placed: ReturnType<typeof layoutDay>[number];
  isWide: boolean;
  onOpen: (occurrence: Occurrence) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const grid = gridMetrics(a);
  const {occurrence, lane, lanes} = placed;
  const colors = calendarColors(
    a,
    calendarOf(occurrence.event.calendarId).tone,
  );
  const minutes = occurrence.to - occurrence.from;
  const top = (occurrence.from / 60) * grid.hour;
  const height = Math.max(
    grid.minBlock,
    (minutes / 60) * grid.hour - a.tokens.size.borderWidth,
  );
  return (
    <Pressable
      testID={`calendar-block-${occurrence.event.id}-${occurrence.day}`}
      accessibilityRole="button"
      accessibilityLabel={spokenOccurrence(occurrence, locale)}
      onPress={() => onOpen(occurrence)}
      style={[
        s.block,
        {
          top,
          height,
          start: `${(lane / lanes) * 100}%`,
          width: `${100 / lanes}%`,
          backgroundColor: colors.fill,
        },
      ]}>
      {({pressed}) => (
        <>
          <View style={[s.blockBar, {backgroundColor: colors.ink}]} />
          <View style={s.blockBody}>
            {/* Week lanes are narrow: one truncated line (a wrapped title broke mid-word, "Evenin g run"); the full title is in the block's spoken name. */}
            <Text
              type="supporting"
              {...(isWide ? null : {size: '2xs' as const})}
              weight="semibold"
              color="primary"
              maxLines={isWide && minutes >= TIME_LINE_MINUTES ? 2 : 1}>
              {occurrence.event.title}
            </Text>
            {isWide && minutes >= TIME_LINE_MINUTES ? (
              <Text type="supporting" color="secondary" maxLines={1}>
                {timeLabel(occurrence.from, locale)}
              </Text>
            ) : null}
            {isWide &&
            minutes >= TIME_LINE_MINUTES * 2 &&
            occurrence.event.location ? (
              <Text type="supporting" color="secondary" maxLines={1}>
                {occurrence.event.location}
              </Text>
            ) : null}
          </View>
          {pressed ? <View style={s.pressedOverlay} /> : null}
        </>
      )}
    </Pressable>
  );
}

function DayColumn({
  day,
  events,
  isWide,
  isToday,
  nowMinutes,
  onOpen,
  onCreate,
}: {
  day: ISODate;
  events: readonly CalendarEvent[];
  isWide: boolean;
  isToday: boolean;
  nowMinutes: number;
  onOpen: (occurrence: Occurrence) => void;
  onCreate: (date: ISODate, minutes: number) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const grid = gridMetrics(a);
  const placed = useMemo(
    () => layoutDay(occurrencesOn(events, day)),
    [events, day],
  );
  return (
    <View
      style={[s.column, isWeekend(day) && !isWide && s.columnWeekend]}
      testID={`calendar-column-${day}`}>
      {HOURS.map(hour => (
        <Pressable
          key={hour}
          testID={`calendar-slot-${day}-${hour}`}
          accessibilityRole="button"
          accessibilityLabel={formatMessage(STRINGS.emptySlot, {
            time: `${longDate(day, locale)}, ${timeLabel(hour * 60, locale)}`,
          })}
          accessibilityHint={STRINGS.emptySlotHint}
          onPress={event =>
            onCreate(
              day,
              hour * 60 +
                ((event.nativeEvent.locationY ?? 0) >= grid.hour / 2 ? 30 : 0),
            )
          }
          style={[s.slot, {top: hour * grid.hour, height: grid.hour}]}>
          <View style={s.hourLine} />
        </Pressable>
      ))}
      {placed.map(item => (
        <Block
          key={`${item.occurrence.event.id}-${item.occurrence.start}`}
          placed={item}
          isWide={isWide}
          onOpen={onOpen}
        />
      ))}
      {isToday ? (
        // No dot where the line meets the column: iOS 26.2 Calendar runs the pill straight into the line.
        <View
          pointerEvents="none"
          style={[s.nowLine, {top: (nowMinutes / 60) * grid.hour}]}
          testID="calendar-now-line"
        />
      ) : null}
    </View>
  );
}

export function TimeGrid({
  days,
  events,
  onOpen,
  onCreate,
  onPickDay,
  onStep,
  testID = 'calendar-time-grid',
}: TimeGridProps): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const grid = gridMetrics(a);
  const nowCap = gutterLabelCap(a);
  const numeralCap = gutterLabelCap(a, HOUR_NUMERAL_MAX_SCALE);
  const suffixCap = gutterLabelCap(a, HOUR_SUFFIX_MAX_SCALE);
  const clock = useClock();
  const isWide = days.length === 1;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // The last hours scroll clear of the navigation bar and of the Showcase's floating tools button (a plain scroll view).
  const scrollContent = usePlainScrollContentStyle();
  const scrolled = useRef(false);

  // A mostly horizontal swipe over the grid steps a day or a week (mirrored under RTL); vertical drags scroll the hours.
  // One declaration (useDragOwner): the frame owns left and right (JS navigators and iOS's content-wide back swipe defer;
  // the screen-edge back swipe still goes back).
  const owner = useDragOwner({owns: DAY_SWIPE_OWNS});
  const SwipeFrame = owner.Frame;
  const step = useRef(onStep);
  step.current = onStep;
  const rtl = useRef(a.isRTL);
  rtl.current = a.isRTL;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_event, g) =>
          Math.abs(g.dx) > PRESS_SLOP && Math.abs(g.dx) > 2 * Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_event, g) => {
          if (Math.abs(g.dx) < MIN_TOUCH_TARGET && Math.abs(g.vx) < 0.5) {
            return;
          }
          const travel = rtl.current ? -g.dx : g.dx;
          step.current(travel < 0 ? 1 : -1);
        },
      }),
    [],
  );

  const allDay = days.map(day =>
    occurrencesOn(events, day).filter(item => item.isAllDay),
  );
  const hasAllDay = allDay.some(list => list.length > 0);
  const showsToday = days.includes(clock.today);

  // Open at the hour before now on today's page, else at 8 in the morning.
  const onLayout = (_event: LayoutChangeEvent) => {
    if (scrolled.current) {
      return;
    }
    scrolled.current = true;
    const minutes = showsToday ? Math.max(0, clock.minutes - 90) : 8 * 60;
    scroller.current?.scrollTo({
      y: (minutes / 60) * grid.hour,
      animated: false,
    });
  };

  const label = isWide
    ? formatMessage(STRINGS.timeGrid, {
        date: longDate(days[0] ?? clock.today, locale),
      })
    : formatMessage(STRINGS.weekGrid, {
        date: longDate(days[0] ?? clock.today, locale),
      });
  return (
    <SwipeFrame
      {...owner.frameProps}
      style={s.fill}
      testID={testID}
      accessibilityLabel={label}
      accessibilityHint={STRINGS.daySwipeHint}
      {...swipe.panHandlers}
      {...owner.touchProps}>
      {!isWide ? (
        <WeekHead days={days} today={clock.today} onPickDay={onPickDay} />
      ) : null}
      {hasAllDay ? (
        <View style={s.allDayRow} testID="calendar-all-day">
          <View style={s.allDayLabel}>
            <Text type="supporting" color="secondary">
              {STRINGS.allDay}
            </Text>
          </View>
          {days.map((day, index) => (
            <View key={day} style={s.allDayColumn}>
              {(allDay[index] ?? []).map(occurrence => {
                const colors = calendarColors(
                  a,
                  calendarOf(occurrence.event.calendarId).tone,
                );
                return (
                  <Pressable
                    key={occurrence.event.id}
                    testID={`calendar-all-day-${occurrence.event.id}-${day}`}
                    accessibilityRole="button"
                    accessibilityLabel={spokenOccurrence(occurrence, locale)}
                    onPress={() => onOpen(occurrence)}
                    style={[
                      s.allDayChip,
                      {
                        backgroundColor: colors.fill,
                        borderStartWidth: a.tokens.space.s1,
                        borderStartColor: colors.ink,
                      },
                    ]}>
                    <Text
                      type="supporting"
                      weight="semibold"
                      maxLines={isWide ? 2 : 1}>
                      {occurrence.event.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : null}
      <ScrollView
        ref={scroller}
        onLayout={onLayout}
        contentContainerStyle={scrollContent}
        testID={`${testID}-scroll`}>
        <View style={s.gridBody}>
          <View
            style={s.gutter}
            testID="calendar-gutter"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden>
            {HOURS.slice(1)
              .filter(
                hour =>
                  !showsToday ||
                  Math.abs(hour * 60 - clock.minutes) > NOW_LABEL_CLEARANCE,
              )
              .map(hour => (
                <View
                  key={hour}
                  style={[
                    s.hourLabel,
                    {top: hour * grid.hour - grid.hourNudge},
                  ]}>
                  {/* Growth capped as iOS Calendar caps it: the numeral up to 2.2x, the day period ("PM") less, each on its own
                    library Text (which keeps the line height to the capped size on Android too). As in iOS 26.2 Calendar, the day period is set
                    smaller (about 0.6x the numeral) and in a lighter grey: the theme's quietest text grey ('disabled'; no
                    tertiary text colour exists), chosen to match Apple's (about 174 against the numeral's 89). The space
                    between them is a gap of its own (gridMetrics.hourGap: Apple's measures about 5 pt ink to ink at the default
                    size and 8 at AX5), not a space glyph that shrinks with the smaller day period. 12 PM on an English 12-hour clock reads "Noon": semibold, between
                    the two sizes, in the numeral's grey. Visual only: the gutter is hidden from assistive technologies. */}
                  {isNoonLine(hour, locale) ? (
                    <View style={s.hourNoon}>
                      <Text
                        type="supporting"
                        size="xsm"
                        weight="semibold"
                        color="secondary"
                        maxFontSizeMultiplier={suffixCap}>
                        {STRINGS.noon}
                      </Text>
                    </View>
                  ) : (
                    <View style={s.hourParts}>
                      {hourLabelParts(hourLabel(hour, locale)).map(
                        (part, index, all) => {
                          // Whitespace between runs becomes the fixed gap; runs that touch (e.g. "午後11時") stay touching.
                          const text = part.text.trim();
                          const isSpaced =
                            index > 0 &&
                            (/^\s/.test(part.text) ||
                              /\s$/.test(all[index - 1]?.text ?? ''));
                          if (text.length === 0) {
                            return null;
                          }
                          return part.isNumeral ? (
                            <InkText
                              key={index}
                              style={isSpaced ? s.hourPartGap : null}>
                              <Text
                                type="supporting"
                                color="secondary"
                                maxFontSizeMultiplier={numeralCap}>
                                {text}
                              </Text>
                            </InkText>
                          ) : (
                            <InkText
                              key={index}
                              style={[
                                s.hourPartWords,
                                isSpaced ? s.hourPartGap : null,
                              ]}>
                              <Text
                                type="supporting"
                                size="2xs"
                                color="disabled"
                                maxFontSizeMultiplier={suffixCap}>
                                {text}
                              </Text>
                            </InkText>
                          );
                        },
                      )}
                    </View>
                  )}
                </View>
              ))}
          </View>
          <View style={s.columns}>
            {days.map(day => (
              <DayColumn
                key={day}
                day={day}
                events={events}
                isWide={isWide}
                isToday={day === clock.today}
                nowMinutes={clock.minutes}
                onOpen={onOpen}
                onCreate={onCreate}
              />
            ))}
          </View>
          {showsToday ? (
            <View
              style={[
                s.nowLabel,
                {top: (clock.minutes / 60) * grid.hour - grid.nowNudge},
              ]}
              testID="calendar-now-label"
              accessible
              accessibilityLabel={formatMessage(STRINGS.now, {
                time: timeLabel(clock.minutes, locale),
              })}>
              {/* The time without its day period, as iOS 26.2 Calendar's pill ("11:05"); the spoken label keeps the full time.
                  Capped with the hours; no line limit, so a long locale label wraps inside the pill instead of being cut. */}
              <View style={s.nowPill} testID="calendar-now-pill">
                <InkText style={s.nowText}>
                  {/* The library Text's 'inherit' colour reads the surrounding-text context, not the host Text's style; so does
                      its cap (SurroundingText's maxFontSizeMultiplier keeps the line height to the capped size on Android). */}
                  <SurroundingText
                    color={systemRed(a).words}
                    maxFontSizeMultiplier={nowCap}>
                    <Text
                      type="supporting"
                      size="xsm"
                      weight="semibold"
                      color="inherit">
                      {clockTime(clock.minutes, locale)}
                    </Text>
                  </SurroundingText>
                </InkText>
              </View>
              <View style={s.nowJoin} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SwipeFrame>
  );
}

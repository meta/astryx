// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Month view: the library Calendar as the month grid — a dot under each day that has events (`dayMarks`), today
 * ringed, the selected day filled, a horizontal swipe to the next or previous month (`hasSwipeNavigation`) — and the
 * selected day's events listed under it.
 */
import React, {useMemo} from 'react';
import {ScrollView, View} from 'react-native';
import {Calendar, Text} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {countsFrom, occurrencesOn} from '../data';
import {addDays, longDate, sameMonth} from '../dates';
import {useClock, useLocale, useWeekStart} from '../hooks';
import {useCalendarStore} from '../store';
import {STRINGS} from '../strings';
import {useCalendarAppStyles} from '../styles';
import {usePlainScrollContentStyle} from '../../../hostControl';
import {EventRow} from './EventRow';

type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function MonthView(): React.JSX.Element {
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const weekStart = useWeekStart() as WeekStart;
  const {today} = useClock();
  const {state, dispatch} = useCalendarStore();
  // The grid shows up to six weeks around the month: count a week either side of it.
  const marks = useMemo(
    () => countsFrom(state.events, addDays(state.month, -7), 49),
    [state.events, state.month],
  );
  const occurrences = useMemo(
    () => occurrencesOn(state.events, state.selected),
    [state.events, state.selected],
  );
  // The day's last event row scrolls clear of the navigation bar and of the Showcase's floating tools button (a plain scroll view).
  const contentStyle = usePlainScrollContentStyle(s.monthScroll);
  return (
    <ScrollView contentContainerStyle={contentStyle} testID="calendar-month">
      <Calendar
        id="calendar-month-grid"
        value={state.selected}
        onChange={date => dispatch({type: 'select', date})}
        focusDate={state.month}
        // A new month selects today when it holds today, else its first day (as the system calendars do).
        onFocusDateChange={month =>
          dispatch({
            type: 'select',
            date: sameMonth(month, today) ? today : month,
          })
        }
        dayMarks={marks}
        hasSwipeNavigation
        hasVariableRowCount
        weekStartsOn={weekStart}
      />
      <View style={s.dayHeading} accessibilityRole="header">
        <Text type="label" weight="semibold">
          {longDate(state.selected, locale)}
        </Text>
      </View>
      <View
        accessibilityLabel={formatMessage(STRINGS.dayEvents, {
          date: longDate(state.selected, locale),
        })}
        testID="calendar-day-list">
        {occurrences.length > 0 ? (
          occurrences.map(occurrence => (
            <EventRow
              key={`${occurrence.event.id}-${occurrence.start}`}
              occurrence={occurrence}
              testID={`calendar-row-${occurrence.event.id}`}
            />
          ))
        ) : (
          <View style={s.empty}>
            <Text type="body" color="secondary">
              {STRINGS.noEvents}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

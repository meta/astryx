// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The calendar's home under the native bar — the title (the year over the month grid; the month elsewhere), Today and New
 * Event, and the system search button (iOS 26: it expands into the search field at the top, the calendar dimmed under it
 * until a query, as Calendar's own search) — then the Day / Week / Month / List switch and the view. Day view adds the
 * selected week's strip of days. A query swaps the view for the matching events (the in-place results).
 */
import React, {useMemo, useState} from 'react';
import {Platform, StyleSheet, View, useWindowDimensions} from 'react-native';
import {Pressable} from '@astryxdesign/react-native';
import {
  SegmentedControl,
  SegmentedControlItem,
  Text,
  textStyle,
  useAstryx,
} from '@astryxdesign/react-native';
import {SurroundingText} from '@astryxdesign/react-native';
import {AgendaList} from '../components/AgendaList';
import {MonthView} from '../components/MonthView';
import {SearchResults} from '../components/SearchResults';
import {TimeGrid} from '../_standins/TimeGrid';
import {VIEW_LABELS, VIEWS} from '../data';
import type {ViewMode} from '../data';
import {
  addDays,
  dayNumber,
  longDate,
  monthTitle,
  weekdayNarrow,
  weekOf,
  yearLabel,
} from '../dates';
import {useClock, useLocale, useWeekStart} from '../hooks';
import {useCalendarNav} from '../routes';
import {useCalendarStore} from '../store';
import {STRINGS} from '../strings';
import {useCalendarAppStyles} from '../styles';
import {discSide, numeralCap, stripColumnWidth} from '../discs';
import {
  ScreenView,
  StackHeaderButton,
  StackHeaderSearch,
  searchBarOptions,
  stackHeaderOptions,
  useScreenInsets,
} from '../../../../nav';
import type {StackOptions} from '../../../../nav';

export {discSide, numeralCap, stripColumnWidth} from '../discs';

function DayStrip(): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const weekStart = useWeekStart();
  const {today} = useClock();
  const {state, dispatch} = useCalendarStore();
  // A week is always one row of seven equal columns (as Calendar's own strip), so a column's width is fixed by the screen,
  // not by the text size. The day's disc grows with the text size until it fills its column, and never past it: the
  // selected circle stays inside its own day, a small gap short of its neighbours. The numeral grows with it and stops
  // where it would leave the disc (as Calendar caps its strip numerals), so each day reads whole on its own at the
  // accessibility sizes.
  // The strip spans the window, so the first frame already sizes the discs from the window's width; the strip's own
  // layout then refines it.
  const windowSize = useWindowDimensions();
  const [measured, setColumnWidth] = useState<number | undefined>(undefined);
  const columnWidth =
    measured ?? stripColumnWidth(windowSize.width, a.tokens.space.s2);
  const disc = discSide(
    a.scaled(a.tokens.size.elementMd),
    columnWidth,
    a.tokens.space.s1,
  );
  const label = textStyle(a, 'label');
  return (
    <View
      style={s.strip}
      accessibilityRole="tablist"
      accessibilityLabel={STRINGS.weekDays}
      testID="calendar-day-strip"
      onLayout={event =>
        setColumnWidth(
          stripColumnWidth(event.nativeEvent.layout.width, a.tokens.space.s2),
        )
      }>
      {weekOf(state.selected, weekStart).map(day => {
        const isSelected = day === state.selected;
        const isToday = day === today;
        return (
          <Pressable
            key={day}
            testID={`calendar-strip-${day}`}
            accessibilityRole="tab"
            accessibilityLabel={
              isToday
                ? `${STRINGS.today}, ${longDate(day, locale)}`
                : longDate(day, locale)
            }
            accessibilityState={{selected: isSelected}}
            onPress={() => dispatch({type: 'select', date: day})}
            style={s.stripDay}>
            <Text type="supporting" color="secondary">
              {weekdayNarrow(day, locale)}
            </Text>
            <View
              testID={`calendar-strip-disc-${day}`}
              style={[
                s.stripDisc,
                {minWidth: disc, height: disc},
                isToday && !isSelected && s.stripDiscToday,
                isSelected && s.stripDiscSelected,
              ]}>
              {/* The numeral's growth stops where it would leave the disc (maxFontSizeMultiplier on the library Text, which
                  keeps the line height to the capped size on Android too), so it stays whole and inside its day without being
                  cut or shrunk away. */}
              <SurroundingText
                color={isSelected ? a.tokens.color.onAccent : undefined}>
                <Text
                  type="label"
                  weight={isToday || isSelected ? 'semibold' : 'normal'}
                  color={
                    isSelected ? 'inherit' : isToday ? 'accent' : 'primary'
                  }
                  hasTabularNumbers
                  maxFontSizeMultiplier={numeralCap(
                    dayNumber(day, locale),
                    disc - a.tokens.space.s1 * 2,
                    disc,
                    label.fontSize,
                    label.lineHeight,
                  )}>
                  {dayNumber(day, locale)}
                </Text>
              </SurroundingText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function CalendarScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const insets = useScreenInsets();
  const locale = useLocale();
  const weekStart = useWeekStart();
  const {today} = useClock();
  const nav = useCalendarNav();
  const {state, dispatch} = useCalendarStore();
  const {view, selected} = state;
  const title =
    view === 'month'
      ? yearLabel(state.month, locale)
      : monthTitle(selected, locale);
  const select = (date: string) => dispatch({type: 'select', date});
  const [query, setQuery] = useState('');
  // The field has focus (search is active even while it is empty).
  const [focused, setFocused] = useState(false);
  const isToday =
    selected === today &&
    (view !== 'month' || state.month.slice(0, 7) === today.slice(0, 7));
  const options = useMemo((): StackOptions => {
    const goToday = () => dispatch({type: 'select', date: today});
    const add = () => nav.newEvent(selected);
    const field = (
      <StackHeaderSearch
        key="search"
        {...searchBarOptions(a, {
          placeholder: STRINGS.searchPlaceholder,
          onQueryChange: setQuery,
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          onCancelButtonPress: () => setFocused(false),
        })}
      />
    );
    return {
      title,
      // The search, on Home itself: iOS in the bar (iOS 26's own bar search, `integrated`), Android under the title. The
      // calendar is dimmed under the empty field (the default `obscureBackground`, which dims only until a query:
      // StackScreen revision 16), the results over it once a query is typed, as Calendar's own search.
      ...stackHeaderOptions({
        endContent: [
          <StackHeaderButton
            key="today"
            id="calendar-today"
            label={STRINGS.today}
            accessibilityHint={STRINGS.goToToday}
            disabled={isToday}
            onClick={goToday}
          />,
          <StackHeaderButton
            key="add"
            id="calendar-add"
            icon={{glyph: 'plus'}}
            accessibilityLabel={STRINGS.newEvent}
            onClick={add}
          />,
          ...(Platform.OS === 'ios' ? [field] : []),
        ],
        ...(Platform.OS === 'ios' ? null : {search: field}),
      }),
    };
  }, [a, title, isToday, today, selected, nav, dispatch]);
  const searching = query.trim() !== '';
  // Search active (focused, or holding a query): the view switch steps aside so the week strip sits right under the field,
  // as in Calendar; cancel, or a blur with nothing typed, brings it back.
  const searchActive = focused || searching;
  return (
    <ScreenView options={options} testID="calendar-screen">
      {/* While searching the calendar stays mounted under the results (its grids keep their scroll and selection), out of
        the accessibility tree. */}
      <View
        style={s.screen}
        accessibilityElementsHidden={searching}
        importantForAccessibility={searching ? 'no-hide-descendants' : 'auto'}>
        {searchActive ? (
          <View style={{paddingTop: insets.top}} />
        ) : (
          <View
            style={[s.topBar, {paddingTop: insets.top + a.tokens.space.s2}]}>
            <SegmentedControl
              id="calendar-views"
              label={STRINGS.views}
              value={view}
              onChange={value =>
                dispatch({type: 'view', view: value as ViewMode})
              }
              layout="fill"
              size="sm">
              {VIEWS.map(mode => (
                <SegmentedControlItem
                  key={mode}
                  value={mode}
                  label={VIEW_LABELS[mode]}
                />
              ))}
            </SegmentedControl>
          </View>
        )}
        {view === 'day' ? <DayStrip /> : null}
        {view === 'day' ? (
          <TimeGrid
            key="day"
            days={[selected]}
            events={state.events}
            onOpen={occurrence =>
              nav.openEvent(occurrence.event.id, occurrence.start)
            }
            onCreate={(date, minutes) => nav.newEvent(date, minutes)}
            onStep={delta => select(addDays(selected, delta))}
            testID="calendar-day"
          />
        ) : view === 'week' ? (
          <TimeGrid
            key="week"
            days={weekOf(selected, weekStart)}
            events={state.events}
            onOpen={occurrence =>
              nav.openEvent(occurrence.event.id, occurrence.start)
            }
            onCreate={(date, minutes) => nav.newEvent(date, minutes)}
            onPickDay={date => {
              select(date);
              dispatch({type: 'view', view: 'day'});
            }}
            onStep={delta => select(addDays(selected, delta * 7))}
            testID="calendar-week"
          />
        ) : view === 'month' ? (
          <MonthView />
        ) : (
          <AgendaList />
        )}
      </View>
      {searching ? (
        <View style={[StyleSheet.absoluteFill, s.screen]}>
          <SearchResults query={query} />
        </View>
      ) : null}
    </ScreenView>
  );
}

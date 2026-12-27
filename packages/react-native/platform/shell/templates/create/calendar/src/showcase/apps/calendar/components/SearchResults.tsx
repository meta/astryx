// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The calendar's search results, shown over the calendar screen while the header search field holds a query (the
 * calendar stays mounted under them, so it keeps its place): matches in titles, places, notes and invitees, by date, each at its next occurrence from today; no match
 * shows a short "No matches".
 */
import React, {useMemo} from 'react';
import {FlatList, View} from 'react-native';
import {Text} from '@astryxdesign/react-native';
import {formatCountMessage, useStrings} from '@astryxdesign/react-native/i18n';
import {EventRow} from './EventRow';
import {nextStart, occurrenceOn, searchEvents} from '../data';
import {useClock} from '../hooks';
import {useCalendarStore} from '../store';
import {STRINGS} from '../strings';
import {useCalendarAppStyles} from '../styles';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';

export function SearchResults({query}: {query: string}): React.JSX.Element {
  const s = useCalendarAppStyles();
  const strings = useStrings();
  // The screen's scroll source (the native bar's scroll edge follows the results) and its content padding (below the bar).
  const scroll = useScreenScrollProps();
  const contentStyle = useScreenContentStyle();
  const {today} = useClock();
  const {state} = useCalendarStore();
  const results = useMemo(
    () =>
      searchEvents(state.events, query)
        .flatMap(event => {
          const occurrence = occurrenceOn(event, nextStart(event, today));
          return occurrence ? [occurrence] : [];
        })
        // By the occurrence shown (a repeating event at its next date), not by the series' first date.
        .sort((x, y) => x.day.localeCompare(y.day) || x.from - y.from),
    [state.events, query, today],
  );
  return (
    <FlatList
      {...scroll}
      contentContainerStyle={contentStyle}
      testID="calendar-search-results"
      data={results}
      keyExtractor={item => item.event.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={
        <View
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={formatCountMessage(
            strings,
            STRINGS.results,
            results.length,
            STRINGS.resultsOne,
          )}
          testID="calendar-search-count"
        />
      }
      renderItem={({item}) => (
        <EventRow
          occurrence={item}
          withDate
          testID={`calendar-result-${item.event.id}`}
        />
      )}
      ListEmptyComponent={
        <View style={s.empty}>
          <Text type="body" color="secondary">
            {STRINGS.noResults}
          </Text>
        </View>
      }
    />
  );
}

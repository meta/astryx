// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The List view (agenda): the next eight weeks from the selected day, one section per day that has events, its date
 * as a sticky header (today's in the accent colour).
 */
import React, {useMemo} from 'react';
import {SectionList, View} from 'react-native';
import {Text} from '@astryxdesign/react-native';
import {occurrencesOn} from '../data';
import type {Occurrence} from '../data';
import {addDays, longDate, shortDate} from '../dates';
import type {ISODate} from '../dates';
import {useClock, useLocale} from '../hooks';
import {useCalendarStore} from '../store';
import {STRINGS} from '../strings';
import {useCalendarAppStyles} from '../styles';
import {usePlainScrollContentStyle} from '../../../hostControl';
import {EventRow} from './EventRow';

/** How many days the agenda lists from the selected day. */
export const AGENDA_DAYS = 56;

export type AgendaSection = {day: ISODate; data: Occurrence[]};

export function agendaSections(
  events: Parameters<typeof occurrencesOn>[0],
  from: ISODate,
  days = AGENDA_DAYS,
): Array<{day: ISODate; data: Occurrence[]}> {
  const sections: Array<{day: ISODate; data: Occurrence[]}> = [];
  for (let index = 0; index < days; index += 1) {
    const day = addDays(from, index);
    const data = occurrencesOn(events, day);
    if (data.length > 0) {
      sections.push({day, data});
    }
  }
  return sections;
}

export function AgendaList(): React.JSX.Element {
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const {today} = useClock();
  const {state} = useCalendarStore();
  const sections = useMemo(
    () => agendaSections(state.events, state.selected),
    [state.events, state.selected],
  );
  // The last row scrolls clear of the navigation bar and of the Showcase's floating tools button (a plain list).
  const contentStyle = usePlainScrollContentStyle();
  return (
    <SectionList
      testID="calendar-agenda"
      contentContainerStyle={contentStyle}
      sections={sections}
      keyExtractor={item => `${item.event.id}-${item.start}-${item.day}`}
      stickySectionHeadersEnabled
      renderSectionHeader={({section}: {section: AgendaSection}) => (
        <View
          style={s.sectionHeader}
          accessibilityRole="header"
          accessibilityLabel={
            section.day === today
              ? `${STRINGS.today}, ${longDate(section.day, locale)}`
              : longDate(section.day, locale)
          }>
          {section.day === today ? (
            <Text type="label" weight="semibold" color="accent">
              {STRINGS.today}
            </Text>
          ) : null}
          <Text
            type="label"
            weight="semibold"
            color={section.day === today ? 'accent' : 'primary'}>
            {shortDate(section.day, locale)}
          </Text>
        </View>
      )}
      renderItem={({item}) => (
        <EventRow
          occurrence={item}
          testID={`calendar-agenda-${item.event.id}-${item.day}`}
        />
      )}
      ListEmptyComponent={
        <View style={s.empty}>
          <Text type="body" color="secondary">
            {STRINGS.noEvents}
          </Text>
        </View>
      }
    />
  );
}

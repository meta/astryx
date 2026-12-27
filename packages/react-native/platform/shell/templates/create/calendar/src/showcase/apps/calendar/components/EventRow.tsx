// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * One occurrence as a list row (the month view's day list, the agenda, search): the calendar's colour bar, the title,
 * and the time (with the place) under it; a repeating event shows the repeat glyph (and says it). A library Item; the
 * whole row opens the event.
 */
import React from 'react';
import {View} from 'react-native';
import {Icon, Item, useAstryx} from '@astryxdesign/react-native';
import {calendarOf} from '../data';
import {shortDate} from '../dates';
import type {Occurrence} from '../data';
import {shownTime, spokenRepeat, useLocale} from '../hooks';
import {useCalendarNav} from '../routes';
import {calendarColors, useCalendarAppStyles} from '../styles';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

/** `withDate`: the occurrence's date leads the time (search results, which span days). */
export function EventRow({
  occurrence,
  testID,
  withDate = false,
}: {
  occurrence: Occurrence;
  testID?: string;
  withDate?: boolean;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const nav = useCalendarNav();
  const {event} = occurrence;
  const colors = calendarColors(a, calendarOf(event.calendarId).tone);
  const time = withDate
    ? `${shortDate(occurrence.day, locale)} · ${shownTime(occurrence, locale)}`
    : shownTime(occurrence, locale);
  return (
    <Item
      {...FULL_WIDTH_ROW}
      id={testID ?? `calendar-row-${event.id}-${occurrence.day}`}
      label={event.title}
      description={event.location ? `${time} · ${event.location}` : time}
      stateLabel={
        event.repeat !== 'never' ? spokenRepeat(event.repeat) : undefined
      }
      startContent={<View style={[s.bar, {backgroundColor: colors.ink}]} />}
      endContent={
        event.repeat !== 'never' ? (
          <Icon icon="repeat" size="sm" color="secondary" />
        ) : undefined
      }
      onClick={() => nav.openEvent(event.id, occurrence.start)}
    />
  );
}

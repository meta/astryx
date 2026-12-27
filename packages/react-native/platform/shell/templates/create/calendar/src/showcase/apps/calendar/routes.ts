// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Calendar app's routes. Root native stack (inside the Showcase's full-screen route):
 * - `Home`: the calendar under the native bar (its title, Today, New Event and the system search button, which opens the
 *   search field over the calendar) and the Day / Week / Month / List switch;
 * - `Event`: an event's detail, pushed (an occurrence: the event and the day its occurrence starts);
 * - `Edit`: the event editor, a full-height `formSheet` (new: a day and an optional start time; edit: an event id).
 */
import {useMemo} from 'react';
import type {ISODate} from './dates';
import {useNavigation} from '../../../nav';

export type CalendarRootParams = {
  Home: undefined;
  Event: {id: string; start: ISODate};
  Edit:
    | {id?: string; date?: ISODate; minutes?: number; isAllDay?: boolean}
    | undefined;
};

export interface CalendarNav {
  openEvent: (id: string, start: ISODate) => void;
  newEvent: (date: ISODate, minutes?: number, isAllDay?: boolean) => void;
  editEvent: (id: string) => void;
  back: () => void;
}

/** The app's navigation actions from any screen inside it. */
export function useCalendarNav(): CalendarNav {
  const navigation = useNavigation() as unknown as {
    navigate: (name: keyof CalendarRootParams, params?: object) => void;
    goBack: () => void;
  };
  return useMemo(
    () => ({
      openEvent: (id, start) => navigation.navigate('Event', {id, start}),
      newEvent: (date, minutes, isAllDay) =>
        navigation.navigate('Edit', {
          date,
          ...(minutes !== undefined ? {minutes} : null),
          ...(isAllDay ? {isAllDay} : null),
        }),
      editEvent: id => navigation.navigate('Edit', {id}),
      back: () => navigation.goBack(),
    }),
    [navigation],
  );
}

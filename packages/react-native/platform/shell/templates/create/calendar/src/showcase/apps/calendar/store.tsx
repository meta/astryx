// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Calendar app's session state: the events (seeded around today) and the view — which of Day, Week, Month and
 * List is showing, the selected day and the month the grid shows. In memory only, like every showcase app: nothing is
 * written to the device's calendars.
 */
import React from 'react';
import {seedEvents} from './data';
import type {CalendarEvent, EventDraft, ViewMode} from './data';
import {startOfMonth, todayISO} from './dates';
import type {ISODate} from './dates';

export interface CalendarState {
  readonly events: readonly CalendarEvent[];
  readonly nextId: number;
  readonly view: ViewMode;
  readonly selected: ISODate;
  /** The first of the month the month grid shows (it can move away from `selected` by a swipe or the arrows). */
  readonly month: ISODate;
}

export type CalendarAction =
  | {type: 'add'; draft: EventDraft}
  | {type: 'update'; id: string; draft: EventDraft}
  | {type: 'delete'; id: string}
  /** "Delete This Event Only": one occurrence of a repeating event, by its start date. */
  | {type: 'deleteOccurrence'; id: string; start: ISODate}
  | {type: 'view'; view: ViewMode}
  | {type: 'select'; date: ISODate}
  | {type: 'month'; month: ISODate};

export function initialCalendarState(
  today: ISODate = todayISO(),
): CalendarState {
  return {
    events: seedEvents(today),
    nextId: 1,
    view: 'month',
    selected: today,
    month: startOfMonth(today),
  };
}

export function calendarReducer(
  state: CalendarState,
  action: CalendarAction,
): CalendarState {
  switch (action.type) {
    case 'add':
      return {
        ...state,
        events: [
          ...state.events,
          {...action.draft, id: `event-${state.nextId}`, exceptions: []},
        ],
        nextId: state.nextId + 1,
      };
    case 'update':
      return {
        ...state,
        events: state.events.map(event =>
          event.id === action.id ? {...event, ...action.draft} : event,
        ),
      };
    case 'delete':
      return {
        ...state,
        events: state.events.filter(event => event.id !== action.id),
      };
    case 'deleteOccurrence':
      return {
        ...state,
        events: state.events.map(event =>
          event.id === action.id
            ? {...event, exceptions: [...event.exceptions, action.start]}
            : event,
        ),
      };
    case 'view':
      return {
        ...state,
        view: action.view,
        month:
          action.view === 'month' ? startOfMonth(state.selected) : state.month,
      };
    case 'select':
      return {
        ...state,
        selected: action.date,
        month: startOfMonth(action.date),
      };
    case 'month':
      return {...state, month: startOfMonth(action.month)};
  }
}

interface CalendarStore {
  readonly state: CalendarState;
  readonly dispatch: React.Dispatch<CalendarAction>;
}

const CalendarStoreContext = React.createContext<CalendarStore | null>(null);

export function CalendarStoreProvider({
  children,
  initialState,
}: {
  children: React.ReactNode;
  initialState?: CalendarState;
}): React.JSX.Element {
  const [state, dispatch] = React.useReducer(
    calendarReducer,
    initialState ?? null,
    init => init ?? initialCalendarState(),
  );
  const value = React.useMemo(() => ({state, dispatch}), [state]);
  return (
    <CalendarStoreContext.Provider value={value}>
      {children}
    </CalendarStoreContext.Provider>
  );
}

export function useCalendarStore(): CalendarStore {
  const store = React.useContext(CalendarStoreContext);
  if (!store) {
    throw new Error('useCalendarStore outside CalendarStoreProvider');
  }
  return store;
}

/** An event by id, or undefined once it is deleted. */
export function useEvent(id: string): CalendarEvent | undefined {
  return useCalendarStore().state.events.find(event => event.id === id);
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Calendar app's fixed data and pure helpers: calendars, people, seeded events (placed relative to today so the
// demo always has a full week around it; no network, no randomness), repeat rules, day occurrences, the overlap
// layout of a day column and search.
import type {IconName} from '@astryxdesign/react-native';
import type {ShowcaseTone} from '../../registry';
import {addDays, daysBetween, parts, weekday} from './dates';
import type {ISODate} from './dates';
import {STRINGS} from './strings';

export type CalendarId =
  'personal' | 'work' | 'family' | 'fitness' | 'holidays';
export type Repeat = 'never' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export type AlertChoice = 'none' | 'atTime' | '5' | '15' | '30' | '60' | 'day';
export type ViewMode = 'day' | 'week' | 'month' | 'list';
export type Response =
  'organizer' | 'accepted' | 'maybe' | 'declined' | 'pending';

export interface CalendarSource {
  readonly id: CalendarId;
  readonly name: string;
  readonly tone: ShowcaseTone;
}

export const CALENDARS: readonly CalendarSource[] = [
  {id: 'personal', name: STRINGS.calPersonal, tone: 'blue'},
  {id: 'work', name: STRINGS.calWork, tone: 'orange'},
  {id: 'family', name: STRINGS.calFamily, tone: 'green'},
  {id: 'fitness', name: STRINGS.calFitness, tone: 'purple'},
  {id: 'holidays', name: STRINGS.calHolidays, tone: 'red'},
];
export const calendarOf = (id: CalendarId): CalendarSource =>
  CALENDARS.find(item => item.id === id) ?? CALENDARS[0]!;

export const VIEWS: readonly ViewMode[] = ['day', 'week', 'month', 'list'];
export const VIEW_LABELS: Record<ViewMode, string> = {
  day: STRINGS.viewDay,
  week: STRINGS.viewWeek,
  month: STRINGS.viewMonth,
  list: STRINGS.viewList,
};

export const REPEATS: readonly Repeat[] = [
  'never',
  'daily',
  'weekly',
  'monthly',
  'yearly',
];
export const REPEAT_LABELS: Record<Repeat, string> = {
  never: STRINGS.repeatNever,
  daily: STRINGS.repeatDaily,
  weekly: STRINGS.repeatWeekly,
  monthly: STRINGS.repeatMonthly,
  yearly: STRINGS.repeatYearly,
};

export const ALERTS: readonly AlertChoice[] = [
  'none',
  'atTime',
  '5',
  '15',
  '30',
  '60',
  'day',
];
export const ALERT_LABELS: Record<AlertChoice, string> = {
  none: STRINGS.alertNone,
  atTime: STRINGS.alertAtTime,
  '5': STRINGS.alert5,
  '15': STRINGS.alert15,
  '30': STRINGS.alert30,
  '60': STRINGS.alert60,
  day: STRINGS.alertDay,
};

export const RESPONSE_LABELS: Record<Response, string> = {
  organizer: STRINGS.organizer,
  accepted: STRINGS.accepted,
  maybe: STRINGS.maybe,
  declined: STRINGS.declined,
  pending: STRINGS.pending,
};
export const RESPONSE_ICONS: Record<Response, IconName> = {
  organizer: 'person',
  accepted: 'check',
  maybe: 'info',
  declined: 'close',
  pending: 'clock',
};

export interface Person {
  readonly id: string;
  readonly name: string;
}

export const PEOPLE: readonly Person[] = [
  {id: 'me', name: 'You'},
  {id: 'sam', name: 'Sam Rivera'},
  {id: 'alex', name: 'Alex Chen'},
  {id: 'priya', name: 'Priya Patel'},
  {id: 'jordan', name: 'Jordan Lee'},
  {id: 'maya', name: 'Maya Okafor'},
  {id: 'theo', name: 'Theo Novak'},
];
export const person = (id: string): Person =>
  PEOPLE.find(item => item.id === id) ?? {id, name: id};

export interface Attendee {
  readonly personId: string;
  readonly response: Response;
}

export interface CalendarEvent {
  readonly id: string;
  readonly title: string;
  readonly calendarId: CalendarId;
  readonly isAllDay: boolean;
  /** First day; for a repeating event, the first occurrence's. */
  readonly startDate: ISODate;
  /** Minutes after midnight (ignored when all-day). */
  readonly startMinutes: number;
  /** Last day (inclusive); the same as `startDate` for a single-day event. */
  readonly endDate: ISODate;
  readonly endMinutes: number;
  readonly repeat: Repeat;
  readonly alert: AlertChoice;
  readonly location: string;
  readonly notes: string;
  readonly attendees: readonly Attendee[];
  /** Occurrence start dates removed from a repeating event ("Delete This Event Only"). */
  readonly exceptions: readonly ISODate[];
}

export type EventDraft = Omit<CalendarEvent, 'id' | 'exceptions'>;

const DEFAULTS = {
  isAllDay: false,
  repeat: 'never' as Repeat,
  alert: 'none' as AlertChoice,
  location: '',
  notes: '',
  attendees: [] as Attendee[],
  exceptions: [] as ISODate[],
};

/** The seeded events, placed around `today` (a Monday-to-Sunday rhythm whatever weekday today is). */
export function seedEvents(today: ISODate): CalendarEvent[] {
  const d = (offset: number) => addDays(today, offset);
  const at = (offset: number, start: string, end: string) => {
    const minutes = (text: string) =>
      Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));
    return {
      startDate: d(offset),
      endDate: d(offset),
      startMinutes: minutes(start),
      endMinutes: minutes(end),
    };
  };
  const allDay = (offset: number, days = 1) => ({
    isAllDay: true,
    startDate: d(offset),
    endDate: d(offset + days - 1),
    startMinutes: 0,
    endMinutes: 0,
  });
  const events: Array<
    Omit<CalendarEvent, 'exceptions'> & {exceptions?: ISODate[]}
  > = [
    {
      ...DEFAULTS,
      id: 'standup',
      title: 'Team standup',
      calendarId: 'work',
      ...at(-21, '09:30', '09:45'),
      repeat: 'weekly',
      alert: '5',
      location: 'Room 4B',
      attendees: [
        {personId: 'alex', response: 'organizer'},
        {personId: 'me', response: 'accepted'},
        {personId: 'priya', response: 'accepted'},
        {personId: 'jordan', response: 'maybe'},
      ],
    },
    {
      ...DEFAULTS,
      id: 'design-review',
      title: 'Design review',
      calendarId: 'work',
      ...at(0, '14:00', '15:30'),
      alert: '15',
      location: 'Studio, 3rd floor',
      notes: 'Bring the latest onboarding screens and the icon set.',
      attendees: [
        {personId: 'me', response: 'organizer'},
        {personId: 'priya', response: 'accepted'},
        {personId: 'theo', response: 'pending'},
        {personId: 'maya', response: 'declined'},
      ],
    },
    {
      ...DEFAULTS,
      id: 'lunch',
      title: 'Lunch with Sam',
      calendarId: 'personal',
      ...at(0, '12:00', '13:00'),
      location: 'Corner Café',
      attendees: [
        {personId: 'sam', response: 'accepted'},
        {personId: 'me', response: 'organizer'},
      ],
    },
    {
      ...DEFAULTS,
      id: 'focus',
      title: 'Focus time',
      calendarId: 'work',
      ...at(0, '10:00', '12:00'),
    },
    {
      ...DEFAULTS,
      id: 'run',
      title: 'Evening run',
      calendarId: 'fitness',
      ...at(-14, '18:30', '19:15'),
      repeat: 'weekly',
      location: 'Riverside path',
    },
    {
      ...DEFAULTS,
      id: 'yoga',
      title: 'Yoga',
      calendarId: 'fitness',
      ...at(-12, '07:00', '08:00'),
      repeat: 'weekly',
      location: 'Studio Nine',
    },
    {
      ...DEFAULTS,
      id: 'dentist',
      title: 'Dentist',
      calendarId: 'personal',
      ...at(1, '08:30', '09:15'),
      alert: '60',
      location: 'Main Street Dental',
      notes: 'Six-month check-up.',
    },
    {
      ...DEFAULTS,
      id: 'one-on-one',
      title: '1:1 with Alex',
      calendarId: 'work',
      ...at(1, '11:00', '11:30'),
      repeat: 'weekly',
      attendees: [
        {personId: 'alex', response: 'organizer'},
        {personId: 'me', response: 'accepted'},
      ],
    },
    {
      ...DEFAULTS,
      id: 'planning',
      title: 'Quarter planning',
      calendarId: 'work',
      ...at(2, '13:00', '16:00'),
      location: 'Large conference room',
      attendees: [
        {personId: 'jordan', response: 'organizer'},
        {personId: 'me', response: 'accepted'},
        {personId: 'alex', response: 'accepted'},
        {personId: 'priya', response: 'maybe'},
      ],
    },
    {
      ...DEFAULTS,
      id: 'dinner',
      title: 'Family dinner',
      calendarId: 'family',
      ...at(2, '19:00', '21:00'),
      location: 'Home',
    },
    {
      ...DEFAULTS,
      id: 'school',
      title: 'School concert',
      calendarId: 'family',
      ...at(4, '17:30', '19:00'),
      location: 'Lincoln Elementary',
      alert: 'day',
    },
    {
      ...DEFAULTS,
      id: 'trip',
      title: 'Weekend at the lake',
      calendarId: 'family',
      ...allDay(5, 3),
      notes: 'Cabin 12. Pack the kayak.',
    },
    {
      ...DEFAULTS,
      id: 'market',
      title: 'Farmers market',
      calendarId: 'personal',
      ...at(-2, '09:00', '10:30'),
    },
    {
      ...DEFAULTS,
      id: 'birthday',
      title: "Maya's birthday",
      calendarId: 'family',
      ...allDay(3),
      repeat: 'yearly',
      alert: 'day',
    },
    {
      ...DEFAULTS,
      id: 'holiday',
      title: 'Public holiday',
      calendarId: 'holidays',
      ...allDay(10),
    },
    {
      ...DEFAULTS,
      id: 'workshop',
      title: 'Writing workshop',
      calendarId: 'personal',
      ...at(8, '18:00', '20:00'),
      location: 'City Library, room 2',
    },
    {
      ...DEFAULTS,
      id: 'offsite',
      title: 'Team offsite',
      calendarId: 'work',
      ...at(12, '09:00', '17:00'),
      location: 'Harbor Hall',
    },
    {
      ...DEFAULTS,
      id: 'rent',
      title: 'Pay rent',
      calendarId: 'personal',
      ...allDay(-6),
      repeat: 'monthly',
      alert: 'atTime',
    },
    {
      ...DEFAULTS,
      id: 'coffee',
      title: 'Coffee with Jordan',
      calendarId: 'personal',
      ...at(-3, '15:00', '15:45'),
      location: 'Bean & Leaf',
      attendees: [
        {personId: 'jordan', response: 'accepted'},
        {personId: 'me', response: 'organizer'},
      ],
    },
    {
      ...DEFAULTS,
      id: 'review-prep',
      title: 'Prep for review',
      calendarId: 'work',
      ...at(0, '13:30', '14:15'),
    },
  ];
  return events.map(event => ({...event, exceptions: event.exceptions ?? []}));
}

// --- Repeats and occurrences -------------------------------------------------------------------------------------

/** Whether a repeating event starts an occurrence on `day` (the first start included; exceptions excluded). */
export function startsOn(event: CalendarEvent, day: ISODate): boolean {
  const offset = daysBetween(event.startDate, day);
  if (offset < 0 || event.exceptions.includes(day)) {
    return false;
  }
  if (offset === 0) {
    return true;
  }
  const a = parts(event.startDate);
  const b = parts(day);
  switch (event.repeat) {
    case 'never':
      return false;
    case 'daily':
      return true;
    case 'weekly':
      return offset % 7 === 0;
    case 'monthly':
      return a.day === b.day;
    case 'yearly':
      return a.day === b.day && a.month === b.month;
  }
}

/** One event as it falls on one day: the occurrence's start date and the part of the day it covers. */
export interface Occurrence {
  readonly event: CalendarEvent;
  readonly day: ISODate;
  /** The occurrence's first day (the detail and delete-this-only key). */
  readonly start: ISODate;
  readonly isAllDay: boolean;
  /** Minutes after midnight on `day` (0 … 1440). */
  readonly from: number;
  readonly to: number;
}

/** The occurrence of `event` covering `day`, if any. */
export function occurrenceOn(
  event: CalendarEvent,
  day: ISODate,
): Occurrence | null {
  const span = Math.max(0, daysBetween(event.startDate, event.endDate));
  for (let back = 0; back <= span; back += 1) {
    const start = addDays(day, -back);
    if (!startsOn(event, start)) {
      continue;
    }
    const end = addDays(start, span);
    const from = event.isAllDay || day !== start ? 0 : event.startMinutes;
    const to = event.isAllDay || day !== end ? 24 * 60 : event.endMinutes;
    return {
      event,
      day,
      start,
      isAllDay: event.isAllDay,
      from,
      to: Math.max(to, from),
    };
  }
  return null;
}

/** Every event's occurrence on `day`: all-day first, then by start time and title. */
export function occurrencesOn(
  events: readonly CalendarEvent[],
  day: ISODate,
): Occurrence[] {
  const list: Occurrence[] = [];
  for (const event of events) {
    const hit = occurrenceOn(event, day);
    if (hit) {
      list.push(hit);
    }
  }
  return list.sort(
    (x, y) =>
      Number(y.isAllDay) - Number(x.isAllDay) ||
      x.from - y.from ||
      x.to - y.to ||
      x.event.title.localeCompare(y.event.title),
  );
}

/** How many events fall on each day from `first` for `days` days (the month grid's dots). */
export function countsFrom(
  events: readonly CalendarEvent[],
  first: ISODate,
  days: number,
): Array<{date: ISODate; count: number}> {
  const result: Array<{date: ISODate; count: number}> = [];
  for (let index = 0; index < days; index += 1) {
    const date = addDays(first, index);
    const count = occurrencesOn(events, date).length;
    if (count > 0) {
      result.push({date, count});
    }
  }
  return result;
}

/** A timed occurrence placed in its day column: its lane and how many lanes its overlap cluster needs. */
export interface Placed {
  readonly occurrence: Occurrence;
  readonly lane: number;
  readonly lanes: number;
}

/**
 * The overlap layout of a day column: occurrences that overlap in time share a cluster and split its width into lanes;
 * each takes the first lane free at its start (the system calendars' side-by-side blocks).
 */
export function layoutDay(occurrences: readonly Occurrence[]): Placed[] {
  const timed = occurrences
    .filter(item => !item.isAllDay)
    .sort((x, y) => x.from - y.from || y.to - x.to);
  const placed: Array<{occurrence: Occurrence; lane: number; cluster: number}> =
    [];
  const clusterLanes: number[] = [];
  let laneEnds: number[] = [];
  let cluster = -1;
  let clusterEnd = -1;
  for (const occurrence of timed) {
    // A block keeps at least a quarter hour's height, so it overlaps as tall as it is drawn.
    const end = Math.max(occurrence.to, occurrence.from + 15);
    if (occurrence.from >= clusterEnd) {
      cluster += 1;
      clusterLanes.push(0);
      laneEnds = [];
    }
    let lane = laneEnds.findIndex(laneEnd => laneEnd <= occurrence.from);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    clusterEnd = Math.max(clusterEnd, end);
    clusterLanes[cluster] = Math.max(
      clusterLanes[cluster] ?? 0,
      laneEnds.length,
    );
    placed.push({occurrence, lane, cluster});
  }
  return placed.map(item => ({
    occurrence: item.occurrence,
    lane: item.lane,
    lanes: clusterLanes[item.cluster] ?? 1,
  }));
}

// --- Search ----------------------------------------------------------------------------------------------------

/** Events whose title, place, notes or invitees match every word of `query`, by start date. */
export function searchEvents(
  events: readonly CalendarEvent[],
  query: string,
): CalendarEvent[] {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  return events
    .filter(event => {
      const haystack = [
        event.title,
        event.location,
        event.notes,
        ...event.attendees.map(item => person(item.personId).name),
      ]
        .join(' ')
        .toLocaleLowerCase();
      return words.every(word => haystack.includes(word));
    })
    .sort(
      (x, y) =>
        x.startDate.localeCompare(y.startDate) ||
        x.startMinutes - y.startMinutes,
    );
}

/** The next occurrence start of `event` on or after `from` (within a year), else its first start. */
export function nextStart(event: CalendarEvent, from: ISODate): ISODate {
  if (event.repeat === 'never') {
    return event.startDate;
  }
  for (let offset = 0; offset < 400; offset += 1) {
    const day = addDays(from, offset);
    if (startsOn(event, day)) {
      return day;
    }
  }
  return event.startDate;
}

/** A new event's defaults: an hour from `minutes` (the next half hour by default) on `date`, on the Personal calendar. */
export function draftAt(
  date: ISODate,
  minutes: number | undefined,
  isAllDay = false,
  now = 9 * 60,
): EventDraft {
  const start = Math.min(23 * 60, minutes ?? Math.ceil(now / 30) * 30);
  const end = Math.min(24 * 60 - 1, start + 60);
  return {
    title: '',
    calendarId: 'personal',
    isAllDay,
    startDate: date,
    startMinutes: start,
    endDate: date,
    endMinutes: end,
    repeat: 'never',
    alert: 'none',
    location: '',
    notes: '',
    attendees: [],
  };
}

/** An event's editable fields (the editor's starting draft). */
export function draftOf(event: CalendarEvent): EventDraft {
  const {
    title,
    calendarId,
    isAllDay,
    startDate,
    startMinutes,
    endDate,
    endMinutes,
    repeat,
    alert,
    location,
    notes,
    attendees,
  } = event;
  return {
    title,
    calendarId,
    isAllDay,
    startDate,
    startMinutes,
    endDate,
    endMinutes,
    repeat,
    alert,
    location,
    notes,
    attendees,
  };
}

/** Whether a draft ends after it starts (an all-day event may end the day it starts). */
export function draftIsValid(draft: EventDraft): boolean {
  const order = draft.endDate.localeCompare(draft.startDate);
  if (order !== 0) {
    return order > 0;
  }
  return draft.isAllDay || draft.endMinutes > draft.startMinutes;
}

export const isWeekend = (iso: ISODate): boolean =>
  weekday(iso) === 0 || weekday(iso) === 6;

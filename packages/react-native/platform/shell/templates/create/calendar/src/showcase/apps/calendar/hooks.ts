// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Hooks and labels the Calendar app's pieces share: the library's locale and week start, the minute clock that moves
 * the now-line (one timer per minute, aligned to the minute: no per-frame JS), and an occurrence's spoken and shown
 * time.
 */
import {useEffect, useMemo, useState} from 'react';
import {formatMessage, useStrings} from '@astryxdesign/react-native/i18n';
import {REPEAT_LABELS} from './data';
import type {Occurrence} from './data';
import {localeWeekStart, nowMinutes, timeLabel, todayISO} from './dates';
import type {ISODate} from './dates';
import {STRINGS} from './strings';

export function useLocale(): string {
  return useStrings().locale;
}

export function useWeekStart(): number {
  const locale = useLocale();
  return useMemo(() => localeWeekStart(locale), [locale]);
}

/** Today and the minute of the day, re-read once a minute on the minute (and never per frame). */
export function useClock(): {today: ISODate; minutes: number} {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const tick = () => setNow(new Date());
    const toNextMinute = 60_000 - (Date.now() % 60_000);
    const timeout = setTimeout(() => {
      tick();
      interval = setInterval(tick, 60_000);
    }, toNextMinute);
    return () => {
      clearTimeout(timeout);
      if (interval !== undefined) {
        clearInterval(interval);
      }
    };
  }, []);
  return {today: todayISO(now), minutes: nowMinutes(now)};
}

/** "9:30 AM – 10:30 AM", or All-day. */
export function shownTime(occurrence: Occurrence, locale: string): string {
  if (occurrence.isAllDay) {
    return STRINGS.allDay;
  }
  return formatMessage(STRINGS.timeRange, {
    start: timeLabel(occurrence.from, locale),
    end: timeLabel(occurrence.to, locale),
  });
}

/** "Design review, 2:00 PM to 3:30 PM, Studio, 3rd floor, repeats Every Week": an occurrence's accessibility label. */
export function spokenOccurrence(
  occurrence: Occurrence,
  locale: string,
): string {
  const when = occurrence.isAllDay
    ? STRINGS.allDaySpoken
    : formatMessage(STRINGS.timeRangeSpoken, {
        start: timeLabel(occurrence.from, locale),
        end: timeLabel(occurrence.to, locale),
      });
  const {title, location, repeat} = occurrence.event;
  const base = location
    ? formatMessage(STRINGS.eventLabelAt, {title, when, location})
    : formatMessage(STRINGS.eventLabel, {title, when});
  return repeat === 'never'
    ? base
    : `${base}, ${formatMessage(STRINGS.repeats, {repeat: REPEAT_LABELS[repeat]})}`;
}

/** "repeats Every Week". */
export function spokenRepeat(
  repeat: Exclude<Occurrence['event']['repeat'], 'never'>,
): string {
  return formatMessage(STRINGS.repeats, {repeat: REPEAT_LABELS[repeat]});
}

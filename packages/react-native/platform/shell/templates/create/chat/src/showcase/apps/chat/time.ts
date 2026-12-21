// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Time words for the chat demo, relative to the session clock (never the device's date for content): a message's time
 * ("9:41 PM"), a day divider ("Today 9:41 PM", "Yesterday 9:41 PM", "Tuesday 9:41 PM", "Oct 28 9:41 PM") and a row's
 * short time in the conversation list (time today, "Yesterday", weekday this week, else a short date). Locale formats
 * come from `Intl.DateTimeFormat` (Hermes ships Intl).
 */
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {DAY} from './data';
import {STRINGS} from './strings';

const TIME = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});
const WEEKDAY = new Intl.DateTimeFormat(undefined, {weekday: 'long'});
const SHORT_DATE = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});

function startOfDay(ms: number): number {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Whole local days between two instants (0: the same day). */
export function daysBetween(earlier: number, later: number): number {
  return Math.round((startOfDay(later) - startOfDay(earlier)) / DAY);
}

export function timeWords(ms: number): string {
  return TIME.format(ms);
}

function dayWords(ms: number, now: number): string {
  const days = daysBetween(ms, now);
  if (days <= 0) {
    return STRINGS.today;
  }
  if (days === 1) {
    return STRINGS.yesterday;
  }
  if (days < 7) {
    return WEEKDAY.format(ms);
  }
  return SHORT_DATE.format(ms);
}

export function dividerWords(ms: number, now: number): string {
  return formatMessage(STRINGS.dividerTime, {
    day: dayWords(ms, now),
    time: timeWords(ms),
  });
}

export function listTimeWords(ms: number, now: number): string {
  const days = daysBetween(ms, now);
  if (days <= 0) {
    return timeWords(ms);
  }
  return dayWords(ms, now);
}

/** A divider goes before a message when the day changes or more than an hour passed. */
export const DIVIDER_GAP = 60 * 60 * 1000;
/** Bubbles of one sender group together when sent within five minutes of each other. */
export const GROUP_GAP = 5 * 60 * 1000;

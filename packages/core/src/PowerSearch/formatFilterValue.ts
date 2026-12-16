// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file formatFilterValue.ts
 * @input OperatorValue, FilterValue, config, locale, time zone, calendar
 * @output Formatted display string for a filter value
 * @position Pure utility; consumed by PowerSearch token rendering
 *
 * SYNC: When modified, update:
 * - /packages/core/src/PowerSearch/index.ts
 */

import type {
  OperatorValue,
  FilterValue,
  EnumItem,
  DateTimeRange,
} from './types';
import type {InternalConfig} from './useInternalConfig';
import type {Locale, TranslatorFn} from '../i18n';
import {
  formatCalendarInstant,
  formatCalendarInstantRange,
  type CalendarSystem,
} from '../utils/calendarSystem';
import {truncateCharacters} from '../utils/characters';
import {registerEnglishFallback} from '../i18n/englishFallback';
import english from '../i18n/generated-english/PowerSearch/formatFilterValue.generated';
import {resolveDateZone} from './powerSearchDateZone';
import {relativeDateLabel} from './relativeDateOptions';
import {resolveDateTimeRangePart} from './resolveDateTimeRangePart';
import {createListFormatter} from '../i18n/listFormat';

registerEnglishFallback(english);

function truncate(str: string, maxLength: number): string {
  return truncateCharacters(str, maxLength);
}

function formatEnumLabel(
  value: string,
  enumValues: ReadonlyArray<EnumItem>,
): string {
  const item = enumValues.find(v => v.value === value);
  return item?.label ?? value;
}

/**
 * A number in the provider locale's digits, decimal mark, and — unless the
 * options say otherwise — grouping. The shared number helper for
 * PowerSearch's own readings of a value — this module owns the raw `Intl`
 * access.
 */
export function formatSharedNumber(
  value: number,
  locale: Locale,
  options?: Pick<
    Intl.NumberFormatOptions,
    'useGrouping' | 'maximumFractionDigits'
  >,
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

// Intl's maximum fraction cap: no number a token reads is rounded.
const MAX_FRACTION_DIGITS = 100;

// Whether a locale writes a number with the token's own numerals: Latin
// digits and a `.` decimal mark, so `String(value)` is already the locale's
// reading. Probed once per locale.
const tokenNumeralLocales = new Map<string, boolean>();
function usesTokenNumerals(locale: Locale): boolean {
  let uses = tokenNumeralLocales.get(locale);
  if (uses == null) {
    uses =
      formatSharedNumber(1234567.5, locale, {
        useGrouping: false,
        maximumFractionDigits: MAX_FRACTION_DIGITS,
      }) === '1234567.5';
    tokenNumeralLocales.set(locale, uses);
  }
  return uses;
}

/**
 * A number as a filter token reads it. Where the locale writes Latin digits
 * and a `.` decimal mark, this is `String(value)`. Elsewhere it uses the
 * locale's digits and decimal mark, with no grouping and no rounding: the
 * fraction cap is Intl's maximum, so `1e-21` keeps its digits. It adds no
 * units, as the token shows none.
 */
export function formatTokenNumber(value: number, locale: Locale): string {
  return usesTokenNumerals(locale)
    ? String(value)
    : formatSharedNumber(value, locale, {
        useGrouping: false,
        maximumFractionDigits: MAX_FRACTION_DIGITS,
      });
}

/**
 * The one reading of a calendar-day `date_absolute` value: its day in the
 * zone `resolveDateZone` names. The token text and the accessible label share
 * it; the editors read the same zone through `resolveDateZone`, so a value
 * never reads as two days in one field. A value whose operator sets
 * `isDateOnly: false` is an instant: its date and time in `timezoneID`,
 * else the viewer's zone, the time its editor reads and writes.
 */
export function formatDateAbsolute(
  unixSeconds: number,
  locale: Locale,
  timezoneID: string | undefined,
  isDateOnly = true,
  calendar: CalendarSystem = 'gregory',
): string {
  const options: Intl.DateTimeFormatOptions = isDateOnly
    ? {year: 'numeric', month: 'short', day: 'numeric'}
    : {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      };
  return formatCalendarInstant(
    calendar,
    new Date(unixSeconds * 1000),
    options,
    locale,
    resolveDateZone(timezoneID, isDateOnly),
  );
}

/**
 * The one reading of a `date_range` value: each part's calendar day in the
 * zone `resolveDateZone` names, as the range editor reads it. A `NOW` or
 * `RELATIVE` part resolves to an instant first. The locale writes the fields
 * both days share once, and one day alone when both parts fall on it.
 * `canReadClock` is false on the server and in the hydrating render, which
 * must write the same markup: a range with a `NOW` or `RELATIVE` part then
 * has no reading, and the result is null.
 */
export function formatDateRange(
  range: DateTimeRange,
  locale: Locale,
  timezoneID: string | undefined,
  calendar: CalendarSystem = 'gregory',
  canReadClock = true,
): string | null {
  const readsClock =
    range.start.type !== 'ABSOLUTE' || range.end.type !== 'ABSOLUTE';
  if (readsClock && !canReadClock) {
    return null;
  }
  const nowSeconds = readsClock ? Date.now() / 1000 : 0;
  const [start, end] = [range.start, range.end].map(
    part => new Date(resolveDateTimeRangePart(part, nowSeconds) * 1000),
  );
  return formatCalendarInstantRange(
    calendar,
    start,
    end,
    {year: 'numeric', month: 'short', day: 'numeric'},
    locale,
    resolveDateZone(timezoneID, true),
  );
}

/**
 * The display text of a filter value. A `date_absolute` value is written in
 * `calendar`, which defaults to Gregorian; PowerSearch passes the calendar that
 * its provider resolves.
 */
export function formatFilterValue(
  _config: InternalConfig,
  operatorValue: OperatorValue,
  filterValue: FilterValue,
  maxLength: number,
  t: TranslatorFn,
  locale: Locale,
  timezoneID?: string,
  calendar: CalendarSystem = 'gregory',
): string {
  return formatFilterValueForRender(
    _config,
    operatorValue,
    filterValue,
    maxLength,
    t,
    locale,
    timezoneID,
    calendar,
    true,
  );
}

/**
 * `formatFilterValue` for a component's render. `canReadClock` is false on
 * the server and in the hydrating render, which must write the same markup:
 * a date range with a `NOW` or `RELATIVE` part then reads as the catalog's
 * "date range".
 */
export function formatFilterValueForRender(
  _config: InternalConfig,
  operatorValue: OperatorValue,
  filterValue: FilterValue,
  maxLength: number,
  t: TranslatorFn,
  locale: Locale,
  timezoneID: string | undefined,
  calendar: CalendarSystem,
  canReadClock: boolean,
): string {
  switch (filterValue.type) {
    case 'empty':
      return '';

    case 'string':
      return truncate(filterValue.value, maxLength);

    case 'integer':
    case 'float':
      return formatTokenNumber(filterValue.value, locale);

    case 'enum':
      if (operatorValue.type === 'enum') {
        return truncate(
          formatEnumLabel(filterValue.value, operatorValue.values),
          maxLength,
        );
      }
      return truncate(filterValue.value, maxLength);

    case 'string_list': {
      const items = filterValue.value;
      if (items.length === 0) {
        return '';
      }
      if (items.length === 1) {
        return truncate(items[0], maxLength);
      }
      const joined = createListFormatter(locale)(items);
      if (joined.length <= maxLength) {
        return joined;
      }
      return t('@astryx.powersearch.valueEditor.itemsCount', {
        count: items.length,
      });
    }

    case 'enum_list': {
      const items = filterValue.value;
      if (items.length === 0) {
        return '';
      }
      if (operatorValue.type === 'enum_list') {
        const labels = items.map(v => formatEnumLabel(v, operatorValue.values));
        if (labels.length === 1) {
          return truncate(labels[0], maxLength);
        }
        const joined = createListFormatter(locale)(labels);
        if (joined.length <= maxLength) {
          return joined;
        }
        return t('@astryx.powersearch.valueEditor.itemsCount', {
          count: labels.length,
        });
      }
      if (items.length === 1) {
        return truncate(items[0], maxLength);
      }
      return t('@astryx.powersearch.valueEditor.itemsCount', {
        count: items.length,
      });
    }

    case 'entity_list': {
      const entities = filterValue.value;
      if (entities.length === 0) {
        return '';
      }
      if (entities.length === 1) {
        return truncate(entities[0].label, maxLength);
      }
      const joined = createListFormatter(locale)(entities.map(e => e.label));
      if (joined.length <= maxLength) {
        return joined;
      }
      return t('@astryx.powersearch.valueEditor.entitiesCount', {
        count: entities.length,
      });
    }

    case 'time':
      return filterValue.value;

    case 'date_absolute':
      return truncate(
        formatDateAbsolute(
          filterValue.unixSeconds,
          locale,
          timezoneID,
          operatorValue.type !== 'date_absolute' ||
            operatorValue.isDateOnly !== false,
          calendar,
        ),
        maxLength,
      );

    case 'date_relative':
      return operatorValue.type === 'date_relative'
        ? relativeDateLabel(operatorValue, filterValue.value, t)
        : filterValue.value;

    case 'date_range': {
      const days = formatDateRange(
        filterValue.value,
        locale,
        timezoneID,
        calendar,
        canReadClock,
      );
      return days == null
        ? t('@astryx.powersearch.valueEditor.dateRange')
        : truncate(days, maxLength);
    }

    case 'custom':
      if (operatorValue.type === 'custom') {
        return truncate(operatorValue.getString(filterValue.value), maxLength);
      }
      return filterValue.value;

    case 'nested': {
      const count = filterValue.value.length;
      return t('@astryx.powersearch.valueEditor.filtersCount', {count});
    }

    default:
      return '';
  }
}

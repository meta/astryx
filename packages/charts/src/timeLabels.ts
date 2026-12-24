// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file timeLabels.ts
 * @input The generated ticks of a time axis, their step, pixel centers and
 *   room, the axis timezone, the provider locale and calendar, and the axis
 *   `formatTick`, `truncate` and `maxTicks`
 * @output The default date text of time ticks, and the labels a time axis
 *   shows: each on one line at its tick, thinned at calendar boundaries
 * @position Package-internal; the tick text and label fit of a time x axis
 *
 * Default text holds the fields of the step's unit, plus the larger date
 * fields of the first label and the larger fields that change at each later
 * label, in ascending time. The fit estimates widths from characters and
 * measures no text. It calls `formatTick` once per tick per plan.
 */

import type {CalendarSystem, Locale} from '@astryxdesign/core/i18n';
import {truncateCharacters} from '@astryxdesign/core/utils';
import {dateTimeFormatFor} from '@astryxdesign/core/internal/calendar-system';
import {
  EDGE_GAP,
  LABEL_GAP,
  estimatedLineBox,
  keptByMaxTicks,
  type LabelMetrics,
} from './categoryLabelFit';
import {localTimeZoneName, type DateTimeFields} from './formatters';
import {
  NARROWEST_GLYPH_EM,
  estimateTextWidth,
  fitText,
} from './internal/textFit';
import {
  DATE_RANGE_LIMIT,
  coarserSteps,
  isOnStepBoundary,
  wallTime,
  type TimeStep,
  type TimeZoneID,
} from './timeScale';
import type {ChartValueFormat} from './types';

const ELLIPSIS = '\u2026';

/** `kept` cut text and one ellipsis: a run of ellipses at the cut becomes one. */
function withOneEllipsis(kept: string): string {
  return kept.replace(TRAILING_ELLIPSES, '') + ELLIPSIS;
}
const TRAILING_ELLIPSES = /\u2026+$/u;

/**
 * Whether `text` has a character that draws a glyph other than an ellipsis.
 * Spaces, format controls (such as bidi marks) and combining marks alone do
 * not count. The drawn text keeps them.
 */
function hasVisibleContent(text: string): boolean {
  return text.replace(NOT_CONTENT, '') !== '';
}
const NOT_CONTENT = /[\s\p{Cc}\p{Cf}\p{Mn}\p{Me}\u2026]/gu;
const LINE_BREAKS = /\r\n|[\n\r\v\f\u0085\u2028\u2029]/g;

/**
 * The finest field a step's labels show: 0 year, 1 month, 2 day, 3 minute,
 * 4 second, 5 millisecond.
 */
const GRANULARITY: Record<TimeStep['unit'], number> = {
  year: 0,
  month: 1,
  week: 2,
  day: 2,
  hour: 3,
  minute: 3,
  second: 4,
  millisecond: 5,
};

interface FieldSet {
  year: boolean;
  month: boolean;
  day: boolean;
  time: boolean;
  era: boolean;
  offset: boolean;
}

function fieldsFor(
  fields: FieldSet,
  granularity: number,
  timeZone: string,
  calendar: CalendarSystem,
): DateTimeFields {
  // ISO 8601 dates use the locale's Gregorian date pattern, as Core does.
  // Week numbering does not affect labels.
  const options: DateTimeFields = {
    calendar: calendar === 'iso8601' ? 'gregory' : calendar,
    timeZone,
  };
  if (fields.year) {
    options.year = 'numeric';
  }
  if (fields.month) {
    options.month = 'short';
  }
  if (fields.day) {
    options.day = 'numeric';
  }
  if (fields.era) {
    options.era = 'short';
  }
  if (fields.time) {
    options.hour = 'numeric';
    options.minute = '2-digit';
    if (granularity >= 4) {
      options.second = '2-digit';
    }
    if (granularity === 5) {
      options.fractionalSecondDigits = 3;
    }
  }
  if (fields.offset) {
    options.timeZoneName = 'shortOffset';
  }
  return options;
}

/**
 * The Gregorian year, day count and wall time of `instant` in `zone`. The
 * wall time stays a number: a Date of it would be cut at the Date range.
 */
function wallDate(instant: number, zone: TimeZoneID) {
  const wall = wallTime(instant, zone);
  const date = new Date(instant);
  return {
    year: zone === 'UTC' ? date.getUTCFullYear() : date.getFullYear(),
    day: Math.floor(wall / 86_400_000),
    wall,
  };
}

/**
 * The default text of each retained tick, in the order given. Context reads
 * the ticks in ascending time.
 */
export function defaultTimeTickTexts(
  instants: readonly number[],
  step: TimeStep,
  zone: TimeZoneID,
  locale: Locale,
  calendar: CalendarSystem,
  reuse?: TextReuse,
): string[] {
  const granularity = GRANULARITY[step.unit];
  // The local zone is named, so a cached formatter never outlives a change
  // of the runtime's timezone.
  const timeZone =
    reuse?.timeZone ?? (zone === 'UTC' ? 'UTC' : localTimeZoneName(locale));
  const order = instants
    .map((instant, index) => ({instant, index}))
    .sort((a, b) => a.instant - b.instant);
  const dates = order.map(({instant}) => wallDate(instant, zone));
  const gregorian = calendar === 'gregory';
  const showsTime = granularity >= 3;
  const era = gregorian && dates.some(date => date.year < 1);
  const repeatedWalls = new Set<number>();
  const firstInstantAtWall = new Map<number, number>();
  order.forEach(({instant}, i) => {
    const wall = dates[i].wall;
    const first = firstInstantAtWall.get(wall);
    if (first === undefined) {
      firstInstantAtWall.set(wall, instant);
    } else if (first !== instant) {
      repeatedWalls.add(wall);
    }
  });

  const texts: string[] = new Array(instants.length);
  order.forEach(({instant, index}, i) => {
    const date = dates[i];
    const previous = i > 0 ? dates[i - 1] : undefined;
    const fields: FieldSet = {
      year: granularity === 0,
      month: granularity === 1 || granularity === 2,
      day: granularity === 2,
      time: showsTime,
      era: false,
      offset: repeatedWalls.has(date.wall),
    };
    if (!gregorian) {
      fields.year = true;
      fields.month = true;
      fields.day = true;
    } else if (granularity > 0) {
      const yearChanges = previous === undefined || previous.year !== date.year;
      if (yearChanges) {
        fields.year = true;
      }
      if (showsTime && (previous === undefined || previous.day !== date.day)) {
        fields.month = true;
        fields.day = true;
      }
    }
    fields.era = era && fields.year;
    const key = `${instant}|${+fields.year}${+fields.month}${+fields.day}${+fields.era}${+fields.offset}`;
    let text = reuse?.texts.get(key);
    if (text === undefined) {
      text = dateTimeFormatFor(
        locale,
        fieldsFor(fields, granularity, timeZone, calendar),
      ).format(instant);
      reuse?.texts.set(key, text);
    }
    texts[index] = text;
  });
  return texts;
}

/** Texts one plan has already formatted, by instant and fields. */
interface TextReuse {
  readonly timeZone: string;
  readonly texts: Map<string, string>;
}

// ─── Fit ──────────────────────────────────────────────────────────────────

export interface TimeLabelInput {
  /** Generated tick instants, in the order of the domain. */
  readonly instants: readonly number[];
  readonly step: TimeStep;
  readonly zone: TimeZoneID;
  readonly locale: Locale;
  readonly calendar: CalendarSystem;
  readonly formatTick?: ChartValueFormat;
  readonly truncate?: number;
  /** The pixel center of each tick along the axis. */
  readonly offsets: readonly number[];
  /** The plot length along the axis. */
  readonly length: number;
  /** The room from the plot's start and end to the svg's edges. */
  readonly insetStart: number;
  readonly insetEnd: number;
  /** The room outside the axis edge for one line of labels. */
  readonly room: number;
  readonly maxTicks?: number;
  readonly metrics: LabelMetrics;
}

export interface TimeLabel {
  /** Index into the generated ticks. */
  readonly index: number;
  /** The drawn text. */
  readonly text: string;
  /** The text before any shortening, which a shortened label shows on demand. */
  readonly fullText: string;
  readonly shortened: boolean;
  /** The estimated drawn width. */
  readonly width: number;
}

/**
 * The most labels `maxTicks` lets the axis print out of `count`. A positive
 * whole number is that many. Otherwise the count of the legacy thinning is a
 * ceiling: an absent, zero, NaN or infinite value leaves every label, a
 * negative value none, and a positive fraction the legacy count.
 */
export function timeLabelCap(
  count: number,
  maxTicks: number | undefined,
): number {
  if (maxTicks == null) {
    return count;
  }
  return Number.isInteger(maxTicks) && maxTicks > 0
    ? Math.min(count, maxTicks)
    : keptByMaxTicks(count, maxTicks).length;
}

/**
 * The labels a time axis shows. Every label sits on one line at its tick,
 * inside the svg, clear of its neighbours by the estimate, within the cap.
 */
export function planTimeLabels(input: TimeLabelInput): TimeLabel[] {
  const {
    instants,
    step,
    zone,
    locale,
    calendar,
    formatTick,
    truncate,
    offsets,
    length,
    insetStart,
    insetEnd,
    room,
    maxTicks,
    metrics,
  } = input;
  const count = instants.length;
  const cap = timeLabelCap(count, maxTicks);
  const lineFits = metrics.gap + estimatedLineBox(metrics.fontSize) <= room;
  if (count === 0 || cap <= 0 || !lineFits) {
    return [];
  }

  // A supplied format runs once per tick for the whole plan.
  const custom = instants.map(instant => {
    const text = formatTick?.(new Date(instant), locale, calendar);
    return text == null ? null : text;
  });
  const blank = custom.map(
    text => text != null && text.replace(LINE_BREAKS, ' ').trim() === '',
  );
  const display = instants
    .map((_, index) => index)
    .filter(index => !blank[index])
    .sort((a, b) => offsets[a] - offsets[b]);
  if (display.length === 0) {
    return [];
  }

  const minX = EDGE_GAP - insetStart;
  const maxX = length + insetEnd - EDGE_GAP;
  const reuse: TextReuse = {
    timeZone: zone === 'UTC' ? 'UTC' : localTimeZoneName(locale),
    texts: new Map(),
  };
  const widths = new Map<string, number>();
  const widthOf = (text: string) => {
    let width = widths.get(text);
    if (width === undefined) {
      width = estimateTextWidth(text, metrics.fontSize);
      widths.set(text, width);
    }
    return width;
  };
  // No label that draws a glyph is narrower than one narrow character, so
  // centers closer than this cannot both hold a label.
  const minimumPitch = LABEL_GAP + NARROWEST_GLYPH_EM * metrics.fontSize;
  const couldFit = (retained: readonly number[]) => {
    for (let i = 1; i < retained.length; i++) {
      if (offsets[retained[i]] - offsets[retained[i - 1]] < minimumPitch) {
        return false;
      }
    }
    return true;
  };

  /** The labels of `retained` in its final wording, in the order given. */
  const labelsFor = (retained: readonly number[]): TimeLabel[] => {
    const needDefault = retained.some(index => custom[index] == null);
    const defaults = needDefault
      ? defaultTimeTickTexts(
          retained.map(index => instants[index]),
          step,
          zone,
          locale,
          calendar,
          reuse,
        )
      : [];
    return retained.map((index, i) => {
      const fullText = custom[index] ?? defaults[i];
      const drawn = fullText.replace(LINE_BREAKS, ' ');
      let text = drawn;
      if (truncate) {
        const kept = truncateCharacters(drawn, truncate, '');
        text = kept === drawn ? drawn : withOneEllipsis(kept);
      }
      return {
        index,
        text,
        fullText,
        shortened: text !== drawn,
        width: widthOf(text),
      };
    });
  };

  /**
   * Whether labels in display order keep the label gap and stay inside the
   * svg. A label for which `mayCross` is true may cross the svg's edge.
   */
  const fitsTogether = (
    labels: readonly TimeLabel[],
    mayCross: (index: number) => boolean = () => false,
  ): boolean => {
    let previousRight = -Infinity;
    for (const {index, width} of labels) {
      const left = offsets[index] - width / 2;
      const right = offsets[index] + width / 2;
      if (
        ((left < minX || right > maxX) && !mayCross(index)) ||
        left < previousRight + LABEL_GAP
      ) {
        return false;
      }
      previousRight = right;
    }
    return true;
  };

  const tryRetained = (retained: readonly number[]): TimeLabel[] | null => {
    if (retained.length > cap || !couldFit(retained)) {
      return null;
    }
    const labels = labelsFor(retained);
    return fitsTogether(labels) ? labels : null;
  };

  const all = tryRetained(display);
  if (all) {
    return all;
  }

  const fitsAlone = (index: number) => tryRetained([index]) != null;

  if (cap === 1) {
    const one = display.find(fitsAlone);
    return one === undefined ? extremeFallback() : (tryRetained([one]) ?? []);
  }

  const first = display[0];
  const last = display[display.length - 1];
  const interior = display.filter(index => index !== first && index !== last);

  // An end that cannot fit alone drops only itself when the other labels fit
  // within the cap in their final wording, and every label, worded as it
  // would be with all of them printed, would fit apart from the dropped ends
  // crossing the svg's edge. Only printed labels count against the cap.
  const omitted = [first, last].filter(index => !fitsAlone(index));
  if (omitted.length > 0 && couldFit(display)) {
    const kept = display.filter(index => !omitted.includes(index));
    const labels = kept.length > 0 ? tryRetained(kept) : null;
    if (labels && fitsBesideDroppedEnds(labelsFor(display), omitted)) {
      return labels;
    }
  }
  // Year steps longer than the window still count: a 5-year boundary can
  // fall inside a 4-year window. A step with no interior boundary drops out.
  const intervals = coarserSteps(step, 2 * DATE_RANGE_LIMIT);

  // Both ends first, then the first end that fits alone, then no end. Under
  // each, the finest coarser interval that fits wins; the ends alone follow.
  const endSets: number[][] = [];
  if (first !== last && cap >= 2) {
    endSets.push([first, last]);
  }
  const fittingEnd = [first, last].find(fitsAlone);
  if (fittingEnd !== undefined) {
    endSets.push([fittingEnd]);
  }
  endSets.push([]);

  for (const ends of endSets) {
    for (const interval of intervals) {
      const labels = tryInterval(ends, interval);
      if (labels) {
        return labels;
      }
    }
    if (ends.length > 0) {
      const labels = tryRetained([...ends].sort(byOffset));
      if (labels) {
        return labels;
      }
    }
  }

  const single = display.find(fitsAlone);
  if (single !== undefined) {
    return tryRetained([single]) ?? [];
  }

  return extremeFallback();

  function byOffset(a: number, b: number) {
    return offsets[a] - offsets[b];
  }

  /**
   * Whether labels in display order keep the label gap and stay inside the
   * svg, where only the `dropped` labels may cross its edge.
   */
  function fitsBesideDroppedEnds(
    labels: readonly TimeLabel[],
    dropped: readonly number[],
  ): boolean {
    let previousRight = -Infinity;
    for (const {index, width} of labels) {
      const left = offsets[index] - width / 2;
      const right = offsets[index] + width / 2;
      const crossesEdge = left < minX || right > maxX;
      if (
        (crossesEdge && !dropped.includes(index)) ||
        left < previousRight + LABEL_GAP
      ) {
        return false;
      }
      previousRight = right;
    }
    return true;
  }

  /** Whether two labels keep the label gap between them, wherever they sit. */
  function clearOf(a: TimeLabel, b: TimeLabel): boolean {
    const pair = byOffset(a.index, b.index) <= 0 ? [a, b] : [b, a];
    return fitsTogether(pair, () => true);
  }

  /**
   * The ends and the interior ticks on `interval`'s boundaries. An interior
   * label that would collide with an end gives way to it; the interval needs
   * at least one interior label.
   */
  function tryInterval(
    ends: readonly number[],
    interval: TimeStep,
  ): TimeLabel[] | null {
    const onBoundary = interior.filter(index =>
      isOnStepBoundary(instants[index], interval, zone),
    );
    if (onBoundary.length === 0) {
      return null;
    }
    const wording = new Map(
      labelsFor([...ends, ...onBoundary].sort(byOffset)).map(label => [
        label.index,
        label,
      ]),
    );
    // An interior label gives way only where it collides with an end. A
    // label past the svg's edge makes the whole interval fail below.
    const clear = onBoundary.filter(index =>
      ends.every(end => {
        const a = wording.get(end);
        const b = wording.get(index);
        return a != null && b != null && clearOf(a, b);
      }),
    );
    if (clear.length === 0) {
      return null;
    }
    return tryRetained([...ends, ...clear].sort(byOffset));
  }

  /**
   * No whole label fits alone: the tick with the most room on both sides
   * shows its leading whole characters and one ellipsis.
   */
  function extremeFallback(): TimeLabel[] {
    let best: number | undefined;
    let bestRoom = -Infinity;
    for (const index of display) {
      const half = Math.min(offsets[index] - minX, maxX - offsets[index]);
      if (half > bestRoom) {
        bestRoom = half;
        best = index;
      }
    }
    if (best === undefined || !(bestRoom > 0)) {
      return [];
    }
    const [whole] = labelsFor([best]);
    const fitted = fitText(whole.text, bestRoom * 2, metrics.fontSize);
    if (!fitted || !fitted.isShortened) {
      return [];
    }
    // The kept characters must draw a glyph other than an ellipsis, so the
    // label is never only an ellipsis.
    const prefix = fitted.text.slice(0, -ELLIPSIS.length);
    if (!hasVisibleContent(prefix)) {
      return [];
    }
    const text = withOneEllipsis(prefix);
    return [
      {
        index: best,
        text,
        fullText: whole.fullText,
        shortened: true,
        width: widthOf(text),
      },
    ];
  }
}

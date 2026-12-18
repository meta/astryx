// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file categoryLabelFit.ts
 * @input The labels of a category axis (full and display text, offsets along
 *   the edge), the plot size, the insets around the plot, the edge, the line
 *   limit, the room cap and an optional explicit label cap
 * @output Exports `planCategoryLabels`, which labels the axis draws and how
 *   each one fits, the room they need across the edge, and `thinTicks`
 * @position Pure helper of ChartAxis. It estimates text widths and measures
 *   no text, so a render derives the same plan from the same props.
 *
 * A top or bottom axis takes the first form that fits every label: one line,
 * wrapped lines, shortened lines that keep enough characters, rotated labels,
 * then thinned vertical labels. A left or right axis stays horizontal: one
 * line, wrapped lines, shortened lines, then thinning. The plan fits the
 * labels to the room cap, so the form does not depend on the room Chart
 * grants; Chart grants the room the plan needs.
 */

import {characterCount} from '@astryxdesign/core/utils';
import {breakUnits} from './internal/wordSegments';
import {estimateTextWidth, fitText} from './internal/textFit';

export type AxisEdge = 'top' | 'right' | 'bottom' | 'left';

export const LABEL_FONT_SIZE = 12;
/** The distance between two lines of one label, and between rotated labels. */
export const LABEL_LINE_HEIGHT = 14;
/** The outward length of a tick mark. */
export const TICK_SIZE = 6;
/** The first baseline below a bottom edge. */
export const FLAT_BASELINE = TICK_SIZE + 12;
/** The first baseline above a top edge. */
export const TOP_BASELINE = TICK_SIZE + 4;
/** The distance from the edge to a rotated label's end, and to a side label. */
export const LABEL_OFFSET = TICK_SIZE + 4;
/** The default and fallback of `maxLabelLines`. */
export const DEFAULT_MAX_LABEL_LINES = 2;
/**
 * The fewest content characters a flat shortened label keeps before the
 * labels rotate instead.
 */
export const MINIMUM_KEEP = 4;

const LABEL_GAP = 8;
const EDGE_GAP = 2;
const DESCENT = 6;
const FIRST_ANGLE = 45;

export interface CategoryLabelInput {
  /** The tick text before `truncate`. */
  readonly fullText: string;
  /** The tick text after `truncate`, which the fit shortens further. */
  readonly text: string;
  /** Whether `truncate` shortened the text and added its ellipsis. */
  readonly truncated: boolean;
  /** The offset of the label's tick along the edge, from the plot origin. */
  readonly offset: number;
}

export interface PlannedLabel {
  /** The index of the label in the input. */
  readonly index: number;
  /** The drawn lines; empty when the label draws no glyph. */
  readonly lines: readonly string[];
  /** The estimated width of the widest drawn line. */
  readonly width: number;
  /** Whether the drawn text differs from the full text. */
  readonly shortened: boolean;
}

export interface CategoryLabelPlan {
  readonly labels: readonly PlannedLabel[];
  /** The rotation magnitude in degrees; 0 for horizontal labels. */
  readonly angle: number;
  /** The total inset the labels need across their edge. */
  readonly room: number;
}

export interface CategoryLabelOptions {
  readonly edge: AxisEdge;
  readonly labels: readonly CategoryLabelInput[];
  /** The plot's extent along the edge. */
  readonly length: number;
  /** The inset from the plot to the svg's edge before the axis's start. */
  readonly insetStart: number;
  /** The inset from the plot to the svg's edge after the axis's end. */
  readonly insetEnd: number;
  /** The most inset the labels may take across their edge. */
  readonly roomCap: number;
  /** The resolved line limit. */
  readonly maxLines: number;
  /** An explicit `maxTicks`, or undefined. */
  readonly maxTicks: number | undefined;
  /** The provider locale, for word boundaries. */
  readonly locale: string;
}

/**
 * Keeps at most `cap` ticks: every `step`-th tick from the first, plus the last
 * tick. The last tick is the end of the data (often the newest value), so it
 * must keep its label. It replaces the kept tick before it when that tick sits
 * closer than one step, so labels never come closer than the step allows.
 */
export function thinTicks<T>(ticks: readonly T[], cap: number): T[] {
  if (ticks.length <= cap) {
    return [...ticks];
  }
  if (cap < 2) {
    return ticks.slice(0, Math.max(0, cap));
  }
  const step = Math.ceil(ticks.length / cap);
  const last = ticks.length - 1;
  const kept = ticks.filter((_, i) => i % step === 0 && last - i >= step);
  kept.push(ticks[last]);
  return kept;
}

/** A positive whole number, or the default. */
export function resolveMaxLabelLines(value: number | undefined): number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
    ? value
    : DEFAULT_MAX_LABEL_LINES;
}

/**
 * The most lines of flat labels that `room` holds below or above an edge;
 * 0 when it holds not even one.
 */
export function linesInRoom(room: number): number {
  return Math.max(
    0,
    1 + Math.floor((room - FLAT_BASELINE - DESCENT) / LABEL_LINE_HEIGHT),
  );
}

function width(text: string): number {
  return estimateTextWidth(text, LABEL_FONT_SIZE);
}

/**
 * The text that fits `length` on one line, with no space left before an
 * added ellipsis; null when not even one character fits with it.
 */
function shorten(text: string, length: number): string | null {
  const fitted = fitText(text, length, LABEL_FONT_SIZE);
  if (!fitted) {
    return null;
  }
  if (!fitted.isShortened) {
    return fitted.text;
  }
  const kept = fitted.text.slice(0, -1).trimEnd();
  return kept === '' ? null : kept + '\u2026';
}

function contentCount(label: CategoryLabelInput): number {
  const count = characterCount(label.text);
  return label.truncated ? Math.max(0, count - 1) : count;
}

interface FittedLines {
  readonly lines: string[];
  readonly shortened: boolean;
  /** The content characters the lines keep, without an added ellipsis. */
  readonly kept: number;
}

/**
 * Wraps `text` at its break units into at most `maxLines` lines of at most
 * `lineWidth`. A unit wider than a line, or text past the last line, ends the
 * last drawn line with an ellipsis.
 */
function fitLines(
  text: string,
  lineWidth: number,
  maxLines: number,
  locale: string,
): FittedLines {
  if (text === '') {
    return {lines: [], shortened: false, kept: 0};
  }
  const units = breakUnits(text, locale);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const candidate =
      line === ''
        ? unit.text
        : line + (unit.spaceBefore ? ' ' : '') + unit.text;
    if (width(candidate) <= lineWidth) {
      line = candidate;
      continue;
    }
    const isLastLine = lines.length === maxLines - 1;
    if (line !== '' && !isLastLine) {
      lines.push(line);
      line = unit.text;
      if (width(line) <= lineWidth) {
        continue;
      }
    }
    // This line overflows: shorten it, and drop the rest of the text.
    const rest = line === unit.text ? line : candidate;
    const fitted = shorten(rest, lineWidth);
    if (fitted) {
      lines.push(fitted);
    }
    return {lines, shortened: true, kept: keptCount(lines, true)};
  }
  lines.push(line);
  return {lines, shortened: false, kept: keptCount(lines, false)};
}

function keptCount(lines: readonly string[], shortened: boolean): number {
  const count = lines.reduce((sum, line) => sum + characterCount(line), 0);
  return shortened && lines.length > 0 ? count - 1 : count;
}

interface Slotted {
  readonly index: number;
  readonly label: CategoryLabelInput;
  /** The room along the edge between the label's neighbours and the svg. */
  readonly slot: number;
}

function slots(
  kept: readonly number[],
  options: CategoryLabelOptions,
): Slotted[] {
  const {labels, length, insetStart, insetEnd} = options;
  return kept.map((index, k) => {
    const offset = labels[index].offset;
    const before =
      k > 0 ? offset - labels[kept[k - 1]].offset : Number.POSITIVE_INFINITY;
    const after =
      k < kept.length - 1
        ? labels[kept[k + 1]].offset - offset
        : Number.POSITIVE_INFINITY;
    const toStart = 2 * (offset + insetStart - EDGE_GAP);
    const toEnd = 2 * (length - offset + insetEnd - EDGE_GAP);
    return {
      index,
      label: labels[index],
      slot: Math.max(
        0,
        Math.min(before - LABEL_GAP, after - LABEL_GAP, toStart, toEnd),
      ),
    };
  });
}

function minimumSpacing(
  kept: readonly number[],
  labels: readonly CategoryLabelInput[],
): number {
  let spacing = Number.POSITIVE_INFINITY;
  for (let k = 1; k < kept.length; k++) {
    spacing = Math.min(
      spacing,
      labels[kept[k]].offset - labels[kept[k - 1]].offset,
    );
  }
  return spacing;
}

function planned(
  index: number,
  label: CategoryLabelInput,
  lines: readonly string[],
  fitShortened: boolean,
): PlannedLabel {
  return {
    index,
    lines,
    width: lines.reduce((max, line) => Math.max(max, width(line)), 0),
    shortened:
      label.fullText !== '' &&
      (fitShortened || label.truncated || lines.length === 0),
  };
}

/** Flat forms 1 to 3 on a top or bottom edge; null when none fits. */
function planFlat(
  kept: readonly number[],
  options: CategoryLabelOptions,
  allowShortening: 'none' | 'minimum' | 'any',
): PlannedLabel[] | null {
  const maxLines = Math.min(options.maxLines, linesInRoom(options.roomCap));
  if (maxLines < 1) {
    return null;
  }
  const result: PlannedLabel[] = [];
  for (const {index, label, slot} of slots(kept, options)) {
    const fitted = fitLines(label.text, slot, maxLines, options.locale);
    if (fitted.shortened) {
      if (allowShortening === 'none') {
        return null;
      }
      if (
        allowShortening === 'minimum' &&
        fitted.kept < Math.min(MINIMUM_KEEP, contentCount(label))
      ) {
        return null;
      }
    }
    result.push(planned(index, label, fitted.lines, fitted.shortened));
  }
  return result;
}

function flatRoom(labels: readonly PlannedLabel[]): number {
  const lines = labels.reduce(
    (max, label) => Math.max(max, label.lines.length),
    1,
  );
  return FLAT_BASELINE + (lines - 1) * LABEL_LINE_HEIGHT + DESCENT;
}

function rotatedRoom(labelWidth: number, angle: number): number {
  const radians = (angle * Math.PI) / 180;
  return (
    LABEL_OFFSET +
    labelWidth * Math.sin(radians) +
    LABEL_FONT_SIZE * Math.cos(radians) +
    EDGE_GAP * 2
  );
}

/** The angle at which labels `spacing` apart keep a line between them. */
export function rotationFor(spacing: number): number {
  if (!(spacing < Number.POSITIVE_INFINITY)) {
    return FIRST_ANGLE;
  }
  if (spacing * Math.sin((FIRST_ANGLE * Math.PI) / 180) >= LABEL_LINE_HEIGHT) {
    return FIRST_ANGLE;
  }
  if (spacing < LABEL_LINE_HEIGHT) {
    return 90;
  }
  return (Math.asin(LABEL_LINE_HEIGHT / spacing) * 180) / Math.PI;
}

/** Form 4 on a top or bottom edge: rotated labels shortened to their budget. */
function planRotated(
  kept: readonly number[],
  options: CategoryLabelOptions,
  angle: number,
): PlannedLabel[] {
  const radians = (angle * Math.PI) / 180;
  const sin = Math.sin(radians);
  const cos = Math.cos(radians);
  const roomBudget =
    (options.roomCap - LABEL_OFFSET - LABEL_FONT_SIZE * cos - EDGE_GAP * 2) /
    sin;
  return kept.map(index => {
    const label = options.labels[index];
    // A rotated label ends at its tick and reaches toward the axis's start,
    // so its horizontal reach must stay inside the svg.
    const reach = label.offset + options.insetStart - EDGE_GAP;
    const edgeBudget =
      cos < 1e-6
        ? Number.POSITIVE_INFINITY
        : (reach - (LABEL_FONT_SIZE / 2) * sin) / cos;
    const budget = Math.min(roomBudget, edgeBudget);
    if (label.text === '') {
      return planned(index, label, [], false);
    }
    const fitted = budget > 0 ? shorten(label.text, budget) : null;
    return planned(index, label, fitted ? [fitted] : [], fitted !== label.text);
  });
}

function keptByMaxTicks(count: number, maxTicks: number): number[] {
  const all = Array.from({length: count}, (_, i) => i);
  // The legacy cap: a falsy value keeps every label.
  return maxTicks && count > maxTicks ? thinTicks(all, maxTicks) : all;
}

/** The indices `thinTicks` keeps from `count` ticks at stride `step`. */
function stridedIndices(count: number, step: number): number[] {
  const last = count - 1;
  const kept: number[] = [];
  for (let i = 0; last - i >= step; i += step) {
    kept.push(i);
  }
  kept.push(last);
  return kept;
}

/**
 * The labels `thinTicks` keeps at the largest cap below the label count
 * whose kept labels sit at least `spacing` apart; only the first when none
 * does. Caps that give the same stride keep the same labels, so this tries
 * each stride once, smallest first, and builds only the kept indices: the
 * work stays near-linear in the label count.
 */
export function thinToSpacing(
  labels: readonly CategoryLabelInput[],
  spacing: number,
): number[] {
  const count = labels.length;
  if (count === 0) {
    return [];
  }
  for (let cap = count - 1; cap >= 2;) {
    const step = Math.ceil(count / cap);
    const kept = stridedIndices(count, step);
    if (minimumSpacing(kept, labels) >= spacing) {
      return kept;
    }
    // The smallest cap that still gives this stride; the next cap below it
    // gives the next stride.
    cap = Math.ceil(count / step) - 1;
  }
  return [0];
}

function planHorizontalEdge(options: CategoryLabelOptions): CategoryLabelPlan {
  const {labels, maxTicks} = options;
  const forced = maxTicks != null;
  let kept = forced
    ? keptByMaxTicks(labels.length, maxTicks)
    : labels.map((_, i) => i);
  for (const allow of ['none', 'minimum'] as const) {
    const flat = planFlat(kept, options, allow);
    if (flat) {
      return {labels: flat, angle: 0, room: flatRoom(flat)};
    }
  }
  const spacing = minimumSpacing(kept, labels);
  if (!forced && spacing < LABEL_LINE_HEIGHT) {
    kept = thinToSpacing(labels, LABEL_LINE_HEIGHT);
    const rotated = planRotated(kept, options, 90);
    return {labels: rotated, angle: 90, room: rotatedPlanRoom(rotated, 90)};
  }
  const angle = rotationFor(spacing);
  const rotated = planRotated(kept, options, angle);
  return {labels: rotated, angle, room: rotatedPlanRoom(rotated, angle)};
}

function rotatedPlanRoom(
  labels: readonly PlannedLabel[],
  angle: number,
): number {
  // Labels that draw no glyph need no room beyond the base inset.
  if (labels.every(label => label.lines.length === 0)) {
    return 0;
  }
  const widest = labels.reduce((max, label) => Math.max(max, label.width), 0);
  return rotatedRoom(widest, angle);
}

function planVerticalEdge(options: CategoryLabelOptions): CategoryLabelPlan {
  const {labels, maxTicks, roomCap} = options;
  const forced = maxTicks != null;
  let kept = forced
    ? keptByMaxTicks(labels.length, maxTicks)
    : labels.map((_, i) => i);
  if (!forced && minimumSpacing(kept, labels) < LABEL_LINE_HEIGHT) {
    kept = thinToSpacing(labels, LABEL_LINE_HEIGHT);
  }
  const lineWidth = roomCap - LABEL_OFFSET - EDGE_GAP;
  const result = slots(kept, options).map(({index, label, slot}) => {
    // Along a side edge the slot is the label's band height. A band that
    // holds not even one line, or a room narrower than the label offset,
    // draws no glyph.
    const bandLines = Math.floor((slot + LABEL_GAP) / LABEL_LINE_HEIGHT);
    if (label.text === '') {
      return planned(index, label, [], false);
    }
    if (bandLines < 1 || lineWidth <= 0) {
      return planned(index, label, [], true);
    }
    const fitted = fitLines(
      label.text,
      lineWidth,
      Math.min(options.maxLines, bandLines),
      options.locale,
    );
    return planned(index, label, fitted.lines, fitted.shortened);
  });
  const widest = result.reduce((max, label) => Math.max(max, label.width), 0);
  const room = widest > 0 ? LABEL_OFFSET + widest + EDGE_GAP : 0;
  return {labels: result, angle: 0, room};
}

/** Which labels a category axis draws, how each fits, and the room it needs. */
export function planCategoryLabels(
  options: CategoryLabelOptions,
): CategoryLabelPlan {
  if (options.labels.length === 0) {
    return {labels: [], angle: 0, room: 0};
  }
  return options.edge === 'top' || options.edge === 'bottom'
    ? planHorizontalEdge(options)
    : planVerticalEdge(options);
}

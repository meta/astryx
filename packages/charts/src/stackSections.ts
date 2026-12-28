// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file stackSections.ts
 * @input The series a tooltip shows, the chart's series and the tooltip rows
 * @output Where each bar of a grouped stack stands, and the card's rows in
 *   sections
 * @position Package-internal; ChartTooltip's default card and its custom-render
 *   rows
 */

import {barSlotOf, stackOf} from './layout';
import type {TooltipSeriesValue} from './tooltip';
import type {SeriesDef} from './types';

/**
 * A bar's group, the number of its section among the group's shown sections
 * in band order, and its stack name.
 */
export type StackPlace = readonly [
  group: string,
  section: number,
  stack?: string,
];

/** Rows that the default card shows together, under a stack name or none. */
export interface TooltipSection {
  heading?: string;
  rows: TooltipSeriesValue[];
}

/**
 * The place of each shown bar series in a grouped stack: a bar group whose
 * shown bar series use two or more stack names. An empty name does not count.
 * Returns undefined when the shown series hold no grouped stack.
 */
export function groupedStacks(
  shown: readonly SeriesDef[],
  chart: readonly SeriesDef[],
): Map<SeriesDef, StackPlace> | undefined {
  // Layout places each bar in its slot, in the order the slots first appear
  // in the chart's series.
  const slotOf = (s: SeriesDef) =>
    JSON.stringify([s.layout.group, barSlotOf(s)]);
  const names = new Map<unknown, Set<unknown>>();
  const slots = new Map<string, SeriesDef[]>();
  for (const s of shown) {
    const {group} = s.layout;
    const stack = stackOf(s);
    if (s.type === 'bar' && group) {
      if (stack) {
        names.set(group, (names.get(group) ?? new Set()).add(stack));
      }
      const slot = slotOf(s);
      (slots.get(slot) ?? slots.set(slot, []).get(slot))?.push(s);
    }
  }
  // Number each group's shown sections in slot order; a bar the chart does not
  // draw comes after the chart's slots. A stack is one section, and each bar
  // that does not stack is its own, also where it shares a slot.
  const places = new Map<SeriesDef, StackPlace>();
  const counts = new Map<string, number>();
  for (const c of [...chart, ...shown]) {
    if (slots.size === 0) {
      break;
    }
    const slot = c.type === 'bar' && c.layout.group ? slotOf(c) : '';
    let stacked: number | undefined;
    for (const s of slots.get(slot) ?? []) {
      const {group = ''} = s.layout;
      const stack = stackOf(s);
      if ((names.get(group)?.size ?? 0) > 1) {
        const next = counts.get(group) ?? 0;
        const section = stack ? (stacked ??= next) : next;
        if (section === next) {
          counts.set(group, next + 1);
        }
        places.set(s, [group, section, stack]);
      }
    }
    slots.delete(slot);
  }
  return places.size > 0 ? places : undefined;
}

/**
 * The card's rows in sections. A grouped stack's rows move to the place of the
 * group's first row, one section for each stack or unstacked bar in band order.
 * Other rows keep their order, and consecutive ones share a section without a
 * heading.
 */
export function stackSections(
  rows: readonly TooltipSeriesValue[],
  places: ReadonlyMap<TooltipSeriesValue, StackPlace>,
): TooltipSection[] {
  const order: Array<TooltipSection | TooltipSection[]> = [];
  const groups = new Map<string, TooltipSection[]>();
  let outside: TooltipSection | undefined;
  for (const row of rows) {
    const place = places.get(row);
    if (!place) {
      if (!outside) {
        outside = {rows: []};
        order.push(outside);
      }
      outside.rows.push(row);
      continue;
    }
    let sections = groups.get(place[0]);
    if (!sections) {
      sections = [];
      groups.set(place[0], sections);
      order.push(sections);
      outside = undefined;
    }
    (sections[place[1]] ??= {heading: place[2], rows: []}).rows.push(row);
  }
  return order.flatMap(item =>
    Array.isArray(item) ? item.filter(Boolean) : [item],
  );
}

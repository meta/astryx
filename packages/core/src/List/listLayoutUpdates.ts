// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file listLayoutUpdates.ts
 * @input A List's element and its `animatedLayout` handle, which carries the
 *   size-change module's calls (motion/animatedLayout.ts) and the list's row
 *   tracker (List/listLayoutTracker.ts)
 * @output `useListLayoutUpdates`, which has the handle's tracker report each
 *   row inserted, removed or moved between two renders, and
 *   `keepPresentation`, for a row that leaves the list
 * @position Internal. List calls it with its `animatedLayout` prop. The
 *   tracker comes with the handle, so a List given no handle loads none of it.
 *
 * SYNC: When modified, update List/List.tsx, List/ListItem.tsx and
 * List/listLayoutTracker.ts.
 */

import {useCallback, useRef, type RefObject} from 'react';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import type {AnimatedLayout, ListLayoutCalls} from '../motion/animatedLayout';
import {LIST_LAYOUT} from '../motion/listLayoutKey';
import {sharedWeakMap} from '../utils/sharedRealm';
import {keepStyles} from './listKeptStyles';
import type {ListLayoutMeasurement} from './listLayoutTracker';

/**
 * The rows each list reported for the commit in progress, the only rows that
 * can exit. A row that leaves keeps what it showed on screen for its exit
 * (`keepPresentation`) only when its list reported it.
 */
// Shared by every copy of Core: a package List and a swizzled ListItem (or the
// reverse) report and read the same rows.
const reportedRows = sharedWeakMap<Element, ReadonlySet<Element>>(
  'list/list-layout-updates/reported-rows',
  1,
);

/** Whether `row`'s list reported it for the commit in progress. */
export function isReportedRow(row: Element): boolean {
  const list = row.parentElement;
  return list != null && (reportedRows.get(list)?.has(row) ?? false);
}

/**
 * Records what the Web Animations running on `row` and its parts present (a
 * swipe's travel, on the compositor) as inline styles. A removed row is
 * detached from the document, which drops those animations. Its exit puts it
 * back and writes the record, so it shows what was on screen when it left.
 * ListItem calls it as React detaches the row, while the row is still in the
 * document. React also detaches the ref of a row that stays, when the ref
 * changes. So nothing stays written. Animations on pseudo-elements, or that
 * cannot write their values, are left alone.
 */
export function keepPresentation(row: HTMLElement): void {
  if (typeof row.getAnimations !== 'function') {
    return;
  }
  const parts = [row, ...row.querySelectorAll<HTMLElement | SVGElement>('*')];
  const before = parts.map(part => part.getAttribute('style'));
  // commitStyles is the only way to read what an animation presents. It
  // writes the values into the target's style, so each part gets its own
  // style back once the values are read.
  for (const animation of row.getAnimations({subtree: true})) {
    try {
      animation.commitStyles();
    } catch {
      // A pseudo-element's or an unrendered target's animation: nothing to
      // keep.
    }
  }
  // The parts' owners clean up after the row does, and may reset its style.
  // A swipe gives its row back its own translation. The record keeps it.
  const styled: (readonly [HTMLElement | SVGElement, string])[] = [];
  parts.forEach((part, index) => {
    if (part.style.length > 0) {
      styled.push([part, part.style.cssText]);
    }
    const style = before[index];
    if (part.getAttribute('style') !== style) {
      if (style == null) {
        part.removeAttribute('style');
      } else {
        // Through the CSSOM, which a strict Content Security Policy allows.
        part.style.cssText = style;
      }
    }
  });
  keepStyles(row, styled);
}

/**
 * The layout calls a handle carries, or null for a handle made without them.
 * A handle from an older copy of Core carries calls without a tracker; its
 * rows change at once.
 */
function layoutCallsOf(handle: AnimatedLayout): ListLayoutCalls | null {
  return (
    (handle as {readonly [LIST_LAYOUT]?: ListLayoutCalls})[LIST_LAYOUT] ?? null
  );
}

/**
 * Reports the list's row changes to `animatedLayout`. Returns the callback
 * that measures them, which LayoutChangeSnapshot calls before each commit.
 * Its layout effect plays them after the commit.
 */
export function useListLayoutUpdates(
  listRef: RefObject<HTMLElement | null>,
  animatedLayout: AnimatedLayout | undefined,
): () => void {
  const measuredRef = useRef<ListLayoutMeasurement | null>(null);
  const measure = useCallback(() => {
    measuredRef.current = null;
    const list = listRef.current;
    const calls = animatedLayout == null ? null : layoutCallsOf(animatedLayout);
    if (list == null || animatedLayout == null || calls?.tracker == null) {
      return;
    }
    const {tracker} = calls;
    const measured = tracker.measure(list, animatedLayout, calls);
    measuredRef.current = measured;
    reportedRows.set(list, measured.reported);
  }, [animatedLayout, listRef]);

  // Syncs with external systems. One is the shared size-change module's batch
  // for the handle's area, measured before this commit, which this plays. The
  // other is the rows reported for the commit, which a leaving row reads as
  // it unmounts, before this runs.
  useIsomorphicLayoutEffect(() => {
    const measured = measuredRef.current;
    measuredRef.current = null;
    const list = listRef.current;
    if (list != null) {
      reportedRows.delete(list);
    }
    const calls = animatedLayout == null ? null : layoutCallsOf(animatedLayout);
    if (
      measured == null ||
      list == null ||
      animatedLayout == null ||
      calls?.tracker == null
    ) {
      return;
    }
    calls.tracker.play(list, animatedLayout, calls, measured);
  });

  return measure;
}

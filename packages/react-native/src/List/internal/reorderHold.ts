// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/List/internal/reorderHold.ts
 * @input A List's rows (its children, or its data), their keys, and the swipes its rows report (ListRowGestureContext)
 * @output The rows to draw: the latest rows, except that while a row is mid-swipe on Android a change of the rows' key
 *   order (a reorder, a removal, an insertion) waits, and applies in the render after the last swipe ends
 * @position Private to the List group. Why: React Native's Fabric mounts a keyed reorder as remove + insert, also for
 *   rows that did not move, and Android's ViewGroup.removeViewInternal sends ACTION_CANCEL to a touch inside a removed
 *   view, so a reorder that commits while a finger drags a swipe row cancels that swipe (the row springs back; the rest
 *   of the touch goes nowhere). Holding the key order for the length of the swipe keeps the row's views in place.
 *   iOS keeps its order as given.
 *
 * While held, each row that is still in the data is drawn from its latest value (its content keeps updating), a row
 * that left the data keeps its last value, and a new row is not drawn yet. A swipe counts from the row's drag begin to
 * where it comes to rest (or fires): `begin()` returns the release. No per-frame JavaScript: one count per swipe.
 *
 * Positions during a hold. What an app reads stays the data's: in data mode `renderItem(item, index)` gets each row's
 * index in the current data (`indexOf`), not its place in the held order, so a handler built from the index (a full
 * swipe that fires `remove(index)` while the hold is still on) acts on that row. A row that left the data has no index:
 * it is drawn with its last index and marked retired (ListRowRetiredContext), and its swipe actions do not fire (the
 * index it would act on may now name another row). Layout stays the drawn order's: the row count (RowCountContext) and
 * each row's place for first/last styling (`useRowIndex()`) follow the rows on screen. Children mode needs nothing of
 * this: each child is the app's latest element, and the app bakes into it what its handlers use.
 */
import React from 'react';
import {isAndroid} from '../../platform/constants';

/** What a List gives its rows: a swipe that began (returns its end; calling it twice ends it once). */
export interface ListRowGestures {
  readonly begin: () => () => void;
}

/** The rows' swipe reporter, provided by List (null outside a List: a row reports nothing). */
export const ListRowGestureContext =
  React.createContext<ListRowGestures | null>(null);

/** True for a row drawn during a hold that is no longer in the data: its swipe actions do not fire. */
export const ListRowRetiredContext = React.createContext(false);

/** Android only: the platform that cancels a touch inside a removed view (see the file header). Read per render. */
export function holdsReorderDuringSwipe(): boolean {
  return isAndroid();
}

function sameKeys(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

/**
 * The rows a held render draws: the last drawn key order, each row from its latest value where it is still in `rows`
 * (`keys` are their keys), else its last drawn value. Null when the key order did not change (nothing to hold).
 */
export function heldRows<T>(
  rows: readonly T[],
  keys: readonly string[],
  shown: {rows: readonly T[]; keys: readonly string[]} | null,
): readonly T[] | null {
  if (shown === null || sameKeys(shown.keys, keys)) {
    return null;
  }
  const latest = new Map<string, T>();
  keys.forEach((key, index) => latest.set(key, rows[index] as T));
  return shown.rows.map((row, index) =>
    latest.has(shown.keys[index]!)
      ? (latest.get(shown.keys[index]!) as T)
      : row,
  );
}

export function useReorderHold<T>(
  rows: readonly T[],
  keyOf: (row: T, index: number) => string,
  isEnabled: boolean = holdsReorderDuringSwipe(),
): {
  rows: readonly T[];
  gestures: ListRowGestures;
  indexOf: ((key: string) => number | undefined) | null;
} {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const state = React.useRef<{
    active: number;
    pending: boolean;
    shown: {rows: readonly T[]; keys: readonly string[]} | null;
  }>({active: 0, pending: false, shown: null});
  const gestures = React.useMemo<ListRowGestures>(
    () => ({
      begin: () => {
        const s = state.current;
        s.active += 1;
        let ended = false;
        return () => {
          if (ended) {
            return;
          }
          ended = true;
          s.active -= 1;
          // The last swipe ended: the order the data asked for meanwhile is drawn now.
          if (s.active === 0 && s.pending) {
            s.pending = false;
            redraw();
          }
        };
      },
    }),
    [],
  );
  const s = state.current;
  const keys = rows.map((row, index) => keyOf(row, index));
  const held = isEnabled && s.active > 0 ? heldRows(rows, keys, s.shown) : null;
  const drawn = held ?? rows;
  const drawnKeys = held !== null && s.shown !== null ? s.shown.keys : keys;
  if (held !== null) {
    s.pending = true;
  }
  // During a hold: each key's index in the current data (undefined for a row that left it). Null otherwise, so the
  // List passes the caller's renderItem through unchanged (and its rows stay memoised) whenever nothing is held.
  let indexOf: ((key: string) => number | undefined) | null = null;
  if (held !== null) {
    const at = new Map<string, number>();
    keys.forEach((key, index) => at.set(key, index));
    indexOf = key => at.get(key);
  }
  React.useLayoutEffect(() => {
    // What this commit drew: the order a later held render keeps.
    state.current.shown = {rows: drawn, keys: drawnKeys};
  });
  return {rows: drawn, gestures, indexOf};
}

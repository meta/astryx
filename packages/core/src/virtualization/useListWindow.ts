// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useListWindow.ts
 * @input Canonical item keys, a minimum row height, a shared geometry source,
 *   the consumer's viewport and focus container refs, and optionally a reader
 *   of the mounted rows' heights
 * @output A React-tracked row and gap plan at measured heights, its segments,
 *   one retained focus island, and an anchor row that keeps its place when
 *   data or row heights change
 * @position The block-axis long-list windowing hook of the private module. A
 *   consumer decides admission and owns its DOM and diagnostics; this hook
 *   owns the window and the anchor, and the shared focus island
 *   (`useListFocusIsland`) keeps the focused row. It installs no observer.
 */
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import {useListFocusIsland, type ListWindowKey} from './useListFocusIsland';
import {
  calculateListWindow,
  createListWindowSegments,
  findSurvivingIndex,
  isPositiveFinite,
  type ListWindowPlan,
  type ListWindowSegment,
} from './listWindow';
import {createRowOffsets, type RowOffsets} from './rowOffsets';

export type {ListWindowKey} from './useListFocusIsland';

/** The minimum row height and viewport height to plan with before measuring. */
export interface ListWindowPitch {
  readonly rowHeight: number;
  readonly viewportHeight: number;
}

export interface ListWindowGeometry {
  /** Actual unobscured viewport height; sticky occlusion is accounted for once by the consumer. */
  viewportHeight: number;
  scrollTop: number;
  /** Native scroll content extent, including chrome after the list when measured. */
  scrollHeight?: number;
  /** Distance from the scroll origin to the first row, in the scrollTop space. */
  startOffset: number;
  isMeasured: boolean;
  /** Increments on each content or layout invalidation; a scroll keeps it. */
  revision?: number;
  /** Increments on each size, font, or outer class or style change. */
  layoutRevision?: number;
}

export interface ListWindowGeometrySource {
  subscribe: (onChange: () => void) => () => void;
  getSnapshot: () => ListWindowGeometry;
  getServerSnapshot: () => ListWindowGeometry;
}

export interface UseListWindowOptions {
  /** One canonical key per item, in order. */
  keys: ReadonlyArray<ListWindowKey>;
  /** The number of items; it equals the key count whenever the list windows. */
  rowCount: number;
  /** Undefined when the consumer has no valid pitch. */
  pitch: ListWindowPitch | undefined;
  /** Whether the consumer indexes its keys: a valid pitch and an admitted list. */
  isEligible: boolean;
  /** Whether the consumer windows now; eligible and not rejected. */
  canWindow: boolean;
  geometry: ListWindowGeometrySource;
  /** The scroll viewport; it takes focus when the focused item unmounts. */
  viewport: RefObject<HTMLElement | null>;
  /** Where item focus is noted when an item reports no focus target. */
  focusContainer: RefObject<HTMLElement | null>;
  /**
   * Reads the height of each mounted row in `focusContainer`, by row index.
   * Without it, every row keeps the minimum height.
   */
  readRowHeights?: (container: HTMLElement) => [index: number, size: number][];
}

export interface ListWindowResult {
  segments: ListWindowSegment[];
  plan: ListWindowPlan | null;
  isWindowed: boolean;
  snapshot: ListWindowGeometry;
  onItemFocus: (key: ListWindowKey, focusTarget?: HTMLElement) => void;
  /** The consumer invokes this only when focus genuinely leaves the item. */
  onItemBlur: () => void;
}

interface PendingAnchor {
  snapshot: ListWindowGeometry;
  to: number;
}
interface WindowTracking {
  source: ListWindowGeometrySource;
  snapshot: ListWindowGeometry;
  keys: ReadonlyArray<ListWindowKey>;
  pitch: ListWindowPitch;
  /** The holder is new on each change, because `offsets` changes in place. */
  heights: {readonly offsets: RowOffsets};
  geometry: ListWindowGeometry;
  pending: PendingAnchor | undefined;
}

/** A measured mean this far from the estimate, as a fraction, replaces it. */
const ESTIMATE_TOLERANCE = 0.1;
/** A row that moves by less, in CSS pixels, keeps its stored height. */
const HEIGHT_TOLERANCE = 0.05;
/** A shorter scroll correction, in CSS pixels, is not worth a scroll write. */
const SCROLL_TOLERANCE = 0.5;
const EMPTY_GEOMETRY: ListWindowGeometry = Object.freeze({
  viewportHeight: 0,
  scrollTop: 0,
  startOffset: 0,
  isMeasured: false,
});
const getEmptyGeometry = () => EMPTY_GEOMETRY;
const subscribeToNothing = () => () => {};

function scrollViewport(node: HTMLElement, scrollTop: number) {
  node.scrollTop = scrollTop;
}

/** The heights and scroll position that keep the anchor key where it was. */
function reanchor(
  last: WindowTracking,
  keys: ReadonlyArray<ListWindowKey>,
  keyIndices: ReadonlyMap<ListWindowKey, number>,
  pitch: ListWindowPitch,
  {scrollTop, startOffset}: ListWindowGeometry,
): {offsets: RowOffsets; scrollTop: number} {
  const previous = last.heights.offsets;
  const isSameHeight = last.pitch.rowHeight === pitch.rowHeight;
  const offsets = createRowOffsets(
    keys.length,
    isSameHeight ? previous.estimate : pitch.rowHeight,
  );
  if (isSameHeight) {
    for (const [oldIndex, size] of previous.sizes) {
      const index = keyIndices.get(last.keys[oldIndex]);
      if (index !== undefined) {
        offsets.set(index, size);
      }
    }
  }
  const top = scrollTop - startOffset;
  // Leading content does not scale with the rows.
  if (top < 0) {
    return {offsets, scrollTop};
  }
  const first = previous.indexAt(top);
  const index = findSurvivingIndex(last.keys, keyIndices, first);
  if (index === undefined) {
    return {offsets, scrollTop: startOffset};
  }
  const start = previous.offset(first);
  const fraction = Math.min(
    1,
    (top - start) / (previous.offset(first + 1) - start),
  );
  const next = offsets.offset(index);
  return {
    offsets,
    scrollTop:
      startOffset + next + fraction * (offsets.offset(index + 1) - next),
  };
}

/**
 * Stores the mounted rows' heights in `heights` and returns the scroll
 * position that keeps a visible row in place, or undefined when no height
 * changed. `lastStartOffset` is the start of the rows before the change,
 * because a header can change height together with them.
 */
function measureRows(
  rows: [index: number, size: number][],
  offsets: RowOffsets,
  rowCount: number,
  rowHeight: number,
  {scrollTop, startOffset, viewportHeight}: ListWindowGeometry,
  lastStartOffset: number,
): {offsets: RowOffsets; scrollTop: number} | undefined {
  const changed = rows.filter(
    ([index, size]) =>
      size > 0 &&
      index < rowCount &&
      Math.abs((offsets.sizes.get(index) ?? -1) - size) > HEIGHT_TOLERANCE,
  );
  if (changed.length === 0) {
    return undefined;
  }
  const top = scrollTop - lastStartOffset;
  const bottom = top + viewportHeight;
  const first = offsets.indexAt(Math.max(0, top));
  // The first visible row that was already on screen keeps its place.
  const known = rows.find(
    ([index]) =>
      index >= first &&
      offsets.sizes.has(index) &&
      offsets.offset(index) < bottom,
  );
  const anchor = known?.[0] ?? first;
  // Unmeasured rows at the end of the list stay at the end.
  const isAtEnd =
    known === undefined && top > 0 && bottom >= offsets.offset(rowCount) - 1;
  const before = offsets.offset(anchor);
  const beforeSize = offsets.offset(anchor + 1) - before;
  // When most measured rows change together, as after a text-size or column
  // width change, the heights kept for unmounted rows are stale too.
  const changedCount = changed.filter(([index]) =>
    offsets.sizes.has(index),
  ).length;
  const isStale = changedCount > 2 && changedCount * 2 > rows.length;
  const next = isStale ? createRowOffsets(rowCount, offsets.estimate) : offsets;
  for (const [index, size] of isStale ? rows : changed) {
    next.set(index, size);
  }
  const mean = Math.max(rowHeight, next.mean() ?? rowHeight);
  if (Math.abs(mean - next.estimate) > next.estimate * ESTIMATE_TOLERANCE) {
    next.estimate = mean;
  }
  if (isAtEnd) {
    return {
      offsets: next,
      scrollTop: startOffset + next.offset(rowCount) - viewportHeight,
    };
  }
  if (top <= 0) {
    return {offsets: next, scrollTop};
  }
  // An anchor that starts above the viewport keeps the fraction scrolled past.
  const after = next.offset(anchor);
  const past = Math.min(beforeSize, Math.max(0, top - before));
  const growth = next.offset(anchor + 1) - after - beforeSize;
  return {
    offsets: next,
    scrollTop:
      scrollTop +
      (startOffset - lastStartOffset) +
      (after - before) +
      (past / beforeSize) * growth,
  };
}

export function useListWindow({
  keys,
  rowCount,
  pitch,
  isEligible,
  canWindow,
  geometry,
  viewport,
  focusContainer,
  readRowHeights,
}: UseListWindowOptions): ListWindowResult {
  const snapshot = useSyncExternalStore(
    canWindow ? geometry.subscribe : subscribeToNothing,
    canWindow ? geometry.getSnapshot : getEmptyGeometry,
    canWindow ? geometry.getServerSnapshot : getEmptyGeometry,
  );
  const [tracking, setTracking] = useState<WindowTracking | undefined>();
  const lastStartOffsetRef = useRef<number | undefined>(undefined);

  // This is the only full-data pass owned here, and never runs on a scroll snapshot.
  const keyIndices = useMemo(() => {
    const indices = new Map<ListWindowKey, number>();
    if (isEligible) {
      for (let index = 0; index < keys.length; index++) {
        indices.set(keys[index], index);
      }
    }
    return indices;
  }, [keys, isEligible]);
  const {focusIndex, onItemFocus, onItemBlur} = useListFocusIsland({
    keyIndices,
    isActive: canWindow,
    viewport,
    focusContainer,
  });
  const hasCurrentMeasurement =
    snapshot.isMeasured &&
    isPositiveFinite(snapshot.viewportHeight) &&
    Number.isFinite(snapshot.scrollTop) &&
    Number.isFinite(snapshot.startOffset) &&
    snapshot.startOffset >= 0;
  const effectiveGeometry = hasCurrentMeasurement
    ? snapshot
    : tracking != null && tracking.pitch === pitch
      ? tracking.geometry
      : {
          viewportHeight: pitch?.viewportHeight ?? 0,
          scrollTop: 0,
          startOffset: 0,
          isMeasured: false,
        };
  const pending = tracking?.pending;
  const isAwaitingAnchor =
    tracking?.source === geometry &&
    pending !== undefined &&
    pending.snapshot.scrollTop === snapshot.scrollTop &&
    (pending.to !== snapshot.scrollTop || pending.snapshot === snapshot);
  const awaitedScroll = isAwaitingAnchor ? pending.to : undefined;
  let heights = tracking?.heights;
  let anchorScroll: number | undefined;
  if (canWindow && pitch) {
    if (tracking === undefined || heights === undefined) {
      heights = {offsets: createRowOffsets(rowCount, pitch.rowHeight)};
    } else if (
      tracking.keys !== keys ||
      tracking.pitch.rowHeight !== pitch.rowHeight
    ) {
      const anchored = reanchor(tracking, keys, keyIndices, pitch, {
        ...effectiveGeometry,
        scrollTop: awaitedScroll ?? effectiveGeometry.scrollTop,
      });
      heights = {offsets: anchored.offsets};
      anchorScroll = anchored.scrollTop;
    }
  }
  const pendingScroll = anchorScroll ?? awaitedScroll;
  const resolvedScroll = pendingScroll ?? effectiveGeometry.scrollTop;
  const plan =
    canWindow && pitch && heights
      ? calculateListWindow({
          rowCount,
          rowHeight: pitch.rowHeight,
          offsets: heights.offsets,
          viewportHeight: effectiveGeometry.viewportHeight,
          scrollTop: resolvedScroll,
          scrollHeight: effectiveGeometry.scrollHeight,
          startOffset: effectiveGeometry.startOffset,
          isMeasured: effectiveGeometry.isMeasured,
          focusIndex,
        })
      : null;
  const isWindowed = plan !== null;
  const start = plan?.start ?? 0;
  const end = plan?.end ?? rowCount;
  // The last window affects rendering, so it lives in state.
  // Immutable inputs limit this update to one extra render.
  if (plan !== null && pitch !== undefined && heights !== undefined) {
    if (
      tracking === undefined ||
      tracking.source !== geometry ||
      tracking.snapshot !== snapshot ||
      tracking.keys !== keys ||
      tracking.pitch !== pitch
    ) {
      setTracking({
        source: geometry,
        snapshot,
        keys,
        pitch,
        heights,
        geometry: {...effectiveGeometry, scrollTop: resolvedScroll},
        pending:
          anchorScroll !== undefined
            ? {snapshot, to: anchorScroll}
            : isAwaitingAnchor
              ? pending
              : undefined,
      });
    }
  } else if (tracking !== undefined) {
    setTracking(undefined);
  }
  // Range snapshots within the same mounted interval retain the exact segment array.
  const segments = useMemo<ListWindowSegment[]>(() => {
    if (!isWindowed || heights === undefined) {
      return rowCount === 0 ? [] : [{type: 'rows', start: 0, end: rowCount}];
    }
    return createListWindowSegments(
      rowCount,
      heights.offsets.offset,
      start,
      end,
      focusIndex,
    );
  }, [isWindowed, start, end, rowCount, heights, focusIndex]);

  // Syncs the viewport scroll position and the stored row heights with the
  // committed rows. It runs before paint, so a wrong estimate never shows.
  useIsomorphicLayoutEffect(() => {
    if (!isWindowed || !pitch || !heights) {
      return;
    }
    const area = viewport.current;
    let scrollTop = resolvedScroll;
    if (pendingScroll !== undefined && area) {
      if (Math.abs(area.scrollTop - pendingScroll) > SCROLL_TOLERANCE) {
        scrollViewport(area, pendingScroll);
      }
      // The browser clamps to the real extent.
      scrollTop = area.scrollTop;
    }
    const container = focusContainer.current;
    const {startOffset} = effectiveGeometry;
    const lastStartOffset = lastStartOffsetRef.current ?? startOffset;
    lastStartOffsetRef.current = hasCurrentMeasurement
      ? startOffset
      : undefined;
    const measured =
      hasCurrentMeasurement && container && readRowHeights
        ? measureRows(
            readRowHeights(container),
            heights.offsets,
            rowCount,
            pitch.rowHeight,
            {...effectiveGeometry, scrollTop},
            lastStartOffset,
          )
        : undefined;
    const to = measured?.scrollTop ?? scrollTop;
    const isMoved = Math.abs(to - resolvedScroll) > SCROLL_TOLERANCE;
    if (measured === undefined && !isMoved) {
      return;
    }
    setTracking({
      source: geometry,
      snapshot,
      keys,
      pitch,
      heights: measured === undefined ? heights : {offsets: measured.offsets},
      geometry: {...effectiveGeometry, scrollTop: to},
      pending:
        isMoved || pendingScroll !== undefined ? {snapshot, to} : undefined,
    });
  });

  return {segments, plan, isWindowed, snapshot, onItemFocus, onItemBlur};
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file seriesHighlight.ts
 * @input Legend highlight sources, the items that target series, and each
 *   series' paint role
 * @output The series highlight store, the target it resolves, the paint order
 *   of a series layer, the hook through which WebGL marks copy a group's
 *   emphasis to their canvases, and the context through which Chart shares
 *   the store
 * @position Package-internal; Chart and its series layer read it, the legend
 *   reports input to it, and webgl.ts installs the overlay hook
 *
 * Chart holds one store. A source names a legend item, not series, so the
 * target follows the item when a render changes its series. A source whose
 * item no longer shows decides nothing, and ends at that render's commit.
 */

'use client';

import {createSharedContext} from '@astryxdesign/core/internal/shared-context';
import {chartsSlot} from './sharedSlot';

/** An input that sets the highlight while it is active. */
export type HighlightSourceKind = 'hover' | 'focus';

/** One active source: its kind, the legend item it targets, its start order. */
export interface HighlightSource {
  readonly kind: HighlightSourceKind;
  readonly item: string;
  readonly started: number;
}

/** A legend item that targets series: its key and its series' identities. */
export interface HighlightItem {
  readonly key: string;
  readonly series: readonly string[];
}

export interface SeriesHighlightStore {
  subscribe(listener: () => void): () => void;
  /** The active sources, oldest start first. The array changes on each change. */
  getSources(): readonly HighlightSource[];
  /**
   * Starts the source of `kind` on `item`, as the newest source. A source of
   * the same kind on the same item changes nothing.
   */
  start(kind: HighlightSourceKind, item: string): void;
  /** Ends the source of `kind`, if it is active. */
  end(kind: HighlightSourceKind): void;
  /**
   * Ends every source whose item is not in `items`; with null, every source.
   * A source whose item leaves the legend ends, so the item's return does
   * not bring it back.
   */
  retain(items: ReadonlySet<string> | null): void;
  /** Ends every source. */
  endAll(): void;
}

const NO_SOURCES: readonly HighlightSource[] = [];

export function createSeriesHighlightStore(): SeriesHighlightStore {
  let sources = NO_SOURCES;
  let started = 0;
  const listeners = new Set<() => void>();
  const commit = (next: readonly HighlightSource[]) => {
    if (next === sources) {
      return;
    }
    sources = next.length === 0 ? NO_SOURCES : next;
    for (const listener of listeners) {
      listener();
    }
  };
  const without = (keep: (source: HighlightSource) => boolean) => {
    const next = sources.filter(keep);
    return next.length === sources.length ? sources : next;
  };
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSources: () => sources,
    start(kind, item) {
      const current = sources.find(source => source.kind === kind);
      if (current?.item === item) {
        return;
      }
      started += 1;
      commit([
        ...sources.filter(source => source.kind !== kind),
        {kind, item, started},
      ]);
    },
    end(kind) {
      commit(without(source => source.kind !== kind));
    },
    retain(items) {
      commit(items ? without(source => items.has(source.item)) : NO_SOURCES);
    },
    endAll() {
      commit(NO_SOURCES);
    },
  };
}

/**
 * The series the newest source decides, among sources whose item `items`
 * still shows; null when no such source is active.
 */
export function resolveHighlightTarget(
  sources: readonly HighlightSource[],
  items: readonly HighlightItem[],
): ReadonlySet<string> | null {
  for (let i = sources.length - 1; i >= 0; i--) {
    const item = items.find(candidate => candidate.key === sources[i].item);
    if (item) {
      return new Set(item.series);
    }
  }
  return null;
}

/**
 * How a series paints in the series layer:
 * - `primary`: a data series drawn in the SVG;
 * - `overlay`: a data series drawn on its own canvas over the SVG;
 * - `linked`: a utility mark that follows a series;
 * - `free`: a utility mark that follows no series.
 */
export type SeriesPaintRole = 'primary' | 'overlay' | 'linked' | 'free';

export interface SeriesPaintEntry {
  readonly uid: string;
  readonly role: SeriesPaintRole;
}

/**
 * The order in which the SVG series layer paints its groups, bottom first.
 * With no target it is the base order. With a target, the target's SVG
 * series move above every other group, in base order among themselves, and a
 * free utility mark that painted above one of them moves with them, so it
 * stays above it. Overlay series draw on their canvases, which rise instead,
 * so their SVG groups never rise. The result depends only on the base order and the
 * target, never on an earlier target.
 */
export function seriesPaintOrder(
  entries: readonly SeriesPaintEntry[],
  target: ReadonlySet<string> | null,
): string[] {
  const inTarget = (entry: SeriesPaintEntry) =>
    entry.role === 'primary' && target != null && target.has(entry.uid);
  const lowestTarget = entries.findIndex(inTarget);
  if (lowestTarget < 0) {
    return entries.map(entry => entry.uid);
  }
  const rest: string[] = [];
  const raised: string[] = [];
  entries.forEach((entry, index) => {
    const rises =
      inTarget(entry) || (entry.role === 'free' && index > lowestTarget);
    (rises ? raised : rest).push(entry.uid);
  });
  return [...rest, ...raised];
}

/** The overlay side of the highlight, which WebGL marks install. */
export interface OverlayCanvasHook {
  /**
   * Copies a series group's emphasis to the overlay canvases it holds and
   * returns them. Undefined until a WebGL mark mounts its first canvas, so a
   * chart with no overlay canvas runs none of that code.
   */
  sync: ((group: Element) => readonly Element[]) | undefined;
  /** Every mounted series group, so a canvas finds the group that holds it. */
  readonly groups: WeakSet<Element>;
}

/** The installed overlay hook, shared by every copy of the package. */
export const overlayCanvasHook = chartsSlot(
  'overlay-canvas-emphasis',
  1,
  (): OverlayCanvasHook => ({sync: undefined, groups: new WeakSet()}),
  (value): value is OverlayCanvasHook =>
    typeof value === 'object' &&
    value !== null &&
    'sync' in value &&
    'groups' in value,
);

/** What Chart shares with its legend: the store and the targeting items. */
export interface ChartSeriesHighlightValue {
  readonly store: SeriesHighlightStore;
  /** The items that target series, or null where the highlight does not apply. */
  readonly items: readonly HighlightItem[] | null;
}

/** Chart's series highlight. Package-private. */
export const ChartSeriesHighlightContext =
  createSharedContext<ChartSeriesHighlightValue | null>(
    'ChartSeriesHighlightContext',
    1,
    null,
  );
ChartSeriesHighlightContext.displayName = 'ChartSeriesHighlightContext';

/**
 * True only around the legend Chart renders from its `legend` prop, so that
 * legend alone reports input; a ChartLegend a caller renders inside Chart
 * stays a plain list. Package-private.
 */
export const ChartBuiltInLegendContext = createSharedContext<boolean>(
  'ChartBuiltInLegendContext',
  1,
  false,
);
ChartBuiltInLegendContext.displayName = 'ChartBuiltInLegendContext';

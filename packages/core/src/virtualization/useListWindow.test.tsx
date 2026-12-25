// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useListWindow.test.tsx
 * @input The shared list-windowing hook with a scripted geometry source
 * @output Window, anchor and focus-island assertions that hold for any
 *   consumer, not only Table
 * @position Colocated tests for the private list-windowing hook
 */
import {describe, expect, it} from 'vitest';
import {act, renderHook} from '@testing-library/react';
import {createRowMeasurer} from './rowMeasurement';
import {
  useListWindow,
  type ListWindowGeometry,
  type ListWindowGeometrySource,
  type ListWindowPitch,
} from './useListWindow';
import type {ListWindowSegment} from './listWindow';

function createGeometry(initial: ListWindowGeometry) {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const source: ListWindowGeometrySource = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
  };
  return {
    source,
    publish(next: Partial<ListWindowGeometry>) {
      snapshot = {...snapshot, ...next};
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

const PITCH: ListWindowPitch = Object.freeze({
  rowHeight: 20,
  viewportHeight: 200,
});

function keysOf(count: number, from = 0): number[] {
  return Array.from({length: count}, (_, index) => from + index);
}

function renderList(keys: number[], geometry: ListWindowGeometrySource) {
  const viewport = {current: document.createElement('div')};
  const focusContainer = {current: document.createElement('div')};
  return renderHook(
    ({items}: {items: number[]}) =>
      useListWindow({
        keys: items,
        rowCount: items.length,
        pitch: PITCH,
        isEligible: true,
        canWindow: true,
        geometry,
        viewport,
        focusContainer,
      }),
    {initialProps: {items: keys}},
  );
}

describe('useListWindow', () => {
  it('mounts only the visible rows plus four per side in a 10k list', () => {
    const geometry = createGeometry({
      viewportHeight: 200,
      scrollTop: 20 * 5000,
      startOffset: 0,
      isMeasured: true,
    });
    const {result} = renderList(keysOf(10_000), geometry.source);
    expect(result.current.isWindowed).toBe(true);
    expect(result.current.plan).toMatchObject({start: 4996, end: 5014});
    expect(result.current.segments).toEqual([
      {type: 'gap', start: 0, end: 4996, height: 4996 * 20},
      {type: 'rows', start: 4996, end: 5014},
      {type: 'gap', start: 5014, end: 10_000, height: 4986 * 20},
    ]);
  });

  it('keeps one focused row mounted after it scrolls out of the window', () => {
    const geometry = createGeometry({
      viewportHeight: 200,
      scrollTop: 0,
      startOffset: 0,
      isMeasured: true,
    });
    const {result} = renderList(keysOf(1000), geometry.source);
    act(() => result.current.onItemFocus(2));
    act(() => geometry.publish({scrollTop: 20 * 500}));
    expect(result.current.segments).toContainEqual({
      type: 'rows',
      start: 2,
      end: 3,
    });
    act(() => result.current.onItemBlur());
    expect(result.current.segments).not.toContainEqual({
      type: 'rows',
      start: 2,
      end: 3,
    });
  });

  it('keeps the first visible key in place when rows are inserted above it', () => {
    const geometry = createGeometry({
      viewportHeight: 200,
      scrollTop: 20 * 100 + 7,
      startOffset: 0,
      isMeasured: true,
    });
    const {result, rerender} = renderList(keysOf(1000), geometry.source);
    expect(result.current.plan?.firstVisibleIndex).toBe(100);
    // Ten new keys before the old first key move it ten rows down.
    rerender({items: [...keysOf(10, -10), ...keysOf(1000)]});
    expect(result.current.plan?.firstVisibleIndex).toBe(110);
    expect(result.current.plan?.offset).toBe(7);
  });

  it('renders every row and subscribes to nothing when it may not window', () => {
    let subscriptions = 0;
    const geometry = createGeometry({
      viewportHeight: 200,
      scrollTop: 0,
      startOffset: 0,
      isMeasured: true,
    });
    const counting: ListWindowGeometrySource = {
      ...geometry.source,
      subscribe(listener) {
        subscriptions++;
        return geometry.source.subscribe(listener);
      },
    };
    const viewport = {current: null};
    const {result} = renderHook(() =>
      useListWindow({
        keys: keysOf(50),
        rowCount: 50,
        pitch: PITCH,
        isEligible: true,
        canWindow: false,
        geometry: counting,
        viewport,
        focusContainer: viewport,
      }),
    );
    expect(result.current.isWindowed).toBe(false);
    expect(result.current.segments).toEqual([
      {type: 'rows', start: 0, end: 50},
    ]);
    expect(subscriptions).toBe(0);
  });

  describe('with measured rows', () => {
    // A list whose DOM the test simulates: it lays the mounted rows out at
    // `sizes`, and clamps scrollTop to the resulting extent, as a browser does.
    function renderMeasured(sizes: Map<number, number>, initialKeys: number[]) {
      let segments: ListWindowSegment[] = [];
      let scrollTop = 0;
      let startOffset = 0;
      const sizeOf = (key: number) => sizes.get(key) ?? 20;
      let keys = initialKeys;
      const extent = () =>
        segments.reduce(
          (total, segment) =>
            total +
            (segment.type === 'gap'
              ? segment.height
              : keys
                  .slice(segment.start, segment.end)
                  .reduce((sum, key) => sum + sizeOf(key), 0)),
          0,
        );
      const viewport = document.createElement('div');
      Object.defineProperty(viewport, 'scrollTop', {
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = Math.max(0, Math.min(value, extent() - 200));
        },
      });
      const container = document.createElement('div');
      const geometry = createGeometry({
        viewportHeight: 200,
        scrollTop: 0,
        startOffset: 0,
        isMeasured: true,
      });
      const hook = renderHook(
        ({items}: {items: number[]}) => {
          const result = useListWindow({
            keys: items,
            rowCount: items.length,
            pitch: PITCH,
            isEligible: true,
            canWindow: true,
            geometry: geometry.source,
            viewport: {current: viewport},
            focusContainer: {current: container},
            rowMeasurer: createRowMeasurer((_, isWanted) => {
              const rows: [number, number][] = [];
              for (const segment of segments) {
                if (segment.type === 'rows') {
                  for (let i = segment.start; i < segment.end; i++) {
                    if (isWanted(i)) {
                      rows.push([i, sizeOf(items[i])]);
                    }
                  }
                }
              }
              return rows;
            }),
          });
          segments = result.segments;
          return result;
        },
        {initialProps: {items: initialKeys}},
      );
      return {
        ...hook,
        setItems(items: number[]) {
          keys = items;
          hook.rerender({items});
        },
        scrollTo(top: number) {
          viewport.scrollTop = top;
          act(() => geometry.publish({scrollTop}));
        },
        relayout(start = startOffset) {
          startOffset = start;
          act(() => geometry.publish({startOffset, revision: Math.random()}));
        },
        /** The distance from the viewport's top edge to a mounted row. */
        topOf(key: number) {
          let top = startOffset - scrollTop;
          for (const segment of segments) {
            if (segment.type === 'gap') {
              top += segment.height;
              continue;
            }
            for (let i = segment.start; i < segment.end; i++) {
              if (keys[i] === key) {
                return top;
              }
              top += sizeOf(keys[i]);
            }
          }
          return undefined;
        },
        position: () => scrollTop,
        mountedCount: () =>
          segments.reduce(
            (count, segment) =>
              count +
              (segment.type === 'rows' ? segment.end - segment.start : 0),
            0,
          ),
      };
    }
    const mixed = new Map(
      keysOf(1000).map(key => [key, key % 3 === 0 ? 90 : 20 + (key % 7) * 5]),
    );

    it('moves each visible row by exactly the scrolled distance, both ways', () => {
      const list = renderMeasured(mixed, keysOf(1000));
      list.scrollTo(4000);
      for (const step of [30, 75, 150, -40, -120, -150, -150]) {
        const key = keysOf(1000).find(
          candidate => (list.topOf(candidate) ?? -1) >= 0,
        ) as number;
        const before = list.topOf(key) as number;
        const target = list.topOf(key + 1) as number;
        list.scrollTo(
          // The simulated viewport's own position, moved by one step.
          list.position() + step,
        );
        expect(list.topOf(key)).toBeCloseTo(before - step, 3);
        expect(list.topOf(key + 1)).toBeCloseTo(target - step, 3);
        expect(list.mountedCount()).toBeLessThanOrEqual(20);
      }
    });

    it('keeps the anchor row in place when a mounted row above it grows', () => {
      const sizes = new Map(mixed);
      const list = renderMeasured(sizes, keysOf(1000));
      list.scrollTo(4000);
      const key = keysOf(1000).find(
        candidate => (list.topOf(candidate) ?? -1) >= 0,
      ) as number;
      const before = list.topOf(key) as number;
      sizes.set(key - 2, 300);
      list.relayout();
      expect(list.topOf(key)).toBeCloseTo(before, 3);
    });

    it('keeps the anchor row in place when the header changes height with the rows', () => {
      const sizes = new Map(mixed);
      const list = renderMeasured(sizes, keysOf(1000));
      list.relayout(72);
      list.scrollTo(4000);
      const key = keysOf(1000).find(
        candidate => (list.topOf(candidate) ?? -1) >= 0,
      ) as number;
      const before = list.topOf(key) as number;
      sizes.set(key - 2, 300);
      list.relayout(36);
      expect(list.topOf(key)).toBeCloseTo(before, 3);
    });

    it('keeps measured heights by key when rows are inserted above', () => {
      const list = renderMeasured(mixed, keysOf(1000));
      list.scrollTo(4000);
      const key = keysOf(1000).find(
        candidate => (list.topOf(candidate) ?? -1) >= 0,
      ) as number;
      const before = list.topOf(key) as number;
      list.setItems([...keysOf(10, -10), ...keysOf(1000)]);
      expect(list.topOf(key)).toBeCloseTo(before, 3);
    });

    it('reaches the last row and stays at the end while rows there measure', () => {
      const list = renderMeasured(mixed, keysOf(1000));
      list.scrollTo(1e9);
      const last = list.topOf(999) as number;
      expect(last + (mixed.get(999) as number)).toBeCloseTo(200, 3);
      list.setItems(keysOf(5));
      expect(list.topOf(0)).toBeCloseTo(-(90 + 25 + 30 + 90 + 40 - 200), 3);
    });
  });
});

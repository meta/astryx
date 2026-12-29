// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableWindow.test.tsx
 * @input Private shared-geometry controller with a fake geometry source
 * @output Bounded range, focus-island, anchor and lifecycle tests
 * @position Colocated Table virtualization controller coverage
 */
import {describe, it, expect, vi} from 'vitest';
import {act, renderHook} from '@testing-library/react';
import {Profiler, StrictMode, useMemo, type RefObject} from 'react';
import {useTableRowsVirtualization} from './useTableRowsVirtualization';
import {
  useTableWindow,
  type TableWindowGeometry,
  type TableWindowGeometrySource,
} from './useTableWindow';
import type {ListWindowSegment} from '../../../virtualization/listWindow';

interface Item extends Record<string, unknown> {
  id: string;
  label: string;
}
const data: Item[] = Array.from({length: 100}, (_, i) => ({
  id: `row-${i}`,
  label: `Item ${i}`,
}));
const keys = data.map(item => item.id);
const seed: TableWindowGeometry = Object.freeze({
  viewportHeight: 0,
  scrollTop: 0,
  startOffset: 0,
  isMeasured: false,
});
function source(initial: TableWindowGeometry = seed) {
  let current = initial;
  const listeners = new Set<() => void>();
  const store: TableWindowGeometrySource = {
    subscribe: vi.fn((listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    getSnapshot: () => current,
    getServerSnapshot: () => seed,
  };
  return {
    store,
    listeners,
    publish(next: TableWindowGeometry) {
      current = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}
const nullRef = <E,>(): RefObject<E | null> => ({current: null});
function mounted(segments: ListWindowSegment[]) {
  return segments.flatMap(segment =>
    segment.type === 'rows'
      ? Array.from(
          {length: segment.end - segment.start},
          (_, i) => segment.start + i,
        )
      : [],
  );
}
describe('private Table shared-geometry controller', () => {
  it.each(['pointer', 'keyboard'] as const)(
    'follows %s input in the viewport own document on row removal',
    modality => {
      const iframe = document.createElement('iframe');
      document.body.append(iframe);
      const doc = iframe.contentDocument as Document;
      const viewport = doc.createElement('div');
      const table = doc.createElement('table');
      const body = doc.createElement('tbody');
      const row = doc.createElement('tr');
      const cell = doc.createElement('td');
      const control = doc.createElement('button');
      cell.append(control);
      row.append(cell);
      body.append(row);
      table.append(body);
      viewport.append(table);
      doc.body.append(viewport);
      const refs = {
        viewport: {current: viewport},
        body: {current: body},
      };
      const geometry = source();
      const view = renderHook(
        ({items, rowKeys}) =>
          useTableWindow({
            capability: useTableRowsVirtualization({
              rowHeight: 20,
              initialViewportHeight: 100,
            }),
            data: items,
            keys: rowKeys,
            isAdmitted: true,
            ...refs,
            geometry: geometry.store,
          }),
        {initialProps: {items: data, rowKeys: keys}},
      );
      const focus = vi.spyOn(viewport, 'focus');
      const win = doc.defaultView as typeof window;
      doc.dispatchEvent(
        modality === 'pointer'
          ? new win.Event('pointerdown', {bubbles: true})
          : new win.KeyboardEvent('keydown', {key: 'Tab', bubbles: true}),
      );
      control.focus();
      act(() => view.result.current.onRowFocus('row-80', control));
      control.remove();
      view.rerender({
        items: data.filter(item => item.id !== 'row-80'),
        rowKeys: keys.filter(key => key !== 'row-80'),
      });
      expect(doc.activeElement).toBe(viewport);
      expect(focus).toHaveBeenCalledWith(
        modality === 'pointer'
          ? {preventScroll: true, focusVisible: false}
          : {preventScroll: true},
      );
      viewport.blur();
      view.unmount();
      iframe.remove();
    },
  );
  it('subscribes once, publishes bounded ranges and preserves no-op segment identity', () => {
    const geometry = source();
    const viewport = nullRef<HTMLDivElement>();
    const body = nullRef<HTMLTableSectionElement>();
    const {result, rerender, unmount} = renderHook(() => {
      const capability = useTableRowsVirtualization({
        rowHeight: 20,
        initialViewportHeight: 100,
      });
      return useTableWindow({
        capability,
        data,
        keys,
        isAdmitted: true,
        viewport,
        body,
        geometry: geometry.store,
      });
    });
    expect(mounted(result.current.segments)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    act(() =>
      geometry.publish({
        viewportHeight: 100,
        scrollTop: 210,
        startOffset: 0,
        isMeasured: true,
      }),
    );
    expect(mounted(result.current.segments)).toEqual(
      Array.from({length: 14}, (_, i) => i + 6),
    );
    const segments = result.current.segments;
    act(() =>
      geometry.publish({
        viewportHeight: 100,
        scrollTop: 211,
        startOffset: 0,
        isMeasured: true,
      }),
    );
    expect(result.current.segments).toBe(segments);
    rerender();
    expect(result.current.segments).toBe(segments);
    expect(geometry.store.subscribe).toHaveBeenCalledTimes(1);
    act(() => geometry.publish(seed));
    expect(result.current.segments).toBe(segments);
    unmount();
    expect(geometry.listeners.size).toBe(0);
  });
  it('retains one canonical focused row and releases it on genuine departure', () => {
    const geometry = source({
      viewportHeight: 100,
      scrollTop: 400,
      startOffset: 0,
      isMeasured: true,
    });
    const refs = {
      viewport: nullRef<HTMLDivElement>(),
      body: nullRef<HTMLTableSectionElement>(),
    };
    const {result} = renderHook(() =>
      useTableWindow({
        capability: useTableRowsVirtualization({
          rowHeight: 20,
          initialViewportHeight: 100,
        }),
        data,
        keys,
        isAdmitted: true,
        ...refs,
        geometry: geometry.store,
      }),
    );
    act(() => result.current.onRowFocus('row-80'));
    expect(mounted(result.current.segments)).toEqual([
      ...Array.from({length: 13}, (_, i) => i + 16),
      80,
    ]);
    act(() => result.current.onRowFocus('row-90'));
    expect(mounted(result.current.segments).filter(i => i >= 80)).toEqual([90]);
    act(() => result.current.onRowBlur());
    expect(mounted(result.current.segments)).toEqual(
      Array.from({length: 13}, (_, i) => i + 16),
    );
  });
  it('reconciles first-visible keys on changed data without a per-scroll data scan', () => {
    const geometry = source({
      viewportHeight: 100,
      scrollTop: 210,
      startOffset: 0,
      isMeasured: true,
    });
    const refs = {
      viewport: nullRef<HTMLDivElement>(),
      body: nullRef<HTMLTableSectionElement>(),
    };
    const {result, rerender} = renderHook(
      ({items, rowKeys}) =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data: items,
          keys: rowKeys,
          isAdmitted: true,
          ...refs,
          geometry: geometry.store,
        }),
      {initialProps: {items: data, rowKeys: keys}},
    );
    const inserted = {
      items: [{id: 'new', label: 'New'}, ...data],
      rowKeys: ['new', ...keys],
    };
    rerender(inserted);
    expect(mounted(result.current.segments)).toEqual(
      Array.from({length: 14}, (_, i) => i + 7),
    );
    const anchored = result.current.segments;
    rerender(inserted);
    expect(result.current.segments).toBe(anchored);
    act(() =>
      geometry.publish({
        viewportHeight: 100,
        scrollTop: 230,
        startOffset: 0,
        isMeasured: true,
      }),
    );
    expect(result.current.segments).toBe(anchored);
  });
  it.each([false, true])(
    'keeps a reordered anchor through viewport handoff and releases it after acknowledgement (StrictMode: %s)',
    isStrict => {
      const measured: TableWindowGeometry = Object.freeze({
        viewportHeight: 100,
        scrollTop: 210,
        startOffset: 0,
        isMeasured: true,
      });
      const geometry = source(measured);
      const firstViewport = document.createElement('div');
      const nextViewport = document.createElement('div');
      firstViewport.scrollTop = measured.scrollTop;
      const refs = {
        viewport: {current: firstViewport},
        body: nullRef<HTMLTableSectionElement>(),
      };
      const onCommit = vi.fn();
      const {result, rerender, unmount} = renderHook(
        ({items, rowKeys}) =>
          useTableWindow({
            capability: useTableRowsVirtualization({
              rowHeight: 20,
              initialViewportHeight: 100,
            }),
            data: items,
            keys: rowKeys,
            isAdmitted: true,
            ...refs,
            geometry: geometry.store,
          }),
        {
          initialProps: {items: data, rowKeys: keys},
          wrapper: ({children}) => {
            const content = (
              <Profiler id="window" onRender={onCommit}>
                {children}
              </Profiler>
            );
            return isStrict ? <StrictMode>{content}</StrictMode> : content;
          },
        },
      );
      // Move the first-visible key to index 30, retaining its half-row offset.
      const items = data.filter(item => item.id !== 'row-10');
      items.splice(30, 0, data[10]);
      const reordered = {items, rowKeys: items.map(item => item.id)};
      rerender(reordered);
      expect(firstViewport.scrollTop).toBe(610);
      expect(mounted(result.current.segments)).toEqual(
        Array.from({length: 14}, (_, index) => index + 26),
      );
      const anchored = result.current.segments;
      // A DOM resource handoff must not choose a different rendered range while
      // the parent geometry source still holds the pre-anchor snapshot.
      refs.viewport.current = nextViewport;
      for (let index = 0; index < 3; index++) {
        onCommit.mockClear();
        rerender(reordered);
        expect(result.current.segments).toBe(anchored);
        expect(onCommit).toHaveBeenCalledTimes(1);
      }
      expect(nextViewport.scrollTop).toBe(610);
      act(() => geometry.publish(Object.freeze({...measured, scrollTop: 610})));
      expect(result.current.segments).toBe(anchored);
      // Once acknowledged, an actual user scroll back to the original coordinate
      // is not mistaken for the old pending anchor.
      act(() => geometry.publish(Object.freeze({...measured})));
      expect(mounted(result.current.segments)).toEqual(
        Array.from({length: 14}, (_, index) => index + 6),
      );
      expect(geometry.listeners.size).toBe(1);
      unmount();
      expect(geometry.listeners.size).toBe(0);
    },
  );
  it('keeps the latest key and fraction through successive pitch changes, removal and lost measurement without following appended rows', () => {
    const measured: TableWindowGeometry = Object.freeze({
      viewportHeight: 100,
      scrollTop: 250,
      startOffset: 40,
      isMeasured: true,
    });
    const geometry = source(measured);
    const viewport = document.createElement('div');
    viewport.scrollTop = measured.scrollTop;
    const refs = {
      viewport: {current: viewport},
      body: nullRef<HTMLTableSectionElement>(),
    };
    const {result, rerender, unmount} = renderHook(
      ({items, rowKeys, rowHeight}) =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight,
            initialViewportHeight: 100,
          }),
          data: items,
          keys: rowKeys,
          isAdmitted: true,
          ...refs,
          geometry: geometry.store,
        }),
      {
        initialProps: {items: data, rowKeys: keys, rowHeight: 20},
        wrapper: StrictMode,
      },
    );
    const items = data.filter(item => item.id !== 'row-10');
    items.splice(30, 0, data[10]);
    const reordered = {
      items,
      rowKeys: items.map(item => item.id),
      rowHeight: 20,
    };
    rerender(reordered);
    expect(viewport.scrollTop).toBe(650);
    // The next data/config commit precedes the geometry acknowledgement.
    rerender({...reordered, rowHeight: 40});
    expect(viewport.scrollTop).toBe(1260);
    const remaining = items.filter(item => item.id !== 'row-10');
    const removed = {
      items: remaining,
      rowKeys: remaining.map(item => item.id),
      rowHeight: 40,
    };
    rerender(removed);
    expect(viewport.scrollTop).toBe(1260);
    expect(removed.rowKeys[30]).toBe('row-31');
    expect(mounted(result.current.segments)).toEqual(
      Array.from({length: 11}, (_, index) => index + 26),
    );
    act(() => geometry.publish(Object.freeze({...measured, scrollTop: 1260})));
    const anchored = result.current.segments;
    act(() => geometry.publish(seed));
    expect(result.current.segments).toBe(anchored);
    const appended = [...remaining, {id: 'appended', label: 'Appended'}];
    rerender({
      items: appended,
      rowKeys: appended.map(item => item.id),
      rowHeight: 40,
    });
    expect(viewport.scrollTop).toBe(1260);
    expect(mounted(result.current.segments)).toEqual(mounted(anchored));
    unmount();
    expect(geometry.listeners.size).toBe(0);
  });
  it('replaces a pending anchor when data reverts to the original scroll coordinate before acknowledgement', () => {
    const measured: TableWindowGeometry = Object.freeze({
      viewportHeight: 100,
      scrollTop: 210,
      startOffset: 0,
      isMeasured: true,
    });
    const geometry = source(measured);
    const viewport = document.createElement('div');
    viewport.scrollTop = measured.scrollTop;
    const refs = {
      viewport: {current: viewport},
      body: nullRef<HTMLTableSectionElement>(),
    };
    const original = {items: data, rowKeys: keys};
    const {result, rerender, unmount} = renderHook(
      ({items, rowKeys}) =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data: items,
          keys: rowKeys,
          isAdmitted: true,
          ...refs,
          geometry: geometry.store,
        }),
      {initialProps: original, wrapper: StrictMode},
    );
    const items = data.filter(item => item.id !== 'row-10');
    items.splice(30, 0, data[10]);
    rerender({items, rowKeys: items.map(item => item.id)});
    expect(viewport.scrollTop).toBe(610);
    rerender(original);
    expect(viewport.scrollTop).toBe(210);
    expect(mounted(result.current.segments)).toEqual(
      Array.from({length: 14}, (_, index) => index + 6),
    );
    act(() => geometry.publish(Object.freeze({...measured})));
    act(() => geometry.publish(Object.freeze({...measured, scrollTop: 610})));
    expect(mounted(result.current.segments)).toEqual(
      Array.from({length: 14}, (_, index) => index + 26),
    );
    unmount();
    expect(geometry.listeners.size).toBe(0);
  });
  it('preserves the visible anchor when a batch is appended below trailing loading content', () => {
    const items = data.slice(0, 40);
    const geometry = source(
      Object.freeze({
        viewportHeight: 400,
        scrollTop: 1935,
        startOffset: 38,
        isMeasured: true,
        scrollHeight: 2335,
      }),
    );
    const viewport = document.createElement('div');
    viewport.scrollTop = 1935;
    const {result, rerender} = renderHook(
      ({items}) => {
        const keys = useMemo(() => items.map(item => item.id), [items]);
        return useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 56,
            initialViewportHeight: 400,
          }),
          data: items,
          keys,
          isAdmitted: true,
          viewport: {current: viewport},
          body: nullRef<HTMLTableSectionElement>(),
          geometry: geometry.store,
        });
      },
      {initialProps: {items}},
    );
    const before = mounted(result.current.segments);
    rerender({items: data.slice(0, 60)});
    expect(viewport.scrollTop).toBe(1935);
    expect(mounted(result.current.segments).slice(0, before.length)).toEqual(
      before,
    );
  });
  it('does not attach geometry subscriptions for rejected admission or invalid sizes', () => {
    const geometry = source();
    const refs = {
      viewport: nullRef<HTMLDivElement>(),
      body: nullRef<HTMLTableSectionElement>(),
    };
    const {result} = renderHook(() =>
      useTableWindow({
        capability: useTableRowsVirtualization({
          rowHeight: 0,
          initialViewportHeight: 100,
        }),
        data,
        keys,
        isAdmitted: false,
        ...refs,
        geometry: geometry.store,
      }),
    );
    expect(result.current.isWindowed).toBe(false);
    expect(mounted(result.current.segments)).toHaveLength(100);
    expect(geometry.store.subscribe).not.toHaveBeenCalled();
  });
  it('bounds identity work to changed keys at both 1k and 100k, never per scroll', () => {
    for (const count of [1000, 100000]) {
      const items = Array.from({length: count}, (_, index) => ({
        id: `key-${index}`,
        label: `Label ${index}`,
      }));
      let reads = 0;
      const rowKeys = new Proxy(
        items.map(item => item.id),
        {
          // eslint-disable-next-line @typescript-eslint/promise-function-async -- Proxy property access is synchronous even when its value is unknown
          get(target, property, receiver): unknown {
            if (typeof property === 'string' && /^\d+$/.test(property)) {
              reads++;
            }
            return Reflect.get(target, property, receiver);
          },
        },
      );
      const geometry = source({
        viewportHeight: 100,
        scrollTop: 0,
        startOffset: 0,
        isMeasured: true,
      });
      const refs = {
        viewport: nullRef<HTMLDivElement>(),
        body: nullRef<HTMLTableSectionElement>(),
      };
      const {result, unmount} = renderHook(() =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data: items,
          keys: rowKeys,
          isAdmitted: true,
          ...refs,
          geometry: geometry.store,
        }),
      );
      expect(reads).toBe(count);
      reads = 0;
      for (const scrollTop of [10, 400, 1000, 2000]) {
        act(() =>
          geometry.publish({
            viewportHeight: 100,
            scrollTop,
            startOffset: 0,
            isMeasured: true,
          }),
        );
      }
      expect(reads).toBe(0);
      expect(mounted(result.current.segments).length).toBeLessThanOrEqual(14);
      unmount();
      expect(geometry.listeners.size).toBe(0);
    }
  });
  it('returns removed detached focus to the viewport, restores temporary focusability, and never steals a successor', () => {
    const viewport = document.createElement('div');
    viewport.setAttribute('role', 'group');
    viewport.setAttribute('aria-label', 'Rows');
    document.body.append(viewport);
    const successor = document.createElement('button');
    document.body.append(successor);
    const geometry = source();
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    const focusedRow = document.createElement('tr');
    const cell = document.createElement('td');
    const control = document.createElement('button');
    cell.append(control);
    focusedRow.append(cell);
    body.append(focusedRow);
    table.append(body);
    viewport.append(table);
    const refs = {
      viewport: {current: viewport},
      body: {current: body},
    };
    const {result, rerender, unmount} = renderHook(
      ({items, rowKeys}) =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data: items,
          keys: rowKeys,
          isAdmitted: true,
          ...refs,
          geometry: geometry.store,
        }),
      {initialProps: {items: data, rowKeys: keys}},
    );
    control.focus();
    act(() => result.current.onRowFocus('row-80'));
    control.remove();
    rerender({
      items: data.filter(item => item.id !== 'row-80'),
      rowKeys: keys.filter(key => key !== 'row-80'),
    });
    expect(document.activeElement).toBe(viewport);
    expect(viewport).toHaveAttribute('tabindex', '-1');
    rerender({items: data, rowKeys: keys});
    expect(mounted(result.current.segments)).not.toContain(80);
    expect(document.activeElement).toBe(viewport);
    successor.focus();
    expect(viewport).not.toHaveAttribute('tabindex');
    cell.append(control);
    control.focus();
    act(() => result.current.onRowFocus('row-90'));
    successor.focus();
    control.remove();
    rerender({
      items: data.filter(item => item.id !== 'row-90'),
      rowKeys: keys.filter(key => key !== 'row-90'),
    });
    expect(document.activeElement).toBe(successor);
    expect(viewport).not.toHaveAttribute('tabindex');
    unmount();
    viewport.remove();
    successor.remove();
  });
  it('sizes a logical-position column from canvas text metrics without a layout read or DOM write', () => {
    const measureText = vi.fn((text: string) => ({width: text.length * 7}));
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return {font: '', measureText};
        }
      },
    );
    const viewport = document.createElement('div');
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    const number = document.createElement('span');
    number.textContent = '1';
    number.style.fontSize = '12px';
    number.style.fontFamily = 'monospace';
    cell.style.paddingLeft = '12px';
    cell.style.paddingRight = '12px';
    cell.append(number);
    row.append(cell);
    body.append(row);
    table.append(body);
    viewport.append(table);
    document.body.append(viewport);
    Object.defineProperty(viewport, 'clientHeight', {value: 100});
    vi.spyOn(body, 'getBoundingClientRect').mockImplementation(
      () => ({height: 2000}) as DOMRect,
    );
    vi.spyOn(row, 'getBoundingClientRect').mockImplementation(
      () => ({height: 20}) as DOMRect,
    );
    const numberRect = vi.spyOn(number, 'getBoundingClientRect');
    const cellWrites = vi.spyOn(cell, 'append');
    const positions = new Set([0]);
    const measured = {viewportHeight: 100, startOffset: 0, isMeasured: true};
    const geometry = source({
      ...measured,
      scrollTop: 0,
      revision: 1,
      layoutRevision: 1,
    });
    const {result, unmount} = renderHook(() =>
      useTableWindow({
        capability: useTableRowsVirtualization({
          rowHeight: 20,
          initialViewportHeight: 100,
        }),
        data,
        keys,
        isAdmitted: true,
        logicalPositionColumns: positions,
        viewport: {current: viewport},
        body: {current: body},
        geometry: geometry.store,
      }),
    );
    // '100' at 7px per digit, 24px of padding and 1px of slack.
    expect(result.current.logicalPositionWidths.get(0)).toBe(46);
    expect(measureText).toHaveBeenLastCalledWith('100');
    expect(numberRect).not.toHaveBeenCalled();
    expect(cellWrites).not.toHaveBeenCalled();
    const calls = measureText.mock.calls.length;
    const publish = (scrollTop: number, revision: number, layout: number) =>
      act(() =>
        geometry.publish({
          ...measured,
          scrollTop,
          revision,
          layoutRevision: layout,
        }),
      );
    // A scroll or a content change does not measure again; a layout change does.
    publish(4, 1, 1);
    publish(4, 2, 1);
    expect(measureText).toHaveBeenCalledTimes(calls);
    publish(4, 3, 2);
    expect(measureText.mock.calls.length).toBeGreaterThan(calls);
    unmount();
    viewport.remove();
    vi.unstubAllGlobals();
  });
  it('sizes a row-number column for a grown row count while columns window it out', () => {
    const measureText = vi.fn((text: string) => ({width: text.length * 7}));
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext() {
          return {font: '', measureText};
        }
      },
    );
    const viewport = document.createElement('div');
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    const row = document.createElement('tr');
    // A windowed row: cells carry full-table positions.
    const numberCell = document.createElement('td');
    numberCell.setAttribute('aria-colindex', '1');
    const number = document.createElement('span');
    number.textContent = '1';
    number.style.fontSize = '12px';
    number.style.fontFamily = 'monospace';
    numberCell.style.paddingLeft = '12px';
    numberCell.style.paddingRight = '12px';
    numberCell.append(number);
    const otherCell = document.createElement('td');
    otherCell.setAttribute('aria-colindex', '40');
    otherCell.textContent = 'x';
    row.append(numberCell, otherCell);
    body.append(row);
    table.append(body);
    viewport.append(table);
    document.body.append(viewport);
    Object.defineProperty(viewport, 'clientHeight', {value: 100});
    let rowCount = data.length;
    vi.spyOn(body, 'getBoundingClientRect').mockImplementation(
      () => ({height: rowCount * 20}) as DOMRect,
    );
    vi.spyOn(row, 'getBoundingClientRect').mockImplementation(
      () => ({height: 20}) as DOMRect,
    );
    const positions = new Set([0]);
    const geometry = source({
      viewportHeight: 100,
      startOffset: 0,
      isMeasured: true,
      scrollTop: 0,
      revision: 1,
      layoutRevision: 1,
    });
    const grown: Item[] = Array.from({length: 10000}, (_, i) => ({
      id: `g${i}`,
      label: `Item ${i}`,
    }));
    const {result, rerender, unmount} = renderHook(
      ({items}: {items: Item[]}) =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data: items,
          keys: useMemo(() => items.map(item => item.id), [items]),
          isAdmitted: true,
          logicalPositionColumns: positions,
          viewport: {current: viewport},
          body: {current: body},
          geometry: geometry.store,
        }),
      {initialProps: {items: data}},
    );
    // '100' at 7px per digit, 24px of padding and 1px of slack.
    expect(result.current.logicalPositionWidths.get(0)).toBe(46);
    // The row-number column scrolls out of the column window, then rows are
    // appended past 9,999.
    numberCell.remove();
    rowCount = grown.length;
    rerender({items: grown});
    // '10000' needs two more digits.
    expect(result.current.logicalPositionWidths.get(0)).toBe(60);
    unmount();
    viewport.remove();
    vi.unstubAllGlobals();
  });
  describe('measured row heights', () => {
    // Ten mounted rows whose heights the test sets, in a 100px viewport.
    function setup(heightOf: (index: number) => number, scale = 1) {
      let rowReads = 0;
      const viewport = document.createElement('div');
      const table = document.createElement('table');
      const body = document.createElement('tbody');
      const topOf = (index: number): number =>
        index === 0 ? 0 : topOf(index - 1) + heightOf(index - 1) * scale;
      for (let index = 0; index < 10; index++) {
        const row = document.createElement('tr');
        row.setAttribute('data-table-logical-index', String(index));
        row.getBoundingClientRect = () => {
          rowReads++;
          return {top: topOf(index)} as DOMRect;
        };
        body.append(row);
      }
      table.append(body);
      viewport.append(table);
      document.body.append(viewport);
      body.getBoundingClientRect = () =>
        ({height: topOf(10), bottom: topOf(10)}) as DOMRect;
      Object.defineProperty(body, 'offsetHeight', {
        configurable: true,
        get: () => Math.round(topOf(10) / scale),
      });
      const measured = {viewportHeight: 100, startOffset: 0, isMeasured: true};
      const geometry = source({
        ...measured,
        scrollTop: 0,
        revision: 1,
        layoutRevision: 1,
      });
      const hook = renderHook(() =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data,
          keys,
          isAdmitted: true,
          viewport: {current: viewport},
          body: {current: body},
          geometry: geometry.store,
        }),
      );
      return {
        ...hook,
        relayout: (revision: number, scrollTop = 0, layoutRevision = 1) =>
          act(() =>
            geometry.publish({
              ...measured,
              scrollTop,
              revision,
              layoutRevision,
            }),
          ),
        body,
        rowReads: () => rowReads,
        cleanup: () => {
          hook.unmount();
          viewport.remove();
        },
      };
    }
    function extent(
      segments: ListWindowSegment[],
      heightOf: (index: number) => number,
    ) {
      return segments.reduce((total, segment) => {
        let size = segment.type === 'gap' ? segment.height : 0;
        if (segment.type === 'rows') {
          for (let i = segment.start; i < segment.end; i++) {
            size += heightOf(i);
          }
        }
        return total + size;
      }, 0);
    }

    it('take the shared height as the estimate, and return to rowHeight when the rows do', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      let height = 40;
      const {result, relayout, cleanup} = setup(() => height);
      expect(result.current.isWindowed).toBe(true);
      expect(extent(result.current.segments, () => 40)).toBe(data.length * 40);
      height = 20;
      relayout(2);
      expect(extent(result.current.segments, () => 20)).toBe(data.length * 20);
      expect(warn).not.toHaveBeenCalled();
      cleanup();
      warn.mockRestore();
    });

    it('keep windowing with rows of unequal height', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const heightOf = (index: number) => (index % 2 === 0 ? 40 : 60);
      const {result, cleanup} = setup(heightOf);
      expect(result.current.isWindowed).toBe(true);
      expect(mounted(result.current.segments).length).toBeLessThan(15);
      // Ten rows at 40px and 60px, then 90 at their 50px mean.
      const gap = result.current.segments.at(-1);
      expect(gap).toMatchObject({type: 'gap', end: 100});
      expect(gap?.type === 'gap' && gap.start < 10).toBe(true);
      expect(extent(result.current.segments, heightOf)).toBe(500 + 90 * 50);
      expect(warn).not.toHaveBeenCalled();
      cleanup();
      warn.mockRestore();
    });

    it('are read for a new row or a new list height, not for a scroll or an unrelated change', () => {
      const {body, relayout, rowReads, cleanup} = setup(() => 20);
      let height = data.length * 20;
      Object.defineProperty(body, 'offsetHeight', {get: () => height});
      const readBody = vi.fn(() => ({height, bottom: 200}) as DOMRect);
      body.getBoundingClientRect = readBody;
      expect(rowReads()).toBe(10);
      // Row 9 enters the window.
      relayout(1, 4);
      expect(rowReads()).toBe(11);
      relayout(1, 8);
      relayout(2, 8);
      relayout(3, 8, 2);
      // Row 9 leaves the window.
      relayout(3, 0, 2);
      expect(rowReads()).toBe(11);
      expect(readBody).toHaveBeenCalledTimes(1);
      height += 30;
      relayout(4, 0, 2);
      expect(rowReads()).toBeGreaterThan(11);
      cleanup();
    });

    it('ignore the scale of an ancestor', () => {
      const {result, cleanup} = setup(() => 40, 0.5);
      expect(extent(result.current.segments, () => 40)).toBe(data.length * 40);
      cleanup();
    });
  });
  it('cleans the parent source subscription across StrictMode replay', () => {
    const geometry = source();
    const refs = {
      viewport: nullRef<HTMLDivElement>(),
      body: nullRef<HTMLTableSectionElement>(),
    };
    const {unmount} = renderHook(
      () =>
        useTableWindow({
          capability: useTableRowsVirtualization({
            rowHeight: 20,
            initialViewportHeight: 100,
          }),
          data,
          keys,
          isAdmitted: true,
          ...refs,
          geometry: geometry.store,
        }),
      {wrapper: StrictMode},
    );
    expect(geometry.listeners.size).toBe(1);
    unmount();
    expect(geometry.listeners.size).toBe(0);
  });
});

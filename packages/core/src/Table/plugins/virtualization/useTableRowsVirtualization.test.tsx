// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableRowsVirtualization.test.tsx
 * @input Public capability and actual Table
 * @output Capability identity, bounded pre-cell rendering, SSR and fallback tests
 * @position Colocated Table virtualization runtime coverage
 */
import {describe, it, expect, vi} from 'vitest';
import {act, cleanup, render, renderHook, screen} from '@testing-library/react';
import {renderToStaticMarkup} from 'react-dom/server';
import * as TableApi from '@astryxdesign/core/Table';
import {Table} from '../../Table';
import type {TableColumn} from '../../types';
import {publishScrollGeometry} from '../../../hooks/scrollGeometrySubscriptions';
import {useTableInfiniteScroll} from '../infiniteScroll/useTableInfiniteScroll';
import {useTableColumnsVirtualization} from './useTableColumnsVirtualization';
import {
  getTableVirtualizationConfig,
  useTableRowsVirtualization,
} from './useTableRowsVirtualization';

interface Item extends Record<string, unknown> {
  id: string;
  label: string;
}
const columns: TableColumn<Item>[] = [{key: 'label', header: 'Label'}];
const data: Item[] = Array.from({length: 100}, (_, i) => ({
  id: `row-${i}`,
  label: `Item ${i}`,
}));
function Fixture({
  items = data,
  rowHeight = 48,
  initialViewportHeight = 240,
  tableColumns = columns,
}: {
  items?: Item[];
  rowHeight?: number;
  initialViewportHeight?: number;
  tableColumns?: TableColumn<Item>[];
}) {
  const virtualization = useTableRowsVirtualization({
    rowHeight,
    initialViewportHeight,
  });
  return (
    <Table
      data={items}
      columns={tableColumns}
      idKey="id"
      virtualization={virtualization}
    />
  );
}

describe('Table virtualization capability', () => {
  it('exports only the row-specific virtualization hook name', () => {
    expect(typeof Reflect.get(TableApi, 'useTableRowsVirtualization')).toBe(
      'function',
    );
    expect('useTableVirtualization' in TableApi).toBe(false);
  });
  it('is immutable geometry intent with stable identity and no public payload or knobs', () => {
    const {result, rerender} = renderHook(
      ({rowHeight, initialViewportHeight}) =>
        useTableRowsVirtualization({rowHeight, initialViewportHeight}),
      {initialProps: {rowHeight: 48, initialViewportHeight: 240}},
    );
    const original = result.current;
    expect(Object.keys(original)).toEqual([]);
    expect(Object.isFrozen(original)).toBe(true);
    expect(Object.isFrozen(getTableVirtualizationConfig(original))).toBe(true);
    expect(getTableVirtualizationConfig(original)).toEqual({
      rowHeight: 48,
      initialViewportHeight: 240,
    });
    expect(
      getTableVirtualizationConfig({rowHeight: 48, initialViewportHeight: 240}),
    ).toBeUndefined();
    rerender({rowHeight: 48, initialViewportHeight: 240});
    expect(result.current).toBe(original);
    rerender({rowHeight: 50, initialViewportHeight: 240});
    expect(result.current).not.toBe(original);
  });
});

describe('actual Table virtualization', () => {
  it('plans before cell construction at 100k and keeps native rows plus truthful metadata', () => {
    const readCell = vi.fn();
    const items: Item[] = Array.from({length: 100000}, (_, i) => ({
      id: `id-${i}`,
      get label() {
        readCell(i);
        return `Value ${i}`;
      },
    }));
    const {container} = render(<Fixture items={items} />);
    const table = screen.getByRole('table');
    expect(table).toHaveAttribute('aria-rowcount', '100001');
    const bodyRows = Array.from(
      container.querySelectorAll('tbody > tr'),
    ).filter(row => row.getAttribute('aria-hidden') !== 'true');
    expect(bodyRows).toHaveLength(9);
    expect(bodyRows[0]).toHaveAttribute('aria-rowindex', '2');
    expect(bodyRows[8]).toHaveAttribute('aria-rowindex', '10');
    expect(readCell.mock.calls.every(([index]) => index < 9)).toBe(true);
    expect(readCell).toHaveBeenCalled();
    const gap = container.querySelector('tbody > tr[aria-hidden="true"]');
    expect(gap).not.toBeNull();
    expect(gap?.firstElementChild?.tagName).toBe('TD');
    expect(gap?.firstElementChild).toHaveAttribute('colspan', '1');
    expect(gap?.querySelector('button,input,a')).toBeNull();
    cleanup();
  });
  it('uses the same bounded server seed and first client output, never a full intermediate body', () => {
    const html = renderToStaticMarkup(<Fixture />);
    const server = document.createElement('div');
    server.innerHTML = html;
    const serverRows = Array.from(server.querySelectorAll('tbody > tr')).filter(
      row => row.getAttribute('aria-hidden') !== 'true',
    );
    expect(serverRows).toHaveLength(9);
    const {container} = render(<Fixture />);
    const clientRows = Array.from(
      container.querySelectorAll('tbody > tr'),
    ).filter(row => row.getAttribute('aria-hidden') !== 'true');
    expect(clientRows.map(row => row.getAttribute('aria-rowindex'))).toEqual(
      serverRows.map(row => row.getAttribute('aria-rowindex')),
    );
    cleanup();
  });
  it('seeds the first frame from initialViewportHeight, which sizes nothing', () => {
    const {container} = render(<Fixture initialViewportHeight={240} />);
    const bodyRows = Array.from(
      container.querySelectorAll('tbody > tr'),
    ).filter(row => row.getAttribute('aria-hidden') !== 'true');
    // ceil(240 / 48) rows plus four of overscan.
    expect(bodyRows).toHaveLength(9);
    // The scroll area takes its height from its parent, not from the prop.
    const viewport = screen.getByRole('table').closest('[role="group"]');
    expect(viewport).not.toBeNull();
    expect(viewport?.getAttribute('style') ?? '').not.toContain('240px');
    expect(getComputedStyle(viewport as Element).height).toContain('100%');
    cleanup();
  });
  it('takes its height from its parent: a sized parent windows, and a parent with no height renders every row', async () => {
    // jsdom has no layout, so the scroll area's measured sizes are set here.
    // A sized parent gives a 240px scroll area; a parent with no height makes
    // the scroll area as tall as its content.
    function measure(viewport: number) {
      const isArea = (el: Element) => el.matches('[role="group"]');
      const client = vi
        .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return isArea(this) ? viewport : 0;
        });
      const scroll = vi
        .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return isArea(this) ? Math.max(viewport, 101 * 48) : 0;
        });
      return () => {
        client.mockRestore();
        scroll.mockRestore();
      };
    }
    async function mountedRows(): Promise<number> {
      const {container} = render(<Fixture />);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
      const count = Array.from(container.querySelectorAll('tbody > tr')).filter(
        row => row.getAttribute('aria-hidden') !== 'true',
      ).length;
      cleanup();
      return count;
    }
    let restore = measure(240);
    expect(await mountedRows()).toBeLessThan(data.length);
    restore();
    restore = measure(101 * 48);
    expect(await mountedRows()).toBe(data.length);
    restore();
  });
  it('keeps the parent-sized scroll area when windowing falls back', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function FallsBack() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      // A caller's row offset is not windowed, so every row renders.
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          rowIndexStart={1}
        />
      );
    }
    const {container} = render(<FallsBack />);
    const bodyRows = Array.from(
      container.querySelectorAll('tbody > tr'),
    ).filter(row => row.getAttribute('aria-hidden') !== 'true');
    expect(bodyRows).toHaveLength(data.length);
    const viewport = screen.getByRole('table').closest('[role="group"]');
    expect(getComputedStyle(viewport as Element).height).toContain('100%');
    cleanup();
    // A Table never asked to window keeps its content height.
    render(<Table data={data} columns={columns} idKey="id" />);
    const plain = screen.getByRole('table').closest('[role="group"]');
    expect(getComputedStyle(plain as Element).height).not.toContain('100%');
    cleanup();
    warn.mockRestore();
  });
  it('keeps a content-sized scroll area for a columns capability alone, an invalid list and children mode', () => {
    function ColumnsOnly() {
      const virtualization = useTableColumnsVirtualization({
        initialViewportWidth: 400,
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
        />
      );
    }
    function InvalidList() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      // Two rows capabilities make an invalid list, which falls back.
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={[virtualization, virtualization]}
          textOverflow="wrap"
        />
      );
    }
    function Children() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      return (
        <Table virtualization={virtualization}>
          <tbody>
            <tr>
              <td>Only row</td>
            </tr>
          </tbody>
        </Table>
      );
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const Case of [ColumnsOnly, InvalidList, Children]) {
      render(<Case />);
      const region = screen.getByRole('table').closest('[role="group"]');
      expect(getComputedStyle(region as Element).height).not.toContain('100%');
      cleanup();
    }
    warn.mockRestore();
  });
  it('warns in development only when the parent gives no height', async () => {
    const message = "Every row is mounted because the Table's scroll area";
    function ColumnsOnly() {
      const virtualization = useTableColumnsVirtualization({
        initialViewportWidth: 400,
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
        />
      );
    }
    // The content box holds the table and, with loading, a Load more row.
    function WithLoadMore() {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      const loading = useTableInfiniteScroll<Item>({
        hasMore: true,
        isLoading: false,
        onLoadMore: async () => {},
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          plugins={{loading}}
        />
      );
    }
    // jsdom has no layout, so this models one. `area` is the scroll area's
    // height and `parts` the heights of what its content box holds, in CSS
    // pixels and possibly fractional. Like a browser, offsetHeight and
    // clientHeight round each box to whole pixels and ignore transforms, while
    // getBoundingClientRect is fractional and scaled by `scale`. `bar` is a
    // horizontal scrollbar's thickness, which sits outside clientHeight and
    // can be a fraction of a pixel under display scaling.
    const layout = {area: 0, parts: [0], scale: 1, isStretched: false, bar: 0};
    let reads = 0;
    const isArea = (el: Element | null) =>
      el?.matches('[role="group"]') === true;
    const partIndex = (el: HTMLElement) =>
      isArea(el.parentElement?.parentElement ?? null)
        ? Array.from(el.parentElement!.children).indexOf(el)
        : -1;
    const held = () => layout.parts.reduce((sum, part) => sum + part, 0);
    // A grid stretches the content box itself to a sized scroll area, as the
    // loading plugin's does.
    const contentBox = () =>
      layout.isStretched ? Math.max(layout.area, held()) : held();
    async function settle() {
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
    }
    async function warnings(
      area: number,
      parts: number[],
      {
        element = <Fixture />,
        scale = 1,
        isStretched = false,
        bar = 0,
        resizeTo,
      }: {
        element?: React.ReactElement;
        scale?: number;
        isStretched?: boolean;
        bar?: number;
        resizeTo?: number;
      } = {},
    ) {
      Object.assign(layout, {area, parts, scale, isStretched, bar});
      reads = 0;
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const client = vi
        .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return isArea(this) ? Math.round(layout.area) : 0;
        });
      const scroll = vi
        .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          return isArea(this) ? Math.round(Math.max(layout.area, held())) : 0;
        });
      const offset = vi
        .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
        .mockImplementation(function (this: HTMLElement) {
          if (isArea(this)) {
            return Math.round(layout.area + layout.bar);
          }
          if (isArea(this.parentElement)) {
            return Math.round(contentBox());
          }
          const index = partIndex(this);
          return index < 0 ? 0 : Math.round(layout.parts[index] ?? 0);
        });
      const rect = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
          const {scale: s} = layout;
          if (isArea(this)) {
            return new DOMRect(0, 0, 0, (layout.area + layout.bar) * s);
          }
          if (isArea(this.parentElement)) {
            return new DOMRect(0, 0, 0, contentBox() * s);
          }
          const index = partIndex(this);
          if (index < 0) {
            return new DOMRect(0, 0, 0, 0);
          }
          reads++;
          const top = layout.parts
            .slice(0, index)
            .reduce((sum, part) => sum + part, 0);
          return new DOMRect(0, top * s, 0, (layout.parts[index] ?? 0) * s);
        });
      render(element);
      await settle();
      if (resizeTo !== undefined) {
        // The parent changes height after mount.
        layout.area = resizeTo;
        const region = screen.getByRole('table').closest('[role="group"]');
        act(() => publishScrollGeometry(region as HTMLElement, true, true));
        await settle();
      }
      const calls = warn.mock.calls.filter(call =>
        String(call[0]).includes(message),
      ).length;
      cleanup();
      offset.mockRestore();
      rect.mockRestore();
      client.mockRestore();
      scroll.mockRestore();
      warn.mockRestore();
      return calls;
    }
    const allRows = 101 * 48;
    // A parent with no height: the scroll area is as tall as its content.
    expect(await warnings(allRows, [allRows])).toBe(1);
    // The same under a transform that halves every box.
    expect(await warnings(allRows, [allRows], {scale: 0.5})).toBe(1);
    // A sized parent with room for every row.
    expect(await warnings(6000, [allRows])).toBe(0);
    // A pixel of room, or a pixel too little, does not warn.
    expect(await warnings(allRows + 1, [allRows])).toBe(0);
    expect(await warnings(allRows, [allRows + 1])).toBe(0);
    // A table and a Load more row that each end past half a pixel round up
    // one by one, but the scroll area rounds their total once.
    const table = allRows - 0.25;
    const loadMore = 61.5;
    const withLoadMore = {element: <WithLoadMore />};
    expect(
      await warnings(table + loadMore, [table, loadMore], withLoadMore),
    ).toBe(1);
    expect(
      await warnings(table + loadMore + 1, [table, loadMore], withLoadMore),
    ).toBe(0);
    // A horizontal scrollbar 16px thick at a 1.5 display scale is 10.67 CSS
    // pixels, outside the scroll area's clientHeight.
    const bar = 16 / 1.5;
    expect(await warnings(table, [table], {bar})).toBe(1);
    expect(
      await warnings(table + loadMore + 1, [table, loadMore], {
        ...withLoadMore,
        bar,
        isStretched: true,
      }),
    ).toBe(0);
    // A sized parent with room, with the content box stretched to the scroll
    // area.
    expect(
      await warnings(6000, [allRows, loadMore], {
        ...withLoadMore,
        isStretched: true,
      }),
    ).toBe(0);
    // A sized parent with room that later loses its height.
    expect(await warnings(6000, [allRows], {resizeTo: allRows})).toBe(1);
    // A sized parent that holds every row but not the Load more row after
    // them.
    expect(await warnings(allRows, [allRows, loadMore], withLoadMore)).toBe(0);
    // A sized parent that holds a few rows.
    expect(await warnings(240, [allRows])).toBe(0);
    // No more rows than the first window mounts anyway.
    expect(
      await warnings(9 * 48, [9 * 48], {
        element: <Fixture items={data.slice(0, 8)} />,
      }),
    ).toBe(0);
    // A columns capability alone does not window rows.
    expect(await warnings(allRows, [allRows], {element: <ColumnsOnly />})).toBe(
      0,
    );
    // Production builds stay silent and read no layout.
    vi.stubEnv('NODE_ENV', 'production');
    expect(await warnings(allRows, [allRows])).toBe(0);
    expect(reads).toBe(0);
    vi.unstubAllEnvs();
  });
  it('falls back for an initialViewportHeight that is not a positive finite size', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const {container} = render(<Fixture initialViewportHeight={0} />);
    const bodyRows = Array.from(
      container.querySelectorAll('tbody > tr'),
    ).filter(row => row.getAttribute('aria-hidden') !== 'true');
    expect(bodyRows).toHaveLength(data.length);
    warn.mockRestore();
    cleanup();
  });
  it('keeps custom cells windowed and falls back before rendering duplicate identity', () => {
    const renderCell = vi.fn((item: Item) => <span>{item.label}</span>);
    const {container} = render(
      <Fixture tableColumns={[{key: 'label', header: 'Label', renderCell}]} />,
    );
    // Only the mounted rows render their custom cells.
    expect(renderCell.mock.calls.length).toBeLessThan(100);
    expect(
      container.querySelector('tbody > tr[aria-hidden="true"]'),
    ).not.toBeNull();
    cleanup();
    const duplicates = data.map(item => ({...item, id: 'same'}));
    const duplicateResult = render(<Fixture items={duplicates} />);
    expect(
      duplicateResult.container.querySelectorAll('tbody > tr'),
    ).toHaveLength(100);
    expect(
      duplicateResult.container.querySelector('table'),
    ).not.toHaveAttribute('aria-rowcount');
    cleanup();
  });
  it('keeps typed keys distinct from an idKey function and falls back for projected duplicates or null ids', () => {
    interface Loose extends Record<string, unknown> {
      id: unknown;
      label: string;
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function LooseTable({
      items,
      idKey,
    }: {
      items: Loose[];
      idKey: 'id' | ((item: Loose) => string | number);
    }) {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      return (
        <Table
          data={items}
          columns={[{key: 'label', header: 'Label'}]}
          idKey={idKey}
          virtualization={virtualization}
        />
      );
    }
    const rendered = (container: HTMLElement) =>
      container.querySelectorAll('tbody > tr:not([aria-hidden="true"])').length;
    const typed: Loose[] = data.map((item, index) => ({
      label: item.label,
      id: index === 1 ? '0' : index,
    }));
    // A function keeps 0 and '0' as different keys, so the table windows.
    const fromFunction = render(
      <LooseTable items={typed} idKey={item => item.id as string | number} />,
    );
    expect(rendered(fromFunction.container)).toBeLessThan(100);
    expect(fromFunction.container.querySelector('table')).toHaveAttribute(
      'aria-rowcount',
      '101',
    );
    cleanup();
    // A property name projects both to '0', a duplicate, so the table falls back.
    const fromProperty = render(<LooseTable items={typed} idKey="id" />);
    expect(rendered(fromProperty.container)).toBe(100);
    cleanup();
    const withNull = typed.map((item, index) =>
      index === 5 ? {...item, id: null} : {...item, id: `row-${index}`},
    );
    const fromNull = render(<LooseTable items={withNull} idKey="id" />);
    expect(rendered(fromNull.container)).toBe(100);
    cleanup();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('explicit unique valid row identity'),
    );
    warn.mockRestore();
  });
  it('windows when the capability is added after mount, and renders every row again when it is removed', () => {
    function Toggle({isOn}: {isOn: boolean}) {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={isOn ? virtualization : undefined}
        />
      );
    }
    const mountedRows = (container: HTMLElement) =>
      Array.from(container.querySelectorAll('tbody > tr')).filter(
        row => row.getAttribute('aria-hidden') !== 'true',
      );
    const {container, rerender} = render(<Toggle isOn={false} />);
    expect(mountedRows(container)).toHaveLength(100);
    rerender(<Toggle isOn />);
    expect(mountedRows(container)).toHaveLength(9);
    expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '101');
    rerender(<Toggle isOn={false} />);
    expect(mountedRows(container)).toHaveLength(100);
    cleanup();
  });

  it('keeps its mount, its window and its scroll position when isScrollable turns on or off', () => {
    function Toggle({isScrollable}: {isScrollable: boolean}) {
      const virtualization = useTableRowsVirtualization({
        rowHeight: 48,
        initialViewportHeight: 240,
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          virtualization={virtualization}
          isScrollable={isScrollable}
        />
      );
    }
    const windowRows = (container: HTMLElement) =>
      Array.from(container.querySelectorAll('tbody > tr'))
        .filter(row => row.getAttribute('aria-hidden') !== 'true')
        .map(row => row.getAttribute('aria-rowindex'));
    const {container, rerender} = render(<Toggle isScrollable={false} />);
    const table = screen.getByRole('table');
    const viewport = table.closest('[role="group"]');
    if (!(viewport instanceof HTMLElement)) {
      throw new Error('No scroll area');
    }
    viewport.scrollTop = 480;
    const rows = windowRows(container);
    for (const isScrollable of [true, false]) {
      rerender(<Toggle isScrollable={isScrollable} />);
      expect(screen.getByRole('table')).toBe(table);
      expect(table.closest('[role="group"]')).toBe(viewport);
      expect(viewport.scrollTop).toBe(480);
      expect(windowRows(container)).toEqual(rows);
    }
    cleanup();
  });

  it('preserves legacy full rendering and empty-state semantics', () => {
    const {container} = render(
      <Table data={data} columns={columns} idKey="id" />,
    );
    expect(container.querySelectorAll('tbody > tr')).toHaveLength(100);
    expect(container.querySelector('table')).not.toHaveAttribute(
      'aria-rowcount',
    );
    cleanup();
    const empty = render(<Fixture items={[]} />);
    expect(empty.container.querySelector('table')).not.toHaveAttribute(
      'aria-rowcount',
    );
    expect(
      empty.container.querySelector('tbody > tr[aria-hidden="true"]'),
    ).toBeNull();
    cleanup();
  });
});

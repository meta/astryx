// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableStickyColumns.test.tsx
 * @input useTableStickyColumns, Table, React testing utilities
 * @output Functional tests for the sticky-columns plugin
 * @position Test file; validates pinning, cumulative offsets, edges, no-op
 *
 * Note: `position: sticky` and the z-index/background are applied via StyleX
 * (compiled to classNames), which jsdom does not resolve to `element.style`.
 * The plugin sets the per-column *offset* (`insetInlineStart`/`insetInlineEnd`)
 * as an inline style, so these tests assert on those inline offsets — the
 * jsdom-visible, plugin-owned signal that a column is pinned and at what offset.
 */

import {createRef, useState} from 'react';
import {afterEach, describe, it, expect, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {Table} from '../../Table';
import {useTableStickyColumns} from './useTableStickyColumns';
import {useTableColumnResize} from '../columnResize/useTableColumnResize';
import {useTableRowIndex} from '../rowIndex/useTableRowIndex';
import {useTableColumnsVirtualization} from '../virtualization/useTableColumnsVirtualization';
import {pixel, proportional, resolveColumnFloorWidths} from '../../columnUtils';
import type {
  ScrollWrapperRenderProps,
  TableColumn,
  TablePlugin,
  TableRenderContext,
} from '../../types';
import type * as ColumnUtils from '../../columnUtils';

vi.mock('../../columnUtils', async importOriginal => {
  const actual = await importOriginal<typeof ColumnUtils>();
  return {
    ...actual,
    resolveColumnFloorWidths: vi.fn(actual.resolveColumnFloorWidths),
  };
});

// =============================================================================
// Test Data
// =============================================================================

interface Row extends Record<string, unknown> {
  id: string;
  name: string;
  email: string;
  team: string;
  status: string;
}

const data: Row[] = [
  {id: '1', name: 'Alice', email: 'a@x.com', team: 'DS', status: 'Active'},
  {id: '2', name: 'Bob', email: 'b@x.com', team: 'Plat', status: 'Away'},
];

const columns: TableColumn<Row>[] = [
  {key: 'name', header: 'Name', width: pixel(180)},
  {key: 'email', header: 'Email', width: pixel(220)},
  {key: 'team', header: 'Team', width: pixel(160)},
  {key: 'status', header: 'Status', width: pixel(140)},
];

function getHeader(name: string): HTMLElement {
  return screen.getByRole('columnheader', {name});
}

// =============================================================================
// Tests
// =============================================================================

describe('useTableStickyColumns', () => {
  it('resolves the column widths for the pinned offsets once per render, not once per cell', () => {
    function Harness({rows}: {rows: Row[]}) {
      const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
      return (
        <Table
          data={rows}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    const many = Array.from({length: 20}, (_, index) => ({
      ...data[index % 2],
      id: String(index + 1),
    }));
    const resolve = vi.mocked(resolveColumnFloorWidths);
    resolve.mockClear();
    const {unmount} = render(<Harness rows={data} />);
    const forTwoRows = resolve.mock.calls.length;
    unmount();
    resolve.mockClear();
    render(<Harness rows={many} />);
    // Twenty rows resolve the widths as often as two rows do.
    expect(resolve.mock.calls.length).toBe(forTwoRows);
    expect(getHeader('Name').style.insetInlineStart).toBe('0px');
  });

  it('pins a start column at inset-inline-start: 0', () => {
    function Harness() {
      const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    expect(getHeader('Name').style.insetInlineStart).toBe('0px');
  });

  it("adds a row-number column's windowed extra width to the pinned offsets after it", () => {
    function Harness() {
      const rowIndex = useTableRowIndex<Row>();
      const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{rowIndex, stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    // The number column comes first, so Name sits after its 48px floor plus
    // whatever extra width a windowed table gives it (none here).
    expect(getHeader('Name').getAttribute('style')).toContain(
      'calc(48px + var(--_table-logical-extra-0, 0px))',
    );
    expect(screen.getByRole('table').getAttribute('style') ?? '').not.toContain(
      '--_table-logical-extra',
    );
  });

  it('computes cumulative start offsets for contiguous pinned columns', () => {
    function Harness() {
      const sticky = useTableStickyColumns<Row>({
        startKeys: ['name', 'email'],
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    // name is first → offset 0; email follows → offset = name width (180px)
    expect(getHeader('Name').style.insetInlineStart).toBe('0px');
    expect(getHeader('Email').style.insetInlineStart).toBe('180px');
  });

  it('uses the width-less floor for cumulative pinned offsets', () => {
    const widthLessColumns: TableColumn<Row>[] = [
      {key: 'name', header: 'Name'},
      {key: 'email', header: 'Email'},
      {key: 'team', header: 'Team'},
    ];

    function Harness() {
      const sticky = useTableStickyColumns<Row>({
        startKeys: ['name', 'email'],
      });
      return (
        <Table
          data={data}
          columns={widthLessColumns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }

    render(<Harness />);
    expect(getHeader('Name').style.insetInlineStart).toBe('0px');
    expect(getHeader('Email').style.insetInlineStart).toBe('60px');
  });

  it('offsets a pinned column by the rendered width of a width-less neighbor', () => {
    // At overflow the table sits at its minimum width (3 × 120px here), so the
    // width-less Name column renders at 120px, not its own 60px floor.
    const mixedColumns: TableColumn<Row>[] = [
      {key: 'name', header: 'Name'},
      {key: 'email', header: 'Email', width: proportional(1)},
      {key: 'team', header: 'Team', width: proportional(1)},
    ];

    function Harness() {
      const sticky = useTableStickyColumns<Row>({
        startKeys: ['name', 'email'],
      });
      return (
        <Table
          data={data}
          columns={mixedColumns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }

    render(<Harness />);
    expect(getHeader('Name').style.insetInlineStart).toBe('0px');
    expect(getHeader('Email').style.insetInlineStart).toBe('120px');
  });

  it('pins an end column at inset-inline-end: 0', () => {
    function Harness() {
      const sticky = useTableStickyColumns<Row>({endKeys: ['status']});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    expect(getHeader('Status').style.insetInlineEnd).toBe('0px');
  });

  it('pins body cells, not just headers', () => {
    function Harness() {
      const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    const firstBodyCell = screen.getByText('Alice').closest('td');
    expect(firstBodyCell).not.toBeNull();
    expect(firstBodyCell!.style.insetInlineStart).toBe('0px');
  });

  it('leaves the scroll wrapper untouched in children mode', () => {
    let plugin: TablePlugin<Row> | undefined;
    function Capture() {
      plugin = useTableStickyColumns<Row>({
        startKeys: ['name'],
        endKeys: ['status'],
      });
      return null;
    }
    render(<Capture />);
    const wrapper: ScrollWrapperRenderProps = {htmlProps: {}, xstyle: []};
    const context: TableRenderContext = {
      mode: 'children',
      rowModel: 'flat',
      logicalRowCount: 0,
      headerRowCount: 1,
      viewport: createRef<HTMLDivElement>(),
    };
    expect(plugin?.transformScrollWrapper?.(wrapper, context)).toBe(wrapper);
    expect(
      plugin?.transformScrollWrapper?.(wrapper, {...context, mode: 'data'}),
    ).not.toBe(wrapper);
  });

  it('is a no-op with an empty config — no cell gets an offset', () => {
    function Harness() {
      const sticky = useTableStickyColumns<Row>({});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    for (const header of ['Name', 'Email', 'Team', 'Status']) {
      const th = getHeader(header);
      expect(th.style.insetInlineStart).toBe('');
      expect(th.style.insetInlineEnd).toBe('');
    }
  });

  it('only pins configured columns, leaving others unset', () => {
    function Harness() {
      const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={{stickyColumns: sticky}}
        />
      );
    }
    render(<Harness />);
    expect(getHeader('Name').style.insetInlineStart).toBe('0px');
    expect(getHeader('Team').style.insetInlineStart).toBe('');
    expect(getHeader('Team').style.insetInlineEnd).toBe('');
  });

  /**
   * Composition with the resize plugin. Both plugins contribute `position` to
   * the same header cell — resize appends `relative` for its handle's
   * containing block — so the pin has to survive either insertion order. The
   * plugin writes `position` inline for exactly that reason, which also makes
   * it the jsdom-visible signal.
   */
  describe('composition with the column-resize plugin', () => {
    /**
     * With the resize plugin mounted, each header cell also contains the
     * handle's own labelled element, so the cell's accessible name is no
     * longer just its header text. Address the cell by its column key.
     */
    function getHeaderCell(key: string): HTMLElement {
      const cell = document.querySelector<HTMLElement>(
        `th[data-column-key="${key}"]`,
      );
      if (!cell) {
        throw new Error(`header cell not found: ${key}`);
      }
      return cell;
    }

    function StickyResizeHarness({
      resizeFirst,
    }: {
      resizeFirst: boolean;
    }): React.ReactElement {
      const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
      const resize = useTableColumnResize<Row>({
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={data}
          columns={columns}
          idKey="id"
          plugins={
            resizeFirst
              ? {resize, stickyColumns: sticky}
              : {stickyColumns: sticky, resize}
          }
        />
      );
    }

    it('keeps a pinned column sticky with resize declared first', () => {
      render(<StickyResizeHarness resizeFirst={true} />);
      expect(getHeaderCell('name').style.position).toBe('sticky');
      expect(getHeaderCell('name').style.insetInlineStart).toBe('0px');
    });

    it('keeps a pinned column sticky with sticky declared first', () => {
      render(<StickyResizeHarness resizeFirst={false} />);
      expect(getHeaderCell('name').style.position).toBe('sticky');
      expect(getHeaderCell('name').style.insetInlineStart).toBe('0px');
    });

    it('leaves unpinned columns to the resize plugin', () => {
      render(<StickyResizeHarness resizeFirst={true} />);
      // Only pinned cells get an inline position; the rest keep whatever the
      // resize plugin's own styles give them.
      expect(getHeaderCell('team').style.position).toBe('');
    });
  });

  describe('the scroll container attaches once', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it.each([true, false])(
      'keeps one attach across renders with column resize composed (resize first: %s)',
      resizeFirst => {
        let observers = 0;
        vi.stubGlobal(
          'ResizeObserver',
          class {
            constructor() {
              observers += 1;
            }
            observe() {}
            unobserve() {}
            disconnect() {}
          },
        );
        function Harness({tick}: {tick: number}) {
          const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
          const resize = useTableColumnResize<Row>({
            columns: columns as TableColumn<Record<string, unknown>>[],
          });
          return (
            <Table
              data={data}
              columns={columns}
              idKey="id"
              aria-describedby={`tick-${tick}`}
              plugins={
                resizeFirst
                  ? {resize, stickyColumns: sticky}
                  : {stickyColumns: sticky, resize}
              }
            />
          );
        }
        const {rerender} = render(<Harness tick={0} />);
        const attached = observers;
        rerender(<Harness tick={1} />);
        rerender(<Harness tick={2} />);
        rerender(<Harness tick={3} />);
        // Three plain re-renders: no plugin's scroll container re-attaches.
        expect(observers).toBe(attached);
      },
    );

    it('measures the shadows in each commit after a commit mounts a new table in the same scroll container', () => {
      const observed = new Set<Element>();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe(target: Element) {
            observed.add(target);
          }
          unobserve(target: Element) {
            observed.delete(target);
          }
          disconnect() {
            observed.clear();
          }
        },
      );
      const reads = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get');
      function Harness({
        isWindowed,
        tick,
      }: {
        isWindowed: boolean;
        tick: number;
      }) {
        const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
        const windowing = useTableColumnsVirtualization({
          initialViewportWidth: 500,
        });
        return (
          <Table
            data={data}
            columns={columns}
            idKey="id"
            aria-describedby={`tick-${tick}`}
            plugins={{stickyColumns: sticky}}
            virtualization={isWindowed ? windowing : undefined}
          />
        );
      }
      const {container, rerender} = render(
        <Harness isWindowed={false} tick={0} />,
      );
      const wrapper = container.querySelector('.astryx-table-scroll-wrapper');
      const first = container.querySelector('table');
      expect(first != null && observed.has(first)).toBe(true);
      reads.mockClear();
      rerender(<Harness isWindowed={false} tick={1} />);
      // A commit with the same table reads no layout.
      expect(reads).not.toHaveBeenCalled();

      rerender(<Harness isWindowed tick={2} />);
      const second = container.querySelector('table');
      // Windowing mounts a new table in the same scroll container.
      expect(container.querySelector('.astryx-table-scroll-wrapper')).toBe(
        wrapper,
      );
      expect(second).not.toBe(first);
      expect(reads).toHaveBeenCalled();
      reads.mockClear();
      rerender(<Harness isWindowed tick={3} />);
      // The new table is not observed, so each commit measures again.
      expect(second != null && observed.has(second)).toBe(false);
      expect(reads).toHaveBeenCalled();
    });

    it('measures the shadows at the resize notification when a component below the owner mounts a new table', () => {
      const callbacks: ((entries: ResizeObserverEntry[]) => void)[] = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: (entries: ResizeObserverEntry[]) => void) {
            callbacks.push(callback);
          }
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const reads = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get');
      let setWindowed: (isWindowed: boolean) => void = () => {};
      function WindowedTable({
        sticky,
      }: {
        sticky: ReturnType<typeof useTableStickyColumns<Row>>;
      }) {
        const [isWindowed, setIsWindowed] = useState(false);
        setWindowed = setIsWindowed;
        const windowing = useTableColumnsVirtualization({
          initialViewportWidth: 500,
        });
        return (
          <Table
            data={data}
            columns={columns}
            idKey="id"
            plugins={{stickyColumns: sticky}}
            virtualization={isWindowed ? windowing : undefined}
          />
        );
      }
      function Owner() {
        const sticky = useTableStickyColumns<Row>({startKeys: ['name']});
        return <WindowedTable sticky={sticky} />;
      }
      const {container} = render(<Owner />);
      const first = container.querySelector('table');

      // Only the component below the owner commits: no refresh runs.
      reads.mockClear();
      act(() => {
        setWindowed(true);
      });
      expect(container.querySelector('table')).not.toBe(first);
      expect(reads).not.toHaveBeenCalled();

      // The old table leaves, and the browser sends a notification, which
      // measures the shadows.
      for (const callback of callbacks) {
        callback([]);
      }
      expect(reads).toHaveBeenCalled();
    });
  });
});

describe('useTableStickyColumns key changes', () => {
  const pinColumns: TableColumn<Record<string, string>>[] = Array.from(
    {length: 6},
    (_, index) => ({key: `c${index}`, header: `Column ${index}`}),
  );
  const pinData = Array.from({length: 3}, (_, row) => {
    const item: Record<string, string> = {id: `r${row}`};
    for (const column of pinColumns) {
      item[column.key] = `${row}:${column.key}`;
    }
    return item;
  });
  function Pinned({startKeys}: {startKeys?: string[]}) {
    const sticky = useTableStickyColumns<Record<string, string>>({startKeys});
    return (
      <Table
        aria-label="Pinned"
        data={pinData}
        columns={pinColumns}
        idKey="id"
        plugins={{sticky}}
      />
    );
  }
  function firstColumnPinned(container: HTMLElement) {
    const header = container.querySelector('thead [data-column-key="c0"]');
    return {
      header: header?.hasAttribute('data-astryx-table-pinned'),
      body: Array.from(container.querySelectorAll('tbody tr')).map(row =>
        (row as HTMLTableRowElement).cells[0].hasAttribute(
          'data-astryx-table-pinned',
        ),
      ),
    };
  }

  it('pins and unpins body cells with their header when the keys change', () => {
    const {container, rerender} = render(<Pinned />);
    rerender(<Pinned startKeys={['c0']} />);
    expect(firstColumnPinned(container)).toEqual({
      header: true,
      body: [true, true, true],
    });
    rerender(<Pinned />);
    expect(firstColumnPinned(container)).toEqual({
      header: false,
      body: [false, false, false],
    });
  });

  it('keeps one plugin object while the keys keep their values', () => {
    const seen = new Set<unknown>();
    function Recorder({startKeys}: {startKeys: string[]}) {
      seen.add(useTableStickyColumns({startKeys}));
      return null;
    }
    const {rerender} = render(<Recorder startKeys={['c0']} />);
    rerender(<Recorder startKeys={['c0']} />);
    expect(seen.size).toBe(1);
    rerender(<Recorder startKeys={['c0', 'c1']} />);
    expect(seen.size).toBe(2);
  });
});

describe('useTableStickyColumns render cost', () => {
  it('re-renders no row when its parent re-renders with fresh column key arrays', () => {
    const renders: string[] = [];
    const trackedColumns: TableColumn<Row>[] = [
      {
        key: 'name',
        header: 'Name',
        width: pixel(180),
        renderCell: row => {
          renders.push(row.id);
          return row.name;
        },
      },
      ...columns.slice(1),
    ];
    function Parent() {
      const [count, setCount] = useState(0);
      // Fresh array literals each render, as consumers usually pass them.
      const sticky = useTableStickyColumns<Row>({
        startKeys: ['name'],
        endKeys: ['status'],
      });
      return (
        <>
          <button type="button" onClick={() => setCount(count + 1)}>
            Bump {count}
          </button>
          <Table
            data={data}
            columns={trackedColumns}
            idKey="id"
            plugins={{stickyColumns: sticky}}
          />
        </>
      );
    }
    render(<Parent />);
    renders.length = 0;

    act(() => {
      fireEvent.click(screen.getByRole('button', {name: 'Bump 0'}));
    });

    expect(screen.getByRole('button', {name: 'Bump 1'})).toBeInTheDocument();
    expect(renders).toEqual([]);
  });
});

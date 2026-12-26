// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {Table, type TableProps} from './Table';
import {tableAccessibilityGrid} from './plugins/accessibility';
import {useTableHeaderGroups} from './plugins/headerGroups/useTableHeaderGroups';
import {pixel} from './columnUtils';
import {useTableColumnResize} from './plugins/columnResize/useTableColumnResize';
import type {
  TableAccessibilityModule,
  TableColumn,
  TablePlugin,
  TableRowContext,
} from './types';
import {useTableSortable} from './plugins/sortable/useTableSortable';
import {useTableSelection} from './plugins/selection/useTableSelection';
import {useTableStickyColumns} from './plugins/stickyColumns/useTableStickyColumns';
import {useTableRowsVirtualization} from './plugins/virtualization/useTableRowsVirtualization';
import {useTableColumnsVirtualization} from './plugins/virtualization/useTableColumnsVirtualization';

type Sale = {
  id: number;
  region: string;
  jan: number;
  feb: number;
  mar: number;
  apr: number;
  total: number;
};

const sales: Sale[] = [
  {id: 1, region: 'North', jan: 1, feb: 2, mar: 3, apr: 4, total: 10},
  {id: 2, region: 'South', jan: 5, feb: 6, mar: 7, apr: 8, total: 26},
];

const Q1 = {key: 'q1', header: 'Q1'};
const Q2 = {key: 'q2', header: 'Q2'};
const YEAR = {key: '2026', header: '2026'};

const quarterColumns: TableColumn<Sale>[] = [
  {key: 'region', header: 'Region'},
  {key: 'jan', header: 'Jan', headerGroups: [Q1]},
  {key: 'feb', header: 'Feb', headerGroups: [Q1]},
  {key: 'mar', header: 'Mar', headerGroups: [Q1]},
  {key: 'apr', header: 'Apr', headerGroups: [Q2]},
];

function headerRows(table = screen.getByRole('table')): HTMLTableRowElement[] {
  const thead = table.querySelector('thead');
  return Array.from(thead?.querySelectorAll(':scope > tr') ?? []);
}

/** A Table with the group header rows turned on. */
function GroupedTable<T extends Record<string, unknown>>(props: TableProps<T>) {
  const groups = useTableHeaderGroups<T>();
  return <Table {...props} plugins={{groups, ...props.plugins}} />;
}

/** Each cell of a header row as `text/tag/colSpan`. */
function describeRow(row: HTMLTableRowElement): string[] {
  return Array.from(row.cells).map(
    cell =>
      `${cell.textContent ?? ''}/${cell.tagName.toLowerCase()}/${cell.colSpan}`,
  );
}

function columnElements(): HTMLTableColElement[] {
  return Array.from(
    screen
      .getByRole('table')
      .querySelectorAll<HTMLTableColElement>(':scope > colgroup > col'),
  );
}

/**
 * The width a col's StyleX style gives it. StyleX passes a dynamic value
 * through a custom property; the col has no inline width of its own.
 */
function styledWidth(col: HTMLTableColElement): string {
  return (
    /--x-width:\s*([^;]+)/.exec(col.getAttribute('style') ?? '')?.[1]?.trim() ??
    ''
  );
}

/** A width a pointer drag holds, written as `calc(<n>px)`, as plain pixels. */
function heldWidth(element: HTMLElement): string {
  return element.style.width.replace(/^calc\((.*)\)$/, '$1');
}

describe('Table column header groups', () => {
  it('renders one group header row above the column header row', () => {
    render(
      <GroupedTable data={sales} columns={quarterColumns} aria-label="Sales" />,
    );
    const rows = headerRows();
    expect(rows).toHaveLength(2);
    expect(describeRow(rows[0])).toEqual(['/td/1', 'Q1/th/3', 'Q2/th/1']);
    expect(describeRow(rows[1])).toEqual([
      'Region/th/1',
      'Jan/th/1',
      'Feb/th/1',
      'Mar/th/1',
      'Apr/th/1',
    ]);
  });

  it('gives a group header cell col scope over the columns it spans', () => {
    render(
      <GroupedTable data={sales} columns={quarterColumns} aria-label="Sales" />,
    );
    const [groups, columns] = headerRows();
    const q1 = within(groups).getByText('Q1').closest('th');
    // A `col` header with a span heads every column it spans; a `colgroup`
    // header needs a `<colgroup>` per group to head anything.
    expect(q1).toHaveAttribute('scope', 'col');
    expect(q1).toHaveAttribute('colspan', '3');
    for (const cell of Array.from(columns.cells)) {
      expect(cell).toHaveAttribute('scope', 'col');
    }
    const filler = groups.cells[0];
    expect(filler.tagName).toBe('TD');
    expect(filler).toBeEmptyDOMElement();
    expect(filler).not.toHaveAttribute('tabindex');
    expect(filler).not.toHaveAttribute('aria-hidden');
  });

  it('keeps empty fillers and explicit column indices out of an unwindowed grid header', () => {
    render(
      <GroupedTable
        data={sales}
        columns={quarterColumns}
        idKey="id"
        aria-label="Sales"
        accessibility={tableAccessibilityGrid}
      />,
    );
    const grid = screen.getByRole('grid', {name: 'Sales'});
    const groups = within(grid).getAllByRole('row')[0];
    expect(groups.querySelector('td')).toHaveAttribute('aria-hidden', 'true');
    expect(within(groups).queryAllByRole('gridcell')).toHaveLength(0);
    const q1 = within(groups).getByRole('columnheader', {name: 'Q1'});
    expect(q1).not.toHaveAttribute('aria-colindex');
    expect(q1).toHaveAttribute('colspan', '3');
    expect(
      within(groups).getByRole('columnheader', {name: 'Q2'}),
    ).not.toHaveAttribute('aria-colindex');
    expect(grid.querySelector('[aria-colindex], [aria-colcount]')).toBeNull();
    expect(
      within(grid).getByRole('columnheader', {name: 'Region'}),
    ).toBeVisible();
  });

  it('aligns shorter lists at the column header row', () => {
    const columns: TableColumn<Sale>[] = [
      {key: 'region', header: 'Region'},
      {key: 'jan', header: 'Jan', headerGroups: [YEAR, Q1]},
      {key: 'feb', header: 'Feb', headerGroups: [YEAR, Q1]},
      {key: 'apr', header: 'Apr', headerGroups: [YEAR, Q2]},
      {
        key: 'total',
        header: 'Total',
        headerGroups: [{key: 't', header: 'All'}],
      },
    ];
    render(<GroupedTable data={sales} columns={columns} aria-label="Sales" />);
    const rows = headerRows();
    expect(rows).toHaveLength(3);
    expect(describeRow(rows[0])).toEqual(['/td/1', '2026/th/3', '/td/1']);
    expect(describeRow(rows[1])).toEqual([
      '/td/1',
      'Q1/th/2',
      'Q2/th/1',
      'All/th/1',
    ]);
  });

  it('does not join columns whose outer groups differ', () => {
    const columns: TableColumn<Sale>[] = [
      {key: 'jan', header: 'Jan', headerGroups: [{key: 'a', header: 'A'}, Q1]},
      {key: 'feb', header: 'Feb', headerGroups: [{key: 'b', header: 'B'}, Q1]},
    ];
    render(<GroupedTable data={sales} columns={columns} aria-label="Sales" />);
    expect(describeRow(headerRows()[1])).toEqual(['Q1/th/1', 'Q1/th/1']);
  });

  it('shows the header of the first column of a run', () => {
    const columns: TableColumn<Sale>[] = [
      {key: 'jan', header: 'Jan', headerGroups: [{key: 'q1', header: 'First'}]},
      {key: 'feb', header: 'Feb', headerGroups: [{key: 'q1', header: 'Later'}]},
    ];
    render(<GroupedTable data={sales} columns={columns} aria-label="Sales" />);
    expect(describeRow(headerRows()[0])).toEqual(['First/th/2']);
  });

  it('builds the runs from the columns after every column transform', () => {
    const reorder: TablePlugin<Sale> = {
      transformColumns: columns => {
        const [region, jan, feb, mar, apr] = columns;
        // Feb leaves the table; Apr moves between Jan and Mar.
        void feb;
        return [region, jan, apr, mar];
      },
    };
    render(
      <GroupedTable
        data={sales}
        columns={quarterColumns}
        aria-label="Sales"
        plugins={{reorder}}
      />,
    );
    expect(describeRow(headerRows()[0])).toEqual([
      '/td/1',
      'Q1/th/1',
      'Q2/th/1',
      'Q1/th/1',
    ]);
  });

  it('renders the released single header row without groups', () => {
    const columns = quarterColumns.map(({headerGroups, ...column}) => {
      void headerGroups;
      return column;
    });
    render(<GroupedTable data={sales} columns={columns} aria-label="Sales" />);
    expect(headerRows()).toHaveLength(1);
    expect(screen.queryByRole('columnheader', {name: 'Q1'})).toBeNull();
    expect(screen.getByRole('table').querySelector('colgroup')).toBeNull();
  });

  it('ignores headerGroups until the plugin turns the rows on', () => {
    render(<Table data={sales} columns={quarterColumns} aria-label="Sales" />);
    expect(headerRows()).toHaveLength(1);
    expect(screen.queryByRole('columnheader', {name: 'Q1'})).toBeNull();
    expect(screen.getByRole('table').querySelector('colgroup')).toBeNull();
  });

  it('sizes each column through its col, and a resize reaches it', () => {
    const columns = quarterColumns.map(column => ({
      ...column,
      width: pixel(100),
    }));
    function Resizable() {
      const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
        region: 200,
      });
      const resize = useTableColumnResize<Sale>({
        columnWidths,
        onColumnResizeEnd: updates =>
          setColumnWidths(previous => ({...previous, ...updates})),
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <GroupedTable
          data={sales}
          columns={columns}
          aria-label="Sales"
          plugins={{resize}}
        />
      );
    }
    render(<Resizable />);
    let cols = columnElements();
    expect(cols.map(col => col.style.width)).toEqual(['', '', '', '', '']);
    expect(cols.map(styledWidth)).toEqual([
      '200px',
      '100px',
      '100px',
      '100px',
      '100px',
    ]);
    const handle = screen.getAllByRole('separator')[0];
    handle.focus();
    fireEvent.keyDown(handle, {key: 'ArrowRight'});
    // Region's committed width replaces its col, so no inline width from the
    // resize stays on it.
    cols = columnElements();
    expect(cols[0].style.width).toBe('');
    expect(styledWidth(cols[0])).toBe('210px');

    // A drag moves the col before it commits, and a cancel puts it back.
    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 230,
        pointerId: 1,
        bubbles: true,
      }),
    );
    expect(heldWidth(cols[0])).toBe('240px');
    window.dispatchEvent(
      new PointerEvent('pointercancel', {pointerId: 1, bubbles: true}),
    );
    expect(cols[0].style.width).toBe('');
    expect(styledWidth(cols[0])).toBe('210px');
  });

  describe('a pointer drag in an uncontrolled table', () => {
    const resizableColumns = quarterColumns.map(column => ({
      ...column,
      width: pixel(100),
    }));
    function Uncontrolled() {
      const resize = useTableColumnResize<Sale>({
        columns: resizableColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <GroupedTable
          data={sales}
          columns={resizableColumns}
          aria-label="Sales"
          plugins={{resize}}
        />
      );
    }
    function columnHeaders(): HTMLTableCellElement[] {
      return Array.from(headerRows().at(-1)?.cells ?? []);
    }
    function regionHandle(): HTMLElement {
      return within(columnHeaders()[0]).getByRole('separator');
    }
    function startDrag() {
      fireEvent.pointerDown(regionHandle(), {clientX: 200, pointerId: 1});
      window.dispatchEvent(
        new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
      );
    }

    it('holds each col with its header cell, and a cancel gives every col back its width, an earlier resize included', () => {
      render(<Uncontrolled />);
      act(() => {
        fireEvent.keyDown(regionHandle(), {key: 'ArrowRight'});
      });
      const cols = columnElements();
      const before = cols.map(col => col.style.width);
      expect(before[0]).toMatch(/px$/);

      startDrag();
      const held = columnHeaders().flatMap((th, index) =>
        th.style.width.startsWith('calc(') ? [index] : [],
      );
      expect(held.length).toBeGreaterThan(1);
      for (const index of held) {
        expect(cols[index].style.width).toBe(
          columnHeaders()[index].style.width,
        );
      }

      act(() => {
        window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
      });
      expect(cols.map(col => col.style.width)).toEqual(before);
    });

    it("leaves each held col at its header cell's plain pixels on release", () => {
      render(<Uncontrolled />);
      const cols = columnElements();
      startDrag();
      act(() => {
        window.dispatchEvent(
          new PointerEvent('pointerup', {clientX: 260, pointerId: 1}),
        );
      });
      const widths = cols.map(col => col.style.width).filter(Boolean);
      expect(widths.length).toBeGreaterThan(1);
      for (const [index, col] of cols.entries()) {
        if (col.style.width !== '') {
          expect(col.style.width).toMatch(/^\d+(\.\d+)?px$/);
          expect(col.style.width).toBe(columnHeaders()[index].style.width);
        }
      }
    });

    it('keeps a col width a keyboard resize wrote during the drag', () => {
      render(<Uncontrolled />);
      const cols = columnElements();
      startDrag();
      act(() => {
        fireEvent.keyDown(within(columnHeaders()[1]).getByRole('separator'), {
          key: 'ArrowRight',
        });
      });
      const written = cols.map(col => col.style.width);
      act(() => {
        window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
      });
      expect(cols.map(col => col.style.width)).toEqual(written);
      expect(written.filter(Boolean).length).toBeGreaterThan(1);
    });
  });

  it('keeps a held column following the drag after the app saves its width mid-drag', () => {
    const columns = quarterColumns.map(column => ({
      ...column,
      width: pixel(100),
    }));
    let saveWidths: (widths: Record<string, number>) => void = () => {};
    function Controlled() {
      const [columnWidths, setColumnWidths] = useState<Record<string, number>>({
        region: 200,
      });
      saveWidths = setColumnWidths;
      const resize = useTableColumnResize<Sale>({
        columnWidths,
        onColumnResizeEnd: updates =>
          setColumnWidths(previous => ({...previous, ...updates})),
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <GroupedTable
          data={sales}
          columns={columns}
          aria-label="Sales"
          plugins={{resize}}
        />
      );
    }
    render(<Controlled />);
    const regionHeader = () => headerRows()[1].cells[0];
    fireEvent.pointerDown(within(regionHeader()).getByRole('separator'), {
      clientX: 200,
      pointerId: 1,
    });
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 230, pointerId: 1}),
    );
    act(() => {
      saveWidths({region: 250});
    });
    // The saved width gives Region a new col.
    expect(styledWidth(columnElements()[0])).toBe('250px');

    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    expect(heldWidth(regionHeader())).toBe('260px');
    expect(heldWidth(columnElements()[0])).toBe('260px');

    act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
    });
    // A cancel keeps the saved width, as it does on the header cell.
    expect(regionHeader().style.width).toBe('250px');
    expect(columnElements()[0].style.width).toBe('');
    expect(styledWidth(columnElements()[0])).toBe('250px');
  });

  it("lays out the group rows over the columns an active accessibility module's column transform adds", () => {
    const withColumn = {
      mode: 'grid',
      plugin: () => ({
        rowModel: 'flat',
        transformColumns: (cols: TableColumn<Sale>[]) => [
          ...cols,
          {key: 'module', header: 'Module'},
        ],
      }),
    } as TableAccessibilityModule;
    const {container} = render(
      <GroupedTable
        data={sales}
        idKey="id"
        columns={quarterColumns}
        aria-label="Sales"
        accessibility={withColumn}
      />,
    );
    const rows = Array.from(
      container.querySelectorAll<HTMLTableRowElement>('thead > tr'),
    );
    expect(rows).toHaveLength(2);
    const [groups, columns] = rows;
    expect(Array.from(columns.cells).map(cell => cell.textContent)).toEqual([
      'Region',
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Module',
    ]);
    expect(describeRow(groups)).toEqual([
      '/td/1',
      'Q1/th/3',
      'Q2/th/1',
      '/td/1',
    ]);
    expect(container.querySelectorAll('table > colgroup > col')).toHaveLength(
      6,
    );
  });

  it('puts a filler above a column a plugin adds, and keeps controls in the column header row', () => {
    function Selectable() {
      const sort = useTableSortable<Sale>({
        sort: [{sortKey: 'jan', direction: 'ascending'}],
        onSortChange: () => {},
      });
      const selection = useTableSelection<Sale>({
        getIsItemSelected: () => false,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
      });
      return (
        <GroupedTable
          data={sales}
          columns={quarterColumns.map(column =>
            column.key === 'jan' ? {...column, sortable: true} : column,
          )}
          idKey="id"
          aria-label="Sales"
          plugins={{sort, selection}}
        />
      );
    }
    render(<Selectable />);
    const [groups, columns] = headerRows();
    expect(describeRow(groups)).toEqual(['/td/2', 'Q1/th/3', 'Q2/th/1']);
    expect(within(groups).queryByRole('button')).toBeNull();
    expect(within(groups).queryByRole('checkbox')).toBeNull();
    expect(within(columns).getByRole('checkbox')).toBeInTheDocument();
    const jan = within(columns).getByRole('button', {name: /Jan/});
    expect(jan.closest('th')).toHaveAttribute('aria-sort', 'ascending');
  });

  it('counts every header row in the row metadata of a windowed table', () => {
    const many: Sale[] = Array.from({length: 200}, (_, index) => ({
      ...sales[0],
      id: index,
      region: `Region ${index}`,
    }));
    const counts: number[] = [];
    const probe: TablePlugin<Sale> = {
      rowModel: 'flat',
      transformBodyRow: (props, _item, _index, context?: TableRowContext) => {
        if (context != null) {
          counts.push(context.headerRowCount);
        }
        return props;
      },
    };
    function Windowed() {
      const rows = useTableRowsVirtualization({
        rowHeight: 32,
        initialViewportHeight: 320,
      });
      return (
        <div style={{height: 320}}>
          <GroupedTable
            data={many}
            columns={quarterColumns}
            idKey="id"
            aria-label="Sales"
            virtualization={rows}
            plugins={{probe}}
          />
        </div>
      );
    }
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<Windowed />);
      const table = screen.getByRole('table', {name: 'Sales'});
      expect(table).toHaveAttribute('aria-rowcount', '202');
      const [groups, columns] = headerRows();
      expect(groups).toHaveAttribute('aria-rowindex', '1');
      expect(columns).toHaveAttribute('aria-rowindex', '2');
      const firstBody = table.querySelector('tbody > tr[aria-rowindex]');
      expect(firstBody).toHaveAttribute('aria-rowindex', '3');
      expect(counts.length).toBeGreaterThan(0);
      expect(new Set(counts)).toEqual(new Set([2]));
    } finally {
      warn.mockRestore();
    }
  });

  it('splits a run at a pinned edge and pins the part over pinned columns', () => {
    const columns: TableColumn<Sale>[] = [
      {
        key: 'region',
        header: 'Region',
        headerGroups: [{key: 'id', header: 'Who'}],
      },
      {
        key: 'total',
        header: 'Total',
        headerGroups: [{key: 'id', header: 'Who'}],
      },
      ...quarterColumns.slice(1),
    ];
    function Pinned() {
      const sticky = useTableStickyColumns<Sale>({
        startKeys: ['region'],
        endKeys: ['apr'],
      });
      return (
        <GroupedTable
          data={sales}
          columns={columns}
          aria-label="Sales"
          plugins={{sticky}}
        />
      );
    }
    render(<Pinned />);
    const [groups] = headerRows();
    expect(describeRow(groups)).toEqual([
      'Who/th/1',
      'Who/th/1',
      'Q1/th/3',
      'Q2/th/1',
    ]);
    const [pinnedStart, scrolling, , pinnedEnd] = Array.from(groups.cells);
    expect(pinnedStart.style.position).toBe('sticky');
    expect(pinnedStart.style.insetInlineStart).toBe('0px');
    expect(scrolling.style.position).not.toBe('sticky');
    expect(pinnedEnd.style.position).toBe('sticky');
    expect(pinnedEnd.style.insetInlineEnd).toBe('0px');
  });

  it('pins a part over two end-pinned columns at its last column', () => {
    const q2 = {key: 'q2', header: 'Q2'};
    const columns: TableColumn<Sale>[] = [
      {key: 'region', header: 'Region', width: pixel(120)},
      {key: 'jan', header: 'Jan', width: pixel(100)},
      {key: 'apr', header: 'Apr', width: pixel(100), headerGroups: [q2]},
      {key: 'total', header: 'Total', width: pixel(100), headerGroups: [q2]},
    ];
    function Pinned() {
      const sticky = useTableStickyColumns<Sale>({endKeys: ['apr', 'total']});
      return (
        <GroupedTable
          data={sales}
          columns={columns}
          aria-label="Sales"
          plugins={{sticky}}
        />
      );
    }
    render(<Pinned />);
    const [groups, header] = headerRows();
    expect(describeRow(groups)).toEqual(['/td/2', 'Q2/th/2']);
    const part = groups.cells[1];
    expect(part.style.position).toBe('sticky');
    // The end run pins from the end: the part takes its last column's
    // offset, not the 100px offset of its first column.
    expect(header.cells[2].style.insetInlineEnd).toBe('100px');
    expect(part.style.insetInlineEnd).toBe('0px');
  });

  it('pins a filler above a pinned column', () => {
    function Pinned() {
      const sticky = useTableStickyColumns<Sale>({startKeys: ['region']});
      return (
        <GroupedTable
          data={sales}
          columns={quarterColumns}
          aria-label="Sales"
          plugins={{sticky}}
        />
      );
    }
    render(<Pinned />);
    const filler = headerRows()[0].cells[0];
    expect(filler.tagName).toBe('TD');
    expect(filler.style.position).toBe('sticky');
    expect(filler.style.insetInlineStart).toBe('0px');
  });

  it('lays out each group header row like the column header row while columns window', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<Windowed />);
      expect(warn).not.toHaveBeenCalled();
      const [groups, columns] = headerRows();
      // Pinned c0, mounted c1-c5, one spacer for c6-c38, pinned c39.
      expect(columns.cells).toHaveLength(8);
      const spacer = columns.cells[6];
      expect(spacer).toHaveAttribute('aria-hidden', 'true');
      expect(describeRow(groups)).toEqual([
        '/td/1',
        'G0/th/4',
        'G1/th/1',
        '/td/1',
        'G9/th/1',
      ]);
      const groupSpacer = groups.cells[3];
      expect(groupSpacer).toHaveAttribute('aria-hidden', 'true');
      expect(groupSpacer.getAttribute('style')).toBe(
        spacer.getAttribute('style'),
      );
      expect(
        Array.from(groups.cells).map(cell =>
          cell.getAttribute('aria-colindex'),
        ),
      ).toEqual(['1', '2', '6', null, '40']);
      expect(groups.cells[4].style.insetInlineEnd).toBe('0px');
      const cols = columnElements();
      expect(cols.every(col => col.style.width === '')).toBe(true);
      // A spacer's col takes the width it stands for, as its cell does.
      expect(cols.map(styledWidth)).toEqual([
        '100px',
        '100px',
        '100px',
        '100px',
        '100px',
        '100px',
        '3300px',
        '100px',
      ]);
    } finally {
      warn.mockRestore();
    }
  });

  it('indexes the hidden pinned filler in a column-windowed grid', () => {
    render(<Windowed isGrid />);
    const grid = screen.getByRole('grid', {name: 'Sales'});
    const [groups, columns] = headerRows(grid);
    const filler = groups.cells[0];
    expect(grid).toHaveAttribute('aria-colcount', '40');
    expect(filler.tagName).toBe('TD');
    expect(filler).toHaveAttribute('aria-hidden', 'true');
    expect(filler).toHaveAttribute('aria-colindex', '1');
    expect(columns.cells[0]).toHaveAttribute('aria-colindex', '1');
    expect(
      Array.from(groups.cells).map(cell => cell.getAttribute('aria-colindex')),
    ).toEqual(['1', '2', '6', null, '40']);
    expect(within(groups).queryByRole('gridcell')).not.toBeInTheDocument();
  });

  it('keeps both spacers in a group header row scrolled to the middle', async () => {
    const restore = measureViewport({width: 500, scrollLeft: 2000});
    try {
      render(<Windowed />);
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });
      const [groups, columns] = headerRows();
      const isSpacer = (cell: HTMLTableCellElement) =>
        cell.getAttribute('aria-hidden') === 'true';
      const columnSpacers = Array.from(columns.cells).filter(isSpacer);
      const groupSpacers = Array.from(groups.cells).filter(isSpacer);
      expect(columnSpacers).toHaveLength(2);
      expect(groupSpacers.map(cell => cell.getAttribute('style'))).toEqual(
        columnSpacers.map(cell => cell.getAttribute('style')),
      );
      // Between and beside the spacers, the group parts span exactly the
      // cells of the column header row, and each part starts at a column.
      const spans = (row: HTMLTableRowElement) =>
        Array.from(row.cells).map(cell =>
          isSpacer(cell) ? 'spacer' : cell.colSpan,
        );
      const runs = (list: (number | 'spacer')[]) =>
        list
          .join(',')
          .split('spacer')
          .map(run =>
            run
              .split(',')
              .filter(Boolean)
              .reduce((sum, span) => sum + Number(span), 0),
          );
      expect(runs(spans(groups))).toEqual(runs(spans(columns)));
      const columnIndexes = Array.from(columns.cells).map(cell =>
        cell.getAttribute('aria-colindex'),
      );
      for (const cell of Array.from(groups.cells).filter(
        cell => !isSpacer(cell),
      )) {
        expect(columnIndexes).toContain(cell.getAttribute('aria-colindex'));
      }
      // The first mounted run starts inside a group of four, so that group
      // shows its header on the part after the first spacer.
      const afterSpacer = groups.cells[2];
      expect(afterSpacer.textContent).toMatch(/^G\d$/);
      expect(afterSpacer.colSpan).toBeLessThan(4);
    } finally {
      restore();
    }
  });
});

// c0 has no group; c1-c4 are g0, c5-c8 are g1, and so on to g9 (c37-c39).
const wide: TableColumn<Record<string, unknown>>[] = Array.from(
  {length: 40},
  (_, index) => ({
    key: `c${index}`,
    header: `C${index}`,
    width: pixel(100),
    headerGroups:
      index === 0
        ? undefined
        : [
            {
              key: `g${Math.floor((index - 1) / 4)}`,
              header: `G${Math.floor((index - 1) / 4)}`,
            },
          ],
  }),
);
const wideRows = Array.from({length: 3}, (_, row) => ({
  id: `r${row}`,
  ...Object.fromEntries(wide.map(column => [column.key, `${row}`])),
}));

function Windowed({isGrid = false}: {isGrid?: boolean}) {
  const columnsWindow = useTableColumnsVirtualization({
    initialViewportWidth: 500,
  });
  const sticky = useTableStickyColumns({
    startKeys: ['c0'],
    endKeys: ['c39'],
  });
  const groups = useTableHeaderGroups();
  return (
    <Table
      data={wideRows}
      columns={wide}
      idKey="id"
      aria-label="Sales"
      virtualization={columnsWindow}
      plugins={{sticky, groups}}
      accessibility={isGrid ? tableAccessibilityGrid : undefined}
    />
  );
}

/** jsdom has no layout: give the Table's scroll area measured sizes. */
function measureViewport({
  width,
  scrollLeft,
}: {
  width: number;
  scrollLeft: number;
}): () => void {
  const isArea = (element: Element) => element.matches('[role="group"]');
  const spies = [
    vi
      .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return isArea(this) ? 300 : 0;
      }),
    vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return isArea(this) ? width : 0;
      }),
    vi
      .spyOn(Element.prototype, 'scrollLeft', 'get')
      .mockImplementation(function (this: Element) {
        return isArea(this) ? scrollLeft : 0;
      }),
  ];
  return () => spies.forEach(spy => spy.mockRestore());
}

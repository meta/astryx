// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {useTableInfinityVirtualization} from './useTableInfinityVirtualization';

type Row = {id: number};
type Size = number | ((index: number) => number);
const getRow = (index: number): Row => ({id: index});
const getColumn = (index: number): TableColumn<Row> => ({
  key: String(index),
  header: `Column ${index + 1}`,
  renderCell: row => `R${row.id + 1} C${index + 1}`,
});
const mixedRows = (index: number) => (index % 3 === 0 ? 60 : 20);
const mixedColumns = (index: number) => 50 + (index % 4) * 25;

interface FixtureProps {
  rowHeight?: Size;
  columnWidth?: Size;
  rowCount?: number;
  columnCount?: number;
  viewportHeight?: number;
  viewportWidth?: number;
  minimumRowHeight?: number;
  minimumColumnWidth?: number;
  dataGeneration?: string | number;
  sizeGeneration?: string | number;
  direction?: 'ltr' | 'rtl';
  jump?: [number, number];
  getRow?: (index: number) => Row;
}

function Fixture({
  rowHeight = 32,
  columnWidth = 112,
  rowCount = 1_000_000_000,
  columnCount = 1_000_000,
  viewportHeight = 320,
  viewportWidth = 448,
  jump = [600_000_000, 500_000],
  ...rest
}: FixtureProps) {
  const infinity = useTableInfinityVirtualization({
    rowCount,
    columnCount,
    rowHeight,
    columnWidth,
    viewportHeight,
    viewportWidth,
    headerHeight: 36,
    viewportLabel: 'Table viewport',
    rowScrollbarLabel: 'Scroll rows',
    columnScrollbarLabel: 'Scroll columns',
    getRow,
    getColumn,
    ...rest,
  });
  return (
    <>
      <button onClick={() => infinity.scrollToCell(...jump)}>Jump</button>
      <Table {...infinity.tableProps} idKey="id" aria-label="Archive" />
    </>
  );
}

function frame() {
  act(() => vi.advanceTimersToNextFrame());
}

// Geometry changes apply before the next paint, so no animation frame runs here.
async function settle() {
  await act(async () => {});
}

const table = () =>
  screen.getByRole<HTMLTableElement>('table', {name: 'Archive'});
const body = () => table().tBodies[0];
const viewport = () => screen.getByRole('group', {name: 'Table viewport'});
const rowBar = () => screen.getByRole('scrollbar', {name: 'Scroll rows'});
const columnBar = () => screen.getByRole('scrollbar', {name: 'Scroll columns'});
const heightOf = (row: HTMLTableRowElement) =>
  row.style.getPropertyValue('--x-blockSize');

function rowHeights() {
  return [...body().rows].map(
    row => `${row.getAttribute('aria-rowindex')}:${heightOf(row)}`,
  );
}

function headerWidths() {
  return [...table().querySelectorAll('thead th')].map(
    cell =>
      `${cell.getAttribute('aria-colindex')}:${(cell as HTMLElement).style.width}`,
  );
}

function jump() {
  fireEvent.click(screen.getByRole('button', {name: 'Jump'}));
  frame();
}

describe('Table Infinity sizes per row and per column', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders each row at its own height and scrolls across mixed heights', () => {
    render(<Fixture rowHeight={mixedRows} />);
    expect(rowHeights().slice(0, 4)).toEqual([
      '2:60px',
      '3:20px',
      '4:20px',
      '5:60px',
    ]);
    jump();
    expect(body().rows[0]).toHaveAttribute('aria-rowindex', '599999998');
    expect(heightOf(body().rows[4])).toBe('60px');
    fireEvent.wheel(viewport(), {deltaY: 85});
    frame();
    // Rows 599,999,996 to 600,000,001 measure 200 px, and the position is 5 px into the next.
    expect(body().style.translate).toBe('0px -205px');
    expect(body().rows[0]).toHaveAttribute('aria-rowindex', '599999998');
    expect(rowBar()).toHaveAttribute('aria-valuenow', '600000002.25');
  });

  it('gives each column its own width and moves across mixed widths', () => {
    render(<Fixture columnWidth={mixedColumns} />);
    expect(headerWidths().slice(0, 5)).toEqual([
      '1:50px',
      '2:75px',
      '3:100px',
      '4:125px',
      '5:50px',
    ]);
    jump();
    fireEvent.wheel(viewport(), {deltaX: 200});
    frame();
    // Columns 499,996 to 499,999 measure 350 px; 200 px from 500,000 is 50 + 75 + 75.
    expect(table().style.translate).toBe('-550px 0px');
    expect(columnBar()).toHaveAttribute('aria-valuenow', '500002.75');
    expect(table().style.getPropertyValue('--x-inlineSize')).toBe(
      `${headerWidths().reduce((sum, cell) => sum + parseFloat(cell.split(':')[1]), 0)}px`,
    );
  });

  it('mirrors per-column widths in RTL', () => {
    render(<Fixture columnWidth={mixedColumns} direction="rtl" />);
    fireEvent.wheel(viewport(), {deltaX: -80});
    frame();
    expect(table().style.translate).toBe('80px 0px');
    expect(columnBar()).toHaveAttribute('aria-valuenow', '1.4');
  });

  it('steps one row or column per arrow key', () => {
    render(<Fixture rowHeight={mixedRows} columnWidth={mixedColumns} />);
    fireEvent.keyDown(rowBar(), {key: 'ArrowDown'});
    frame();
    expect(body().style.translate).toBe('0px -60px');
    fireEvent.keyDown(rowBar(), {key: 'ArrowDown'});
    frame();
    expect(body().style.translate).toBe('0px -80px');
    expect(rowBar()).toHaveAttribute('aria-valuenow', '2');
    fireEvent.keyDown(rowBar(), {key: 'ArrowUp'});
    frame();
    expect(body().style.translate).toBe('0px -60px');
    fireEvent.keyDown(columnBar(), {key: 'ArrowRight'});
    fireEvent.keyDown(columnBar(), {key: 'ArrowRight'});
    frame();
    expect(table().style.translate).toBe('-125px 0px');
    expect(columnBar()).toHaveAttribute('aria-valuenow', '2');
  });

  it('steps from a partial offset to the next or previous row, not across several', () => {
    render(<Fixture rowHeight={mixedRows} />);
    fireEvent.wheel(viewport(), {deltaY: 50});
    frame();
    // 50 px into the 60 px row 0: the next row is 20 px, so the offset clamps to 19.
    fireEvent.keyDown(rowBar(), {key: 'ArrowDown'});
    frame();
    expect(body().style.translate).toBe('0px -79px');
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1.95');
    fireEvent.keyDown(rowBar(), {key: 'ArrowUp'});
    frame();
    expect(body().style.translate).toBe('0px -19px');
  });

  it('maps a thumb drag to the logical row, not to pixels', () => {
    // The first 900 rows are 20 px and the last 100 are 180 px: half the pixels lie in the last tenth.
    render(
      <Fixture
        rowCount={1_000}
        rowHeight={index => (index < 900 ? 20 : 180)}
      />,
    );
    const thumb = rowBar();
    Object.defineProperty(thumb, 'setPointerCapture', {value: vi.fn()});
    // The thumb is 24 px, so it travels 296 px.
    fireEvent.pointerDown(thumb, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(thumb, {pointerId: 1, clientY: 148});
    frame();
    expect(Math.floor(Number(thumb.getAttribute('aria-valuenow')))).toBe(499);
  });

  it('counts a size below the minimum as the minimum, and rejects a minimum of 0', () => {
    render(<Fixture rowHeight={() => 4} minimumRowHeight={12} />);
    expect(heightOf(body().rows[0])).toBe('12px');
    fireEvent.wheel(viewport(), {deltaY: 12});
    frame();
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const minimum of [0, Number.NaN, Infinity]) {
      expect(() =>
        render(<Fixture columnWidth={() => 40} minimumColumnWidth={minimum} />),
      ).toThrow(
        `Table Infinity minimumColumnWidth must be a finite number above 0, got ${minimum}.`,
      );
    }
  });

  it('holds a size function until the data or size generation changes', () => {
    const {rerender} = render(
      <Fixture rowHeight={() => 30} sizeGeneration={Number.NaN} />,
    );
    expect(heightOf(body().rows[0])).toBe('30px');
    // A new function alone keeps the held one, and NaN stays one generation.
    rerender(<Fixture rowHeight={() => 50} sizeGeneration={Number.NaN} />);
    expect(heightOf(body().rows[0])).toBe('30px');
    rerender(<Fixture rowHeight={() => 50} sizeGeneration={1} />);
    expect(heightOf(body().rows[0])).toBe('50px');
    rerender(
      <Fixture rowHeight={() => 70} sizeGeneration={1} dataGeneration="b" />,
    );
    expect(heightOf(body().rows[0])).toBe('70px');
    rerender(<Fixture rowHeight={44} sizeGeneration={1} dataGeneration="b" />);
    expect(heightOf(body().rows[0])).toBe('44px');
  });

  it('applies a new generation to a size function that keeps its identity', () => {
    let height = 30;
    let width = 90;
    const rowHeight = () => height;
    const columnWidth = () => width;
    const {rerender} = render(
      <Fixture
        rowHeight={rowHeight}
        columnWidth={columnWidth}
        sizeGeneration={1}
      />,
    );
    expect(heightOf(body().rows[0])).toBe('30px');
    height = 50;
    width = 130;
    rerender(
      <Fixture
        rowHeight={rowHeight}
        columnWidth={columnWidth}
        sizeGeneration={2}
      />,
    );
    expect(heightOf(body().rows[0])).toBe('50px');
    expect(table().tHead!.rows[0].cells[0].style.width).toBe('130px');
    height = 70;
    rerender(
      <Fixture
        rowHeight={rowHeight}
        columnWidth={columnWidth}
        sizeGeneration={2}
        dataGeneration="b"
      />,
    );
    expect(heightOf(body().rows[0])).toBe('70px');
  });

  it('shows the new rows for a new data generation with the same getRow', async () => {
    let offset = 0;
    const liveRow = (index: number): Row => ({id: index + offset});
    const {rerender} = render(<Fixture getRow={liveRow} dataGeneration={1} />);
    expect(
      within(table()).getByRole('cell', {name: 'R1 C1'}),
    ).toBeInTheDocument();
    offset = 1_000;
    rerender(<Fixture getRow={liveRow} dataGeneration={2} />);
    await settle();
    expect(
      within(table()).getByRole('cell', {name: 'R1001 C1'}),
    ).toBeInTheDocument();
  });

  it('reads no row or size past a smaller row count', async () => {
    let count = 1_000;
    const read: number[] = [];
    const sizes = (index: number) => {
      if (index >= count) {
        throw new RangeError(`no row ${index}`);
      }
      return 32;
    };
    const countedRow = (index: number): Row => {
      read.push(index);
      return {id: index};
    };
    const {rerender} = render(
      <Fixture
        rowCount={count}
        rowHeight={sizes}
        getRow={countedRow}
        jump={[501, 0]}
      />,
    );
    jump();
    count = 512;
    read.length = 0;
    rerender(
      <Fixture
        rowCount={count}
        rowHeight={sizes}
        getRow={countedRow}
        jump={[501, 0]}
      />,
    );
    await settle();
    expect(read.every(index => index < count)).toBe(true);
    for (const row of body().rows) {
      expect(Number(row.getAttribute('aria-rowindex'))).toBeLessThanOrEqual(
        count + 1,
      );
    }
  });

  it('keeps the top row and its offset when the sizes change', async () => {
    const {rerender} = render(<Fixture rowHeight={() => 40} />);
    jump();
    fireEvent.wheel(viewport(), {deltaY: 50});
    frame();
    expect(rowBar()).toHaveAttribute('aria-valuenow', '600000001.25');
    rerender(<Fixture rowHeight={() => 20} sizeGeneration={2} />);
    await settle();
    // The offset of 10 px is kept: row 600,000,001 is now half scrolled.
    expect(rowBar()).toHaveAttribute('aria-valuenow', '600000001.5');
    expect(body().style.translate).toBe('0px -90px');
    expect(within(table()).getByText('R600000002 C500001')).toBeInTheDocument();
    rerender(<Fixture rowHeight={() => 16} sizeGeneration={3} />);
    await settle();
    expect(rowBar()).toHaveAttribute('aria-valuenow', '600000001.625');
    // An offset past the end of a row that shrank moves to the next row.
    fireEvent.wheel(viewport(), {deltaY: 4});
    frame();
    rerender(<Fixture rowHeight={() => 30} sizeGeneration={4} />);
    await settle();
    rerender(
      <Fixture rowHeight={() => 12} minimumRowHeight={8} sizeGeneration={5} />,
    );
    await settle();
    expect(rowBar()).toHaveAttribute('aria-valuenow', '600000002');
  });

  it('keeps a position at the end at the end when the sizes change', async () => {
    const {rerender} = render(<Fixture rowCount={50} rowHeight={() => 30} />);
    fireEvent.keyDown(rowBar(), {key: 'End'});
    frame();
    expect(rowBar().getAttribute('aria-valuenow')).toBe(
      rowBar().getAttribute('aria-valuemax'),
    );
    rerender(
      <Fixture
        rowCount={50}
        rowHeight={index => (index > 45 ? 90 : 30)}
        sizeGeneration="tall end"
      />,
    );
    await settle();
    expect(rowBar().getAttribute('aria-valuenow')).toBe(
      rowBar().getAttribute('aria-valuemax'),
    );
    expect(Number(rowBar().getAttribute('aria-valuemax'))).toBeCloseTo(
      46 + 40 / 90,
    );
    expect(within(table()).getByText('R50 C1')).toBeInTheDocument();
  });

  it('raises the minimums of size functions until the largest window fits the cell budget', async () => {
    const {rerender} = render(
      <Fixture
        rowHeight={() => 40}
        columnWidth={() => 120}
        viewportHeight={2_160}
        viewportWidth={3_840}
      />,
    );
    const cells = () =>
      table().querySelectorAll('td').length +
      table().querySelectorAll('th').length;
    expect(cells()).toBeLessThanOrEqual(16_384);
    rerender(
      <Fixture
        rowHeight={() => 1}
        columnWidth={() => 1}
        viewportHeight={2_160}
        viewportWidth={3_840}
        sizeGeneration="smallest"
      />,
    );
    await settle();
    expect(cells()).toBeLessThanOrEqual(16_384);
    expect(heightOf(body().rows[0])).not.toBe('16px');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <Fixture
          rowHeight={16}
          columnWidth={24}
          viewportHeight={2_160}
          viewportWidth={3_840}
        />,
      ),
    ).toThrow('Table Infinity viewport exceeds the mounted cell budget.');
  });

  it('keeps fixed sizes on the fixed path, matching a constant size function', () => {
    const {unmount} = render(<Fixture />);
    jump();
    fireEvent.wheel(viewport(), {deltaX: 1.25, deltaY: 2.5});
    frame();
    const fixed = {
      body: body().style.translate,
      table: table().style.translate,
      rows: rowHeights(),
      columns: headerWidths(),
      rowValue: rowBar().getAttribute('aria-valuenow'),
      columnValue: columnBar().getAttribute('aria-valuenow'),
    };
    unmount();
    render(<Fixture rowHeight={() => 32} columnWidth={() => 112} />);
    jump();
    fireEvent.wheel(viewport(), {deltaX: 1.25, deltaY: 2.5});
    frame();
    expect({
      body: body().style.translate,
      table: table().style.translate,
      rows: rowHeights(),
      columns: headerWidths(),
      rowValue: rowBar().getAttribute('aria-valuenow'),
      columnValue: columnBar().getAttribute('aria-valuenow'),
    }).toEqual(fixed);
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {
  useTableInfinityMeasuredRows,
  type TableInfinityMeasuredRows,
} from './useTableInfinityMeasuredRows';
import {useTableInfinityVirtualization} from './useTableInfinityVirtualization';

type Row = {id: number};
const getRow = (index: number): Row => ({id: index});
const getColumn = (index: number): TableColumn<Row> => ({
  key: String(index),
  header: `Column ${index + 1}`,
  renderCell: row => `R${row.id + 1} C${index + 1}`,
});

class FakeResizeObserver {
  static current: FakeResizeObserver | null = null;
  readonly observed = new Set<Element>();
  // A real observer reports an element once after `observe`, then on a size change.
  readonly fresh = new Set<Element>();
  constructor(readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.current = this;
  }
  observe(element: Element) {
    this.observed.add(element);
    this.fresh.add(element);
  }
  unobserve(element: Element) {
    this.observed.delete(element);
    this.fresh.delete(element);
  }
  disconnect() {
    this.observed.clear();
    this.fresh.clear();
  }
}

interface FixtureProps {
  rowHeight?: number | ((index: number) => number);
  rowCount?: number;
  columnCount?: number;
  viewportHeight?: number;
  viewportWidth?: number;
  measuredColumnIndex?: number;
  minimumRowHeight?: number;
  dataGeneration?: string | number;
  sizeGeneration?: string | number;
  hasRowKeys?: boolean;
  jump?: [number, number];
  onMeasuredRows?: (value: TableInfinityMeasuredRows) => void;
}

function Fixture({
  rowHeight = 32,
  rowCount = 1_000_000_000,
  columnCount = 1_000_000,
  viewportHeight = 320,
  viewportWidth = 448,
  hasRowKeys = true,
  jump = [1_000, 0],
  measuredColumnIndex,
  onMeasuredRows,
  ...rest
}: FixtureProps) {
  const measuredRows = useTableInfinityMeasuredRows({
    columnIndex: measuredColumnIndex ?? 0,
  });
  onMeasuredRows?.(measuredRows);
  const infinity = useTableInfinityVirtualization({
    rowCount,
    columnCount,
    rowHeight,
    columnWidth: 112,
    viewportHeight,
    viewportWidth,
    headerHeight: 36,
    viewportLabel: 'Table viewport',
    rowScrollbarLabel: 'Scroll rows',
    columnScrollbarLabel: 'Scroll columns',
    getRow,
    getColumn,
    measuredRows: measuredColumnIndex == null ? undefined : measuredRows,
    ...rest,
  });
  return (
    <>
      <button onClick={() => infinity.scrollToCell(...jump)}>Jump</button>
      <Table
        {...infinity.tableProps}
        {...(hasRowKeys ? {idKey: 'id'} : {})}
        aria-label="Archive"
      />
    </>
  );
}

const table = () =>
  screen.getByRole<HTMLTableElement>('table', {name: 'Archive'});
const body = () => table().tBodies[0];
const viewport = () => screen.getByRole('group', {name: 'Table viewport'});
const rowBar = () => screen.getByRole('scrollbar', {name: 'Scroll rows'});
const logicalIndex = (row: Element) =>
  Number(row.getAttribute('aria-rowindex')) - 2;
const copies = () => [
  ...body().querySelectorAll<HTMLElement>('td[aria-hidden="true"]'),
];
// A DOM-written height wins over the rendered one.
const heightOf = (row: HTMLTableRowElement) =>
  row.style.blockSize || row.style.getPropertyValue('--x-blockSize');

function frame() {
  act(() => vi.advanceTimersToNextFrame());
}

/**
 * Reports each observed copy at `heightAt(row index)`, then runs the queued
 * work. With `onlyFresh`, reports only the copies observed since the last report.
 */
async function measure(
  heightAt: (index: number) => number,
  {onlyFresh = false} = {},
) {
  const observer = FakeResizeObserver.current;
  if (!observer) {
    throw new Error('Nothing is observed.');
  }
  const observed = [...(onlyFresh ? observer.fresh : observer.observed)];
  observer.fresh.clear();
  const styles = observed.map(element => element.getAttribute('style'));
  const entries = observed.map(target => {
    const height = heightAt(logicalIndex(target.closest('tr')!));
    return {
      target,
      borderBoxSize: [{blockSize: height, inlineSize: 112}],
      contentBoxSize: [{blockSize: height, inlineSize: 112}],
      contentRect: {height, width: 112},
    } as unknown as ResizeObserverEntry;
  });
  await act(async () => {
    observer.callback(entries, observer as unknown as ResizeObserver);
  });
  // A style write on an observed element in the callback makes a ResizeObserver loop.
  expect(observed.map(element => element.getAttribute('style'))).toEqual(
    styles,
  );
}

function jump() {
  fireEvent.click(screen.getByRole('button', {name: 'Jump'}));
  frame();
}

describe('Table Infinity measured rows', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    FakeResizeObserver.current = null;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts rows at the estimate, then gives each the height its measured cell renders at', async () => {
    render(<Fixture measuredColumnIndex={0} />);
    const rows = [...body().rows];
    expect(rows.slice(0, 2).map(heightOf)).toEqual(['32px', '32px']);
    await measure(index => (index % 2 === 0 ? 30 : 50));
    expect(rows.slice(0, 4).map(heightOf)).toEqual([
      '30px',
      '50px',
      '30px',
      '50px',
    ]);
    fireEvent.wheel(viewport(), {deltaY: 40});
    frame();
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1.2');
    expect(body().style.translate).toBe('0px -40px');
  });

  it('measures a hidden, inert copy of the measured column in every row', async () => {
    render(<Fixture measuredColumnIndex={2} />);
    expect(copies()).toHaveLength(body().rows.length);
    for (const copy of copies()) {
      expect(copy).toHaveAttribute('aria-hidden', 'true');
      expect(copy).toHaveAttribute('inert');
      expect(copy).not.toHaveAttribute('aria-colindex');
      const index = logicalIndex(copy.closest('tr')!);
      expect(copy).toHaveTextContent(`R${index + 1} C3`);
    }
    const headerCells = table().tHead!.rows[0].cells;
    const header = headerCells[headerCells.length - 1];
    expect(header).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByRole('columnheader')).toHaveLength(
      table().querySelectorAll('thead th').length - 1,
    );
    await measure(() => 64);
    const first = body().rows[0];
    expect(within(table()).getByRole('cell', {name: 'R1 C3'})).toBeVisible();
    // Columns scroll far away from column 3; the copy stays, so the height holds.
    fireEvent.wheel(viewport(), {deltaX: 300_000});
    frame();
    expect(copies()).toHaveLength(body().rows.length);
    expect(body().rows[0]).toBe(first);
    expect(heightOf(first)).toBe('64px');
    expect(
      within(table()).queryByRole('cell', {name: 'R1 C3'}),
    ).not.toBeInTheDocument();
  });

  it('keeps the top row and its offset when rows change height, clamped when it shrinks', async () => {
    render(<Fixture measuredColumnIndex={0} />);
    jump();
    fireEvent.wheel(viewport(), {deltaY: 20});
    frame();
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1000.625');
    // Rows above the top row grow, and the top row grows: its offset stays.
    await measure(index => (index < 1_000 ? 90 : 40));
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1000.5');
    // Rows 996 to 999 measure 360 px, and the top row is 20 px in.
    expect(body().style.translate).toBe('0px -380px');
    // The top row shrinks below its offset, so the position moves to the next row.
    await measure(index => (index === 1_000 ? 16 : 40));
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1001');
  });

  it('keeps a position at the end at the end when the last rows measure taller', async () => {
    render(<Fixture measuredColumnIndex={0} rowCount={50} />);
    fireEvent.keyDown(rowBar(), {key: 'End'});
    frame();
    await measure(index => (index > 45 ? 90 : 32));
    expect(rowBar().getAttribute('aria-valuenow')).toBe(
      rowBar().getAttribute('aria-valuemax'),
    );
    expect(Number(rowBar().getAttribute('aria-valuemax'))).toBeCloseTo(
      46 + 40 / 90,
    );
  });

  it('extends the window before paint when rows shrink and uncover the viewport', async () => {
    render(<Fixture measuredColumnIndex={0} />);
    const mounted = body().rows.length;
    const observed = FakeResizeObserver.current!.observed.size;
    await measure(() => 16);
    // No frame ran: the rows that now show are mounted before the browser paints.
    expect(body().rows.length).toBeGreaterThan(mounted);
    // Their copies are observed on the next frame, outside this observer delivery.
    expect(FakeResizeObserver.current!.observed.size).toBe(observed);
    frame();
    expect(FakeResizeObserver.current!.observed.size).toBe(body().rows.length);
  });

  it('floors measured heights at the minimum row height', async () => {
    render(<Fixture measuredColumnIndex={0} minimumRowHeight={20} />);
    await measure(() => 4);
    expect(heightOf(body().rows[0])).toBe('20px');
  });

  it('rewrites the row heights that React keeps, when rows stop being measured', async () => {
    const {rerender} = render(<Fixture measuredColumnIndex={0} />);
    await measure(() => 50);
    expect(body().rows[0].style.blockSize).toBe('50px');
    rerender(<Fixture />);
    await act(async () => {});
    expect(body().rows[0].style.blockSize).toBe('');
    expect(heightOf(body().rows[0])).toBe('32px');
    expect(copies()).toHaveLength(0);
  });

  it('starts over for a new data generation and keeps measurements for a new size generation', async () => {
    const {rerender} = render(
      <Fixture measuredColumnIndex={0} dataGeneration={Number.NaN} />,
    );
    await measure(() => 50);
    rerender(
      <Fixture
        measuredColumnIndex={0}
        dataGeneration={Number.NaN}
        sizeGeneration={2}
      />,
    );
    await act(async () => {});
    expect(heightOf(body().rows[0])).toBe('50px');
    rerender(
      <Fixture measuredColumnIndex={0} dataGeneration="b" sizeGeneration={2} />,
    );
    await act(async () => {});
    expect(heightOf(body().rows[0])).toBe('32px');
    expect(rowBar()).toHaveAttribute('aria-valuemax', '999999990');
  });

  it('measures the mounted rows again for a new data generation or measured column', async () => {
    const {rerender} = render(
      <Fixture measuredColumnIndex={0} dataGeneration="a" />,
    );
    await measure(() => 20, {onlyFresh: true});
    expect(heightOf(body().rows[0])).toBe('20px');
    rerender(<Fixture measuredColumnIndex={0} dataGeneration="b" />);
    await act(async () => {});
    await measure(() => 44, {onlyFresh: true});
    expect(heightOf(body().rows[0])).toBe('44px');
    rerender(<Fixture measuredColumnIndex={1} dataGeneration="b" />);
    await act(async () => {});
    await measure(() => 64, {onlyFresh: true});
    expect(heightOf(body().rows[0])).toBe('64px');
  });

  it('measures again when the data generation changes type, as Object.is tells', async () => {
    const {rerender} = render(
      <Fixture measuredColumnIndex={0} dataGeneration={1} />,
    );
    await measure(() => 20, {onlyFresh: true});
    rerender(<Fixture measuredColumnIndex={0} dataGeneration="1" />);
    await act(async () => {});
    expect(heightOf(body().rows[0])).toBe('32px');
    await measure(() => 44, {onlyFresh: true});
    expect(heightOf(body().rows[0])).toBe('44px');
  });

  it('keeps measurements when a render with a new data generation is discarded', async () => {
    let measured: TableInfinityMeasuredRows | null = null;
    const props = {
      measuredColumnIndex: 0,
      dataGeneration: 'a',
      onMeasuredRows: (value: TableInfinityMeasuredRows) => {
        measured = value;
      },
    };
    const {rerender} = render(<Fixture {...props} />);
    await measure(() => 20, {onlyFresh: true});
    expect(heightOf(body().rows[0])).toBe('20px');
    // A transition renders with 'b', suspends, and never commits.
    measured!.rowSize(32, 'b')(0);
    rerender(<Fixture {...props} />);
    await act(async () => {});
    expect(heightOf(body().rows[0])).toBe('20px');
    // Later measurements still reach the committed rows.
    await measure(() => 24);
    expect(heightOf(body().rows[0])).toBe('24px');
  });

  it('adds the row scrollbar when measured rows outgrow the viewport', async () => {
    render(
      <Fixture measuredColumnIndex={0} rowCount={8} viewportHeight={360} />,
    );
    expect(
      screen.queryByRole('scrollbar', {name: 'Scroll rows'}),
    ).not.toBeInTheDocument();
    await measure(() => 80);
    expect(
      screen.getByRole('scrollbar', {name: 'Scroll rows'}),
    ).toHaveAttribute('aria-valuemax', String(8 - 360 / 80));
  });

  it('sizes the row thumb from the measured rows', async () => {
    render(
      <Fixture measuredColumnIndex={0} rowCount={8} viewportHeight={360} />,
    );
    await measure(() => 220);
    const thumb = screen.getByRole('scrollbar', {name: 'Scroll rows'});
    // 360 px of 8 × 220 px rows: a 73.6 px thumb, not the whole 360 px track.
    expect(thumb.getAttribute('style') ?? '').toContain('73.6');
  });

  it('measures rows again where the window moves row elements without row keys', async () => {
    render(<Fixture measuredColumnIndex={0} hasRowKeys={false} />);
    await measure(() => 50, {onlyFresh: true});
    const element = body().rows[5];
    expect(heightOf(element)).toBe('50px');
    jump();
    expect(body().rows[5]).toBe(element);
    await measure(() => 44, {onlyFresh: true});
    expect(heightOf(element)).toBe('44px');
  });

  it('keeps the measured top row when measuring stops and starts again', async () => {
    const {rerender} = render(<Fixture measuredColumnIndex={0} />);
    jump();
    await measure(() => 80);
    rerender(<Fixture rowHeight={72} />);
    await act(async () => {});
    fireEvent.wheel(viewport(), {deltaY: 40});
    frame();
    expect(Number(rowBar().getAttribute('aria-valuenow'))).toBeCloseTo(
      1_000 + 40 / 72,
    );
    // Back to measured rows: row 1,000 measured 80 px, so 40 px into it still fits.
    rerender(<Fixture measuredColumnIndex={0} />);
    await act(async () => {});
    expect(rowBar()).toHaveAttribute('aria-valuenow', '1000.5');
  });

  it('counts a copy reported at 0 px at the minimum row height', async () => {
    render(<Fixture measuredColumnIndex={0} />);
    await measure(index => (index === 1 ? 0 : 20));
    expect([...body().rows].slice(0, 3).map(heightOf)).toEqual([
      '20px',
      '16px',
      '20px',
    ]);
  });

  it('restores the row scrollbar maximum when rows stop being measured', async () => {
    const {rerender} = render(
      <Fixture measuredColumnIndex={0} rowCount={12} />,
    );
    expect(rowBar()).toHaveAttribute('aria-valuemax', '2');
    await measure(() => 64);
    expect(rowBar()).not.toHaveAttribute('aria-valuemax', '2');
    rerender(<Fixture rowCount={12} />);
    await act(async () => {});
    frame();
    expect(rowBar()).toHaveAttribute('aria-valuemax', '2');
  });

  it('puts the geometry height back on a row element that now shows another row', async () => {
    render(<Fixture measuredColumnIndex={0} hasRowKeys={false} />);
    const element = body().rows[5];
    await measure(() => 50);
    expect(heightOf(element)).toBe('50px');
    jump();
    // Without row keys, the element stays and shows an unmeasured row.
    expect(body().rows[5]).toBe(element);
    expect(logicalIndex(element)).toBe(1_001);
    expect(heightOf(element)).toBe('32px');
  });

  it('keeps the mounted cells, copies included, within the cell budget after rows shrink', async () => {
    render(
      <Fixture
        measuredColumnIndex={0}
        rowHeight={40}
        viewportHeight={2_160}
        viewportWidth={3_840}
      />,
    );
    const cells = () => table().querySelectorAll('td, th').length;
    expect(cells()).toBeLessThanOrEqual(16_384);
    await measure(() => 1);
    frame();
    expect(cells()).toBeLessThanOrEqual(16_384);
  });

  it('rejects a measured column index outside the columns', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const index of [-1, 1.5]) {
      expect(() => render(<Fixture measuredColumnIndex={index} />)).toThrow(
        `Table Infinity measured rows need a whole column index of 0 or more, got ${index}.`,
      );
    }
    expect(() => render(<Fixture measuredColumnIndex={1_000_000} />)).toThrow(
      'Table Infinity measured rows need a column index below columnCount (1000000), got 1000000.',
    );
  });
});

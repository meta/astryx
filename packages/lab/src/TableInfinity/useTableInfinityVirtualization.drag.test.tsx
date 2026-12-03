// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {InfinityScrollbar} from './InfinityScrollbar';
import {useTableInfinityVirtualization} from './useTableInfinityVirtualization';

type Row = {id: number};
const getRow = (index: number): Row => ({id: index});
const getColumn = (index: number): TableColumn<Row> => ({
  key: String(index),
  header: `Column ${index + 1}`,
  renderCell: row => `R${row.id + 1} C${index + 1}`,
});

function Fixture({
  rowCount = 1_000_000_000,
  columnCount = 1_000_000,
}: {
  rowCount?: number;
  columnCount?: number;
}) {
  const infinity = useTableInfinityVirtualization({
    rowCount,
    columnCount,
    rowHeight: 32,
    columnWidth: 112,
    viewportHeight: 320,
    viewportWidth: 448,
    headerHeight: 36,
    viewportLabel: 'Table viewport',
    rowScrollbarLabel: 'Scroll rows',
    columnScrollbarLabel: 'Scroll columns',
    getRow,
    getColumn,
  });
  return (
    <>
      <button onClick={() => infinity.scrollToCell(rowCount / 2, 0)}>
        Middle
      </button>
      <Table {...infinity.tableProps} idKey="id" aria-label="Archive" />
    </>
  );
}

const table = () =>
  screen.getByRole<HTMLTableElement>('table', {name: 'Archive'});
const mountedRows = () => table().tBodies[0].rows.length;
const mountedColumns = () => table().tHead!.rows[0].cells.length;
const thumb = (name: 'Scroll rows' | 'Scroll columns') => {
  const element = screen.getByRole('scrollbar', {name});
  if (
    !('setPointerCapture' in element) ||
    !vi.isMockFunction(element.setPointerCapture)
  ) {
    // jsdom dispatches pointer events but does not implement pointer capture.
    Object.defineProperty(element, 'setPointerCapture', {value: vi.fn()});
  }
  return element;
};

function frame() {
  act(() => vi.advanceTimersToNextFrame());
}

let lateBy = 0;
/** Moves the time without running a frame, as on a page whose frames come late. */
function wait(ms: number) {
  lateBy += ms;
}

// The viewport shows 10 rows of 32 px; the full window adds 4 each side.
const VISIBLE_ROWS = 10;
const FULL_ROWS = 14;
const FULL_ROWS_INSIDE = 18;

describe('Table Infinity thumb drags', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    lateBy = 0;
    const now = Date.now.bind(Date);
    vi.spyOn(Date, 'now').mockImplementation(() => now() + lateBy);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('mounts only the visible rows when a drag leaves the mounted window, and keeps the column window', () => {
    render(<Fixture />);
    expect(mountedRows()).toBe(FULL_ROWS);
    const columns = mountedColumns();
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    frame();
    expect(Number(rows.getAttribute('aria-valuenow'))).toBeGreaterThan(1e8);
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    expect(mountedColumns()).toBe(columns);
    // Every visible row is still mounted: no blank frame.
    const value = Number(rows.getAttribute('aria-valuenow'));
    const body = table().tBodies[0].rows;
    expect(body[0]).toHaveAttribute(
      'aria-rowindex',
      String(Math.floor(value) + 2),
    );
    expect(Number(body[body.length - 1].getAttribute('aria-rowindex'))).toBe(
      Math.ceil(value + VISIBLE_ROWS) - 1 + 2,
    );
  });

  it('brings the overscan back once the thumb rests for 100 ms and 3 frames', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    frame();
    const partial = mountedRows();
    expect(partial).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    const full = FULL_ROWS_INSIDE + (partial > VISIBLE_ROWS ? 1 : 0);
    // 3 still frames are not enough within 100 ms.
    frame();
    frame();
    frame();
    expect(mountedRows()).toBe(partial);
    for (let ms = 48; ms < 100; ms += 16) {
      frame();
    }
    expect(mountedRows()).toBe(full);
    // 100 ms are not enough within fewer than 3 frames.
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 74});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    wait(200);
    frame();
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    frame();
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS_INSIDE);
  });

  it('keeps the visible-only window while a slow page keeps moving the thumb', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    for (let step = 1; step <= 6; step++) {
      fireEvent.pointerMove(rows, {pointerId: 1, clientY: step * 23});
      // Frames come 150 ms apart, after each move.
      wait(134);
      frame();
      expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    }
  });

  it('brings the overscan back on the frame after the thumb loses capture', () => {
    // Browsers fire lostpointercapture after a release and after a cancel.
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    fireEvent.lostPointerCapture(rows, {pointerId: 1});
    frame();
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS);
  });

  it('brings the overscan back when the pointer moves but the thumb stays at the end', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 10_000});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    // The pointer keeps moving past the end of the track; the thumb does not.
    for (let step = 1; step <= 8; step++) {
      fireEvent.pointerMove(rows, {pointerId: 1, clientY: 10_000 + step * 10});
      frame();
    }
    expect(mountedRows()).toBe(FULL_ROWS);
  });

  it('rests each thumb on its own clock while the other thumb keeps moving', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    const columns = thumb('Scroll columns');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    fireEvent.pointerDown(columns, {button: 0, pointerId: 2, clientX: 0});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    // The column thumb keeps jumping each frame; the row thumb rests.
    for (let step = 1; step <= 8; step++) {
      fireEvent.pointerMove(columns, {pointerId: 2, clientX: step * 61});
      frame();
    }
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS_INSIDE);
    expect(mountedColumns()).toBeLessThanOrEqual(5);
  });

  it('brings the row overscan back on release while the column thumb keeps moving', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    const columns = thumb('Scroll columns');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerDown(columns, {button: 0, pointerId: 2, clientX: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    fireEvent.lostPointerCapture(rows, {pointerId: 1});
    fireEvent.pointerMove(columns, {pointerId: 2, clientX: 61});
    frame();
    fireEvent.pointerMove(columns, {pointerId: 2, clientX: 122});
    frame();
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS_INSIDE);
  });

  it('mounts the full row window for a wheel move after a jump while the thumb is held', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    // One pixel keeps every visible row inside the visible-only window.
    fireEvent.wheel(screen.getByRole('group', {name: 'Table viewport'}), {
      deltaY: 1,
    });
    frame();
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS_INSIDE);
  });

  it('keeps the visible-only rows when a horizontal wheel move arrives in the jump frame', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    fireEvent.wheel(screen.getByRole('group', {name: 'Table viewport'}), {
      deltaX: 20,
    });
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
  });

  it('mounts only the visible rows on a row-thumb jump while the column thumb is also held', () => {
    render(<Fixture />);
    const columns = thumb('Scroll columns');
    const rows = thumb('Scroll rows');
    const before = mountedColumns();
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerDown(columns, {button: 0, pointerId: 2, clientX: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 37});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    expect(mountedColumns()).toBe(before);
  });

  it('ends a drag when its scrollbar unmounts mid-drag', () => {
    const onDragEnd = vi.fn();
    const {unmount} = render(
      <InfinityScrollbar
        geometry={{itemCount: 1_000, itemHeight: 32, viewportHeight: 320}}
        controls="viewport"
        label="Scroll rows"
        thumbHeight={24}
        thumbRef={{current: null}}
        readInlineSign={() => 1}
        navigate={() => true}
        move={() => true}
        step={() => true}
        onDragStart={() => {}}
        onDrag={() => true}
        onDragEnd={onDragEnd}
        readFraction={() => 0}
      />,
    );
    fireEvent.pointerDown(thumb('Scroll rows'), {
      button: 0,
      pointerId: 1,
      clientY: 0,
    });
    unmount();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('mounts only the visible columns on a column drag, and keeps the row window', () => {
    render(<Fixture />);
    const rows = mountedRows();
    const columns = thumb('Scroll columns');
    const before = mountedColumns();
    fireEvent.pointerDown(columns, {button: 0, pointerId: 2, clientX: 0});
    fireEvent.pointerMove(columns, {pointerId: 2, clientX: 61});
    frame();
    expect(mountedColumns()).toBeLessThan(before);
    expect(mountedColumns()).toBeLessThanOrEqual(5);
    expect(mountedRows()).toBe(rows);
  });

  it('mounts the full window for a small drag move right after a jump', () => {
    render(<Fixture rowCount={150} />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 60});
    frame();
    expect(mountedRows()).toBeLessThanOrEqual(VISIBLE_ROWS + 1);
    fireEvent.pointerMove(rows, {pointerId: 1, clientY: 61});
    frame();
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS_INSIDE);
  });

  it('mounts the full window for a drag move that overlaps the mounted window', () => {
    render(<Fixture rowCount={60} />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    // About 3.6 rows a move: the next window shares rows with the mounted one.
    for (let step = 1; step <= 4; step++) {
      fireEvent.pointerMove(rows, {pointerId: 1, clientY: step * 19});
      frame();
      expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS);
    }
  });

  it('keeps the full window for keyboard, wheel and jumps while a thumb is held still', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.pointerDown(rows, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.click(screen.getByRole('button', {name: 'Middle'}));
    frame();
    expect(mountedRows()).toBe(FULL_ROWS_INSIDE);
    fireEvent.keyDown(rows, {key: 'End'});
    frame();
    expect(mountedRows()).toBe(FULL_ROWS);
    fireEvent.wheel(screen.getByRole('group', {name: 'Table viewport'}), {
      deltaY: -1e6,
    });
    frame();
    expect(mountedRows()).toBe(FULL_ROWS_INSIDE);
  });

  it('keeps the full window for wheel, keyboard, track press and jumps', () => {
    render(<Fixture />);
    const rows = thumb('Scroll rows');
    fireEvent.click(screen.getByRole('button', {name: 'Middle'}));
    frame();
    expect(mountedRows()).toBe(FULL_ROWS_INSIDE);
    fireEvent.keyDown(rows, {key: 'End'});
    frame();
    expect(mountedRows()).toBe(FULL_ROWS);
    fireEvent.wheel(screen.getByRole('group', {name: 'Table viewport'}), {
      deltaY: -1e6,
    });
    frame();
    expect(mountedRows()).toBe(FULL_ROWS_INSIDE);
    const track = rows.parentElement!;
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 12, 320),
    );
    fireEvent.pointerDown(track, {button: 0, pointerId: 3, clientY: 100});
    frame();
    expect(mountedRows()).toBeGreaterThanOrEqual(FULL_ROWS);
  });
});

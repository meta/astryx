// Copyright (c) Meta Platforms, Inc. and affiliates.

import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table, pixel, type TableColumn} from '@astryxdesign/core/Table';
import {useTableInfinityVirtualization} from './useTableInfinityVirtualization';

type Row = {id: number};
const getRow = (index: number): Row => ({id: index});
const getColumn = (index: number): TableColumn<Row> => ({
  key: String(index),
  width: pixel(112),
  header: `Column ${index + 1}`,
  renderCell: row => `R${row.id + 1} C${index + 1}`,
});
const geometry = {
  rowCount: 1_000_000_000,
  columnCount: 1_000_000,
  rowHeight: 32,
  columnWidth: 112,
  viewportHeight: 320,
  viewportWidth: 448,
  headerHeight: 36,
};

function Fixture({
  direction,
  viewportHeight = geometry.viewportHeight,
  rowCount = geometry.rowCount,
  columnCount = geometry.columnCount,
}: {
  direction?: 'rtl' | 'ltr';
  viewportHeight?: number;
  rowCount?: number;
  columnCount?: number;
}) {
  const infinity = useTableInfinityVirtualization({
    ...geometry,
    viewportHeight,
    rowCount,
    columnCount,
    direction,
    viewportLabel: 'Table viewport',
    rowScrollbarLabel: 'Scroll rows',
    columnScrollbarLabel: 'Scroll columns',
    getRow,
    getColumn,
  });
  return (
    <>
      <button onClick={() => infinity.scrollToCell(500_000_000, 500_000)}>
        Middle
      </button>
      <Table {...infinity.tableProps} idKey="id" aria-label="Archive" />
    </>
  );
}

function frame() {
  act(() => vi.advanceTimersToNextFrame());
}

function verifyCell(row: number, column: number) {
  const table = screen.getByRole('table', {name: 'Archive'});
  const cell = within(table).getByText(`R${row} C${column}`).closest('td');
  expect(cell).toHaveAttribute('aria-colindex', String(column));
  expect(cell?.parentElement).toHaveAttribute('aria-rowindex', String(row + 1));
}

describe('Table Infinity window', () => {
  it('mounts a bounded native table and replaces both ranges in one frame', () => {
    vi.useFakeTimers();
    try {
      render(<Fixture />);
      const table = screen.getByRole('table', {name: 'Archive'});
      expect(table).toHaveAttribute('aria-rowcount', '1000000001');
      expect(table).toHaveAttribute('aria-colcount', '1000000');
      verifyCell(1, 1);
      fireEvent.click(screen.getByRole('button', {name: 'Middle'}));
      frame();
      verifyCell(500_000_001, 500_001);
      expect(table.querySelectorAll('tbody td').length).toBeLessThanOrEqual(
        247,
      );

      const viewport = screen.getByRole('group', {name: 'Table viewport'});
      const anchor = within(table).getByText('R500000001 C500001');
      expect(fireEvent.wheel(viewport, {deltaX: 1.25, deltaY: 2.5})).toBe(
        false,
      );
      frame();
      expect(within(table).getByText('R500000001 C500001')).toBe(anchor);
      expect(table.style.translate).toBe('-449.25px 0px');
      expect(table.querySelector('tbody')?.style.translate).toBe(
        '0px -130.5px',
      );
      expect(
        fireEvent.wheel(viewport!, {deltaX: 800, deltaY: 600, ctrlKey: true}),
      ).toBe(true);
      frame();
      expect(table.style.translate).toBe('-449.25px 0px');
      fireEvent.wheel(viewport!, {deltaX: 1_120, deltaY: 640});
      frame();
      verifyCell(500_000_021, 500_011);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('pan', () => {
    const COARSE = /\(\s*pointer\s*:\s*coarse\s*\)/;
    let originalMatchMedia: typeof window.matchMedia;
    let clock = 0;

    beforeEach(() => {
      originalMatchMedia = window.matchMedia;
      window.matchMedia = (query: string) =>
        ({
          matches: COARSE.test(query),
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList;
      clock = 0;
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
      window.matchMedia = originalMatchMedia;
    });

    function touch(
      type: string,
      target: EventTarget,
      x: number,
      y: number,
      isLift = false,
    ) {
      clock += 16;
      const event = new Event(type, {bubbles: true, cancelable: true});
      const entry = {identifier: 1, clientX: x, clientY: y, target};
      Object.defineProperty(event, 'changedTouches', {value: [entry]});
      Object.defineProperty(event, 'touches', {value: isLift ? [] : [entry]});
      Object.defineProperty(event, 'timeStamp', {value: clock});
      act(() => {
        target.dispatchEvent(event);
      });
    }

    function pointer(
      type: string,
      target: EventTarget,
      pointerType: 'mouse' | 'pen',
      x: number,
      y: number,
    ) {
      clock += 16;
      const event = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 7,
        pointerType,
        isPrimary: true,
        clientX: x,
        clientY: y,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
      });
      Object.defineProperty(event, 'timeStamp', {value: clock});
      act(() => {
        target.dispatchEvent(event);
      });
    }

    // The table's inline translate and the body's block translate, in px.
    function readOffset() {
      const table = screen.getByRole('table', {name: 'Archive'});
      const inline = parseFloat(table.style.translate || '0');
      const block = parseFloat(
        (table.querySelector('tbody')?.style.translate ?? '0px 0px').split(
          ' ',
        )[1] ?? '0',
      );
      return {inline, block};
    }

    it.each(['ltr', 'rtl'] as const)(
      'in %s, once a finger drag begins, the table follows each move one to one',
      direction => {
        render(<Fixture direction={direction} />);
        const viewport = screen.getByRole('group', {name: 'Table viewport'});
        // Forward along the inline axis: physical right in LTR, left in RTL.
        const forward = direction === 'rtl' ? -1 : 1;
        touch('touchstart', viewport, 300, 300);
        touch('touchmove', viewport, 300 - 20 * forward, 280);
        frame();
        const begun = readOffset();
        // The finger moves against the content, as on a native scroller.
        touch('touchmove', viewport, 300 - 40 * forward, 250);
        frame();
        const moved = readOffset();
        expect(moved.block - begun.block).toBe(-30);
        expect(moved.inline - begun.inline).toBe(-20 * forward);
      },
    );

    it('pans again after a drag whose finger lifts outside the table', () => {
      render(<Fixture />);
      const viewport = screen.getByRole('group', {name: 'Table viewport'});
      touch('touchstart', viewport, 300, 300);
      touch('touchmove', viewport, 300, 200);
      touch('touchmove', document.body, 300, 20);
      touch('touchend', document.body, 300, 20, true);
      frame();
      const afterFirst = readOffset();
      touch('touchstart', viewport, 300, 300);
      touch('touchmove', viewport, 300, 280);
      frame();
      const begun = readOffset();
      touch('touchmove', viewport, 300, 250);
      frame();
      expect(afterFirst.block).not.toBe(0);
      expect(readOffset().block - begun.block).toBe(-30);
    });

    it('pans for a pen drag and not for a mouse drag', () => {
      render(<Fixture />);
      const viewport = screen.getByRole('group', {name: 'Table viewport'});
      pointer('pointerdown', viewport, 'mouse', 300, 300);
      pointer('pointermove', viewport, 'mouse', 300, 200);
      pointer('pointerup', viewport, 'mouse', 300, 200);
      frame();
      expect(readOffset().block).toBe(0);

      pointer('pointerdown', viewport, 'pen', 300, 300);
      pointer('pointermove', viewport, 'pen', 300, 280);
      frame();
      const begun = readOffset();
      pointer('pointermove', viewport, 'pen', 300, 250);
      frame();
      expect(readOffset().block - begun.block).toBe(-30);
      pointer('pointerup', viewport, 'pen', 300, 250);
    });
  });

  it('inherits the document direction unless an explicit direction is supplied', () => {
    const {rerender} = render(
      <div dir="rtl" aria-label="RTL host">
        <Fixture />
      </div>,
    );
    const host = screen.getByLabelText('RTL host');
    const viewport = screen.getByRole('group', {name: 'Table viewport'});
    expect(viewport.closest('[dir]')).toBe(host);

    rerender(
      <div dir="rtl" aria-label="RTL host">
        <Fixture direction="ltr" />
      </div>,
    );
    expect(viewport.closest('[dir]')).not.toBe(host);
    expect(viewport.closest('[dir]')).toHaveAttribute('dir', 'ltr');
  });

  it('uses the new direction after the host changes without remounting', async () => {
    const computedStyle = window.getComputedStyle.bind(window);
    // The DOM test environment does not compute inherited direction.
    const directionStyle = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((node, pseudo) => {
        const style = computedStyle(node, pseudo);
        if (style.direction !== '') {
          return style;
        }
        Object.defineProperty(style, 'direction', {
          value: node.matches(':dir(rtl)') ? 'rtl' : 'ltr',
        });
        return style;
      });
    vi.useFakeTimers();
    try {
      const {rerender} = render(
        <div dir="ltr" style={{direction: 'ltr'}}>
          <Fixture />
        </div>,
      );
      const scrollbar = screen.getByRole('scrollbar', {name: 'Scroll columns'});
      rerender(
        <div dir="rtl" style={{direction: 'rtl'}}>
          <Fixture />
        </div>,
      );
      await act(async () => {});
      expect(screen.getByRole('scrollbar', {name: 'Scroll columns'})).toBe(
        scrollbar,
      );
      fireEvent.keyDown(scrollbar, {key: 'ArrowLeft'});
      frame();
      expect(scrollbar).toHaveAttribute('aria-valuenow', '1');
      fireEvent.wheel(screen.getByRole('group', {name: 'Table viewport'}), {
        deltaX: -112,
      });
      frame();
      expect(scrollbar).toHaveAttribute('aria-valuenow', '2');
      expect(screen.getByRole('table', {name: 'Archive'}).style.translate).toBe(
        '224px 0px',
      );
    } finally {
      vi.useRealTimers();
      directionStyle.mockRestore();
    }
  });

  it.each([
    {
      label: 'Scroll rows',
      trackPoint: {clientY: 260},
      start: {clientY: 270},
      end: {clientY: -50},
      translation: '0px -128px',
    },
    {
      label: 'Scroll columns',
      trackPoint: {clientX: 224},
      start: {clientX: 200},
      end: {clientX: 648},
      translation: '448px 0px',
    },
  ])(
    'moves $label by track press and thumb drag in RTL',
    ({label, trackPoint, start, end, translation}) => {
      vi.useFakeTimers();
      try {
        render(<Fixture direction="rtl" rowCount={18} columnCount={12} />);
        const thumb = screen.getByRole('scrollbar', {name: label});
        const track = thumb.parentElement;
        if (!track) {
          throw new Error('The scrollbar has no track.');
        }
        const table = screen.getByRole('table', {name: 'Archive'});
        const vertical = label === 'Scroll rows';
        const layer = vertical ? table.querySelector('tbody') : table;
        vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
          new DOMRect(0, 100, 448, 320),
        );
        const capture = vi.fn();
        // jsdom dispatches pointer events but does not implement pointer capture.
        Object.defineProperty(thumb, 'setPointerCapture', {value: capture});

        fireEvent.pointerDown(track, {button: 0, pointerId: 1, ...trackPoint});
        frame();
        expect(thumb).toHaveAttribute('aria-valuenow', '4');
        expect(layer?.style.translate).toBe(translation);

        fireEvent.pointerDown(thumb, {button: 0, pointerId: 2, ...start});
        expect(capture).toHaveBeenCalledWith(2);
        fireEvent.pointerMove(thumb, {pointerId: 2, ...end});
        fireEvent.lostPointerCapture(thumb, {pointerId: 2});
        frame();
        expect(thumb).toHaveAttribute('aria-valuenow', '0');
        expect(layer?.style.translate).toBe('0px 0px');
        expect(thumb).toHaveFocus();
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('rejects a viewport whose largest window exceeds the mounted cell budget', () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    function Wide() {
      useTableInfinityVirtualization({
        ...geometry,
        rowHeight: 16,
        columnWidth: 24,
        viewportHeight: 2_160,
        viewportWidth: 3_840,
        viewportLabel: 'Table viewport',
        rowScrollbarLabel: 'Scroll rows',
        columnScrollbarLabel: 'Scroll columns',
        getRow,
        getColumn,
      });
      return null;
    }
    try {
      expect(() => render(<Wide />)).toThrow(
        'Table Infinity viewport exceeds the mounted cell budget.',
      );
    } finally {
      consoleError.mockRestore();
    }
  });

  it('announces the full range of a partially overflowing row', () => {
    vi.useFakeTimers();
    try {
      render(<Fixture rowCount={10} viewportHeight={310} />);
      const scrollbar = screen.getByRole('scrollbar', {name: 'Scroll rows'});
      expect(scrollbar).toHaveAttribute('aria-valuemin', '0');
      expect(Number(scrollbar.getAttribute('aria-valuemax'))).toBeGreaterThan(
        0,
      );
      expect(scrollbar).toHaveAttribute('aria-valuenow', '0');
      fireEvent.keyDown(scrollbar, {key: 'End'});
      frame();
      expect(scrollbar.getAttribute('aria-valuenow')).toBe(
        scrollbar.getAttribute('aria-valuemax'),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves the inline scrollbar logically in RTL and keeps axes independent', () => {
    vi.useFakeTimers();
    try {
      render(<Fixture direction="rtl" />);
      const bar = screen.getByRole('scrollbar', {name: 'Scroll columns'});
      fireEvent.keyDown(bar, {key: 'ArrowLeft'});
      frame();
      expect(bar).toHaveAttribute('aria-valuenow', '1');
      const table = screen.getByRole('table', {name: 'Archive'});
      expect(table.style.translate).toBe('112px 0px');
      expect(
        screen.getByRole('scrollbar', {name: 'Scroll rows'}),
      ).toHaveAttribute('aria-valuenow', '0');
    } finally {
      vi.useRealTimers();
    }
  });
});

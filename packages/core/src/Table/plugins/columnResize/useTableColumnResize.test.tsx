// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableColumnResize.test.tsx
 * @input useTableColumnResize, Table, React testing utilities
 * @output Functional tests for the column resize plugin
 * @position Test file; validates resize behavior (handle, drag, keyboard, aria)
 */

import {describe, it, expect, vi, beforeAll} from 'vitest';
import {Suspense, startTransition, use, useState} from 'react';
import {act, render, screen, within, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Table} from '../../Table';
import {useTableColumnResize} from './useTableColumnResize';
import {useTableSelection} from '../selection/useTableSelection';
import {
  DEFAULT_FLEXIBLE_COLUMN_MIN_WIDTH,
  proportional,
  pixel,
} from '../../columnUtils';
import type {TableColumn} from '../../types';

// JSDOM doesn't implement pointer capture
beforeAll(() => {
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
});

// =============================================================================
// Test Data
// =============================================================================

interface TestItem extends Record<string, unknown> {
  id: string;
  name: string;
  role: string;
  team: string;
}

const testData: TestItem[] = [
  {id: '1', name: 'Alice', role: 'engineer', team: 'core'},
  {id: '2', name: 'Bob', role: 'admin', team: 'infra'},
  {id: '3', name: 'Charlie', role: 'designer', team: 'design'},
];

const testColumns: TableColumn<TestItem>[] = [
  {key: 'name', header: 'Name'},
  {key: 'role', header: 'Role'},
];

/** Pixel columns — both columns get handles and resize directly */
const pixelColumns: TableColumn<TestItem>[] = [
  {key: 'name', header: 'Name', width: pixel(200)},
  {key: 'role', header: 'Role', width: pixel(200)},
];

/**
 * Three width-less columns. Each of the first two resizes its neighbor, and
 * the trailing one flexes, so a drag never reports it.
 */
const flexibleColumns: TableColumn<TestItem>[] = [
  {key: 'name', header: 'Name'},
  {key: 'role', header: 'Role'},
  {key: 'team', header: 'Team'},
];

/** The same three columns, declared proportional instead of width-less */
const proportionalColumns: TableColumn<TestItem>[] = flexibleColumns.map(
  column => ({...column, width: proportional(1)}),
);

// =============================================================================
// Test Helpers
// =============================================================================

const EMPTY_WIDTHS: Record<string, number> = {};

function ResizeTable({
  columnWidths: initialWidths = EMPTY_WIDTHS,
  onColumnResizeEnd,
  onUpdates,
  minWidth,
  maxWidth,
  columns: columnsProp = testColumns,
}: {
  columnWidths?: Record<string, number>;
  onColumnResizeEnd?: (event: {columnKey: string; newWidth: number}) => void; // spy receives single entry
  /** Every column the commit reports, for a resize that moves more than one */
  onUpdates?: (updates: Record<string, number>) => void;
  minWidth?: number;
  maxWidth?: number;
  columns?: TableColumn<TestItem>[];
}) {
  const [columnWidths, setColumnWidths] = useState(initialWidths);

  const resizePlugin = useTableColumnResize<TestItem>({
    columnWidths,
    onColumnResizeEnd: updates => {
      setColumnWidths(prev => ({...prev, ...updates}));
      onUpdates?.(updates);
      // Forward the first update entry to the single-column spy for test assertions
      const [[columnKey, newWidth]] = Object.entries(updates);
      onColumnResizeEnd?.({columnKey, newWidth});
    },
    minWidth,
    maxWidth,
    columns: columnsProp as TableColumn<Record<string, unknown>>[],
  });

  return (
    <Table
      data={testData}
      columns={columnsProp}
      idKey="id"
      plugins={{resize: resizePlugin}}
    />
  );
}

function getResizeHandles() {
  return screen.getAllByRole('separator');
}

/** Press, move and release one boundary, then let the commit render. */
function dragHandle(handle: HTMLElement, fromX: number, toX: number) {
  fireEvent.pointerDown(handle, {clientX: fromX, pointerId: 1});
  act(() => {
    window.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: toX,
        pointerId: 1,
        bubbles: true,
      }),
    );
    window.dispatchEvent(
      new PointerEvent('pointerup', {
        clientX: toX,
        pointerId: 1,
        bubbles: true,
      }),
    );
  });
}

// =============================================================================
// 6.1 Unit Tests — Hook Behavior
// =============================================================================

describe('useTableColumnResize', () => {
  describe('hook behavior', () => {
    it('renders resize handles in each header cell (pixel columns)', () => {
      render(<ResizeTable columns={pixelColumns} />);
      const handles = getResizeHandles();
      expect(handles).toHaveLength(2);
    });

    it('applies width override when columnWidths has entry', () => {
      render(<ResizeTable columnWidths={{name: 200}} />);
      const headerRow = screen.getAllByRole('row')[0];
      const headers = within(headerRow).getAllByRole('columnheader');
      // The first header (Name) should have width and maxWidth override
      // Note: minWidth may be overridden by BaseTable's column min-width logic
      expect(headers[0].style.width).toBe('200px');
      expect(headers[0].style.maxWidth).toBe('200px');
    });

    it('does not override width when columnWidths is empty', () => {
      render(<ResizeTable />);
      const headerRow = screen.getAllByRole('row')[0];
      const headers = within(headerRow).getAllByRole('columnheader');
      // No pixel override from the plugin — BaseTable sets a percentage width
      // for table-layout:fixed distribution, so width is not empty
      expect(headers[0].style.width).not.toBe('');
      expect(headers[0].style.width).not.toContain('px');
    });

    it('does not add user-select: none when not dragging', () => {
      render(<ResizeTable />);
      const table = screen.getByRole('table');
      expect(table.style.userSelect).not.toBe('none');
    });
  });

  // ===========================================================================
  // 6.2 Integration Tests — Resize Interaction
  // ===========================================================================

  describe('resize interaction', () => {
    it('calls onColumnResizeEnd after pointer drag', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];

      fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: 300,
          pointerId: 1,
          bubbles: true,
        }),
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          clientX: 300,
          pointerId: 1,
          bubbles: true,
        }),
      );

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 300,
      });
    });

    it('respects minWidth during drag', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 100}}
          onColumnResizeEnd={onResize}
          minWidth={80}
        />,
      );
      const handle = getResizeHandles()[0];

      // Drag left past minWidth
      fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: 50,
          pointerId: 1,
          bubbles: true,
        }),
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          clientX: 50,
          pointerId: 1,
          bubbles: true,
        }),
      );

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 80,
      });
    });

    it('respects maxWidth during drag', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
          maxWidth={300}
        />,
      );
      const handle = getResizeHandles()[0];

      fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: 600,
          pointerId: 1,
          bubbles: true,
        }),
      );
      window.dispatchEvent(
        new PointerEvent('pointerup', {
          clientX: 600,
          pointerId: 1,
          bubbles: true,
        }),
      );

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 300,
      });
    });

    it('does not call onColumnResizeEnd on Escape during drag', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable columnWidths={{name: 200}} onColumnResizeEnd={onResize} />,
      );
      const handle = getResizeHandles()[0];

      fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
      window.dispatchEvent(
        new PointerEvent('pointermove', {
          clientX: 300,
          pointerId: 1,
          bubbles: true,
        }),
      );
      // Cancel via pointerCancel
      window.dispatchEvent(
        new PointerEvent('pointercancel', {pointerId: 1, bubbles: true}),
      );

      expect(onResize).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // 6.3 Integration Tests — Table Rendering
  // ===========================================================================

  describe('table rendering', () => {
    it('composes with selection plugin', () => {
      function ComposedTable() {
        const [columnWidths, setColumnWidths] = useState<
          Record<string, number>
        >({});

        const resizePlugin = useTableColumnResize<TestItem>({
          columnWidths,
          onColumnResizeEnd: ({columnKey, newWidth}) => {
            setColumnWidths(prev => ({...prev, [columnKey]: newWidth}));
          },
        });

        const selectionPlugin = useTableSelection<TestItem>({
          getIsItemSelected: () => false,
          onSelectItem: () => {},
          onSelectAll: () => {},
          getIsAllSelected: () => false,
        });

        return (
          <Table
            data={testData}
            columns={testColumns}
            idKey="id"
            plugins={{resize: resizePlugin, selection: selectionPlugin}}
          />
        );
      }

      render(<ComposedTable />);

      // Both selection checkboxes and resize handles should be present
      const checkboxes = screen.getAllByRole('checkbox');
      expect(checkboxes.length).toBeGreaterThan(0);

      const handles = getResizeHandles();
      expect(handles).toHaveLength(2);
    });

    it('resized column persists across re-renders', () => {
      const {rerender} = render(<ResizeTable columnWidths={{name: 250}} />);
      const headerRow = screen.getAllByRole('row')[0];
      const headers = within(headerRow).getAllByRole('columnheader');
      expect(headers[0].style.width).toBe('250px');

      // Trigger re-render
      rerender(<ResizeTable columnWidths={{name: 250}} />);
      const headersAfter = within(screen.getAllByRole('row')[0]).getAllByRole(
        'columnheader',
      );
      expect(headersAfter[0].style.width).toBe('250px');
    });

    it('resets column width when key removed from columnWidths', () => {
      // Use a controlled component that passes columnWidths directly
      function ControlledResizeTable({
        columnWidths,
      }: {
        columnWidths: Record<string, number>;
      }) {
        const resizePlugin = useTableColumnResize<TestItem>({
          columnWidths,
        });
        return (
          <Table
            data={testData}
            columns={testColumns}
            idKey="id"
            plugins={{resize: resizePlugin}}
          />
        );
      }

      const {rerender} = render(
        <ControlledResizeTable columnWidths={{name: 250}} />,
      );
      const headers = within(screen.getAllByRole('row')[0]).getAllByRole(
        'columnheader',
      );
      expect(headers[0].style.width).toBe('250px');

      rerender(<ControlledResizeTable columnWidths={{}} />);
      const headersAfter = within(screen.getAllByRole('row')[0]).getAllByRole(
        'columnheader',
      );
      // Plugin override removed — falls back to BaseTable's percentage width
      expect(headersAfter[0].style.width).not.toContain('px');
    });
  });

  // ===========================================================================
  // 6.4 Keyboard Accessibility Tests
  // ===========================================================================

  describe('keyboard accessibility', () => {
    it('handle is focusable via Tab', async () => {
      const user = userEvent.setup();
      render(<ResizeTable />);
      const handle = getResizeHandles()[0];

      await user.tab();
      // Explicitly focus the handle
      handle.focus();
      expect(document.activeElement).toBe(handle);
    });

    it('ArrowRight resizes immediately on focus (no activation step)', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      // Arrow right commits immediately — no Enter activation needed
      fireEvent.keyDown(handle, {key: 'ArrowRight'});

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 210,
      });
    });

    it('ArrowLeft decreases width by 10px immediately', () => {
      const smallPixelColumns: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name', width: pixel(100)},
        {key: 'role', header: 'Role', width: pixel(100)},
      ];
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={smallPixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      fireEvent.keyDown(handle, {key: 'ArrowLeft'});

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 190,
      });
    });

    it('Shift+ArrowRight increases by 50px', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      fireEvent.keyDown(handle, {key: 'ArrowRight', shiftKey: true});

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 250,
      });
    });

    it('leaves shortcut chords to the browser instead of resizing', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      // Command or Alt with an arrow is history navigation and Control
      // with Home belongs to the page: no resize, and the key is not
      // cancelled, so the browser still gets it.
      for (const chord of [
        {key: 'ArrowLeft', metaKey: true},
        {key: 'ArrowRight', altKey: true},
        {key: 'Home', ctrlKey: true},
      ]) {
        expect(fireEvent.keyDown(handle, chord)).toBe(true);
      }
      expect(onResize).not.toHaveBeenCalled();
    });

    it('multiple arrow presses accumulate', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      fireEvent.keyDown(handle, {key: 'ArrowRight'});
      fireEvent.keyDown(handle, {key: 'ArrowRight'});
      fireEvent.keyDown(handle, {key: 'ArrowRight'});

      // Each press commits independently, building on the previous
      expect(onResize).toHaveBeenCalledTimes(3);
      expect(onResize).toHaveBeenLastCalledWith({
        columnKey: 'name',
        newWidth: 230, // 200 + 10 + 10 + 10
      });
    });

    it('Home key jumps to minimum width', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 300}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      fireEvent.keyDown(handle, {key: 'Home'});

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 200, // pixel(200) column min
      });
    });

    it('End key jumps to maximum width when finite', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
          maxWidth={500}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      fireEvent.keyDown(handle, {key: 'End'});

      expect(onResize).toHaveBeenCalledWith({
        columnKey: 'name',
        newWidth: 500,
      });
    });

    it('End key does nothing when maxWidth is Infinity', () => {
      const onResize = vi.fn();
      render(
        <ResizeTable
          columns={pixelColumns}
          columnWidths={{name: 200}}
          onColumnResizeEnd={onResize}
        />,
      );
      const handle = getResizeHandles()[0];
      handle.focus();

      fireEvent.keyDown(handle, {key: 'End'});

      expect(onResize).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // 6.5 ARIA Tests
  // ===========================================================================

  describe('ARIA attributes', () => {
    it('handle has role="separator"', () => {
      render(<ResizeTable />);
      const handles = getResizeHandles();
      expect(handles[0]).toHaveAttribute('role', 'separator');
    });

    it('handle has aria-orientation="vertical"', () => {
      render(<ResizeTable />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-orientation', 'vertical');
    });

    it('handle has aria-valuenow matching column width', () => {
      render(<ResizeTable columnWidths={{name: 200}} />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-valuenow', '200');
    });

    it('handle has a numeric aria-valuenow on initial render (before any width is measured)', () => {
      // A focusable role="separator" requires aria-valuenow per the ARIA spec.
      // Before the column width has been measured there is no override width, so
      // the handle must fall back to a defined numeric value (the column
      // minWidth) rather than omitting the attribute.
      render(<ResizeTable minWidth={80} />);
      const handle = getResizeHandles()[0];
      const valueNow = handle.getAttribute('aria-valuenow');
      expect(valueNow).not.toBeNull();
      expect(Number.isNaN(Number(valueNow))).toBe(false);
      expect(valueNow).toBe('80');
    });

    it('handle has aria-label with column header text', () => {
      render(<ResizeTable />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-label', 'Resize column Name');
    });

    it("names a node header's handle by the header's visible text (AR1)", () => {
      function Glyph() {
        return <svg aria-hidden />;
      }
      render(
        <ResizeTable
          columns={[
            {key: 'name', header: <span>Amount (EUR)</span>},
            {key: 'role', header: <Glyph />},
            {key: 'id', header: 'ID'},
          ]}
        />,
      );
      const [amount, role] = getResizeHandles();
      expect(amount).toHaveAttribute(
        'aria-label',
        'Resize column Amount (EUR)',
      );
      // A header with no text it renders through children falls back to the key.
      expect(role).toHaveAttribute('aria-label', 'Resize column role');
    });

    it("names a handle by its header's text as it reads, with inline markup joined", () => {
      render(
        <ResizeTable
          columns={[
            {
              key: 'name',
              header: (
                <span>
                  H<sub>2</sub>O level
                </span>
              ),
            },
            {key: 'role', header: 'Role'},
            {key: 'id', header: 'ID'},
          ]}
        />,
      );
      expect(getResizeHandles()[0]).toHaveAttribute(
        'aria-label',
        'Resize column H2O level',
      );
    });

    it("the handle never adds to its column header's name (AR1)", () => {
      render(<ResizeTable />);
      const headers = screen.getAllByRole('columnheader');
      // Named by its text alone: no handle name, no width value.
      expect(headers[0]).toHaveAccessibleName('Name');
      for (const header of headers) {
        expect(header.textContent).not.toBe('');
        expect(header).not.toHaveAccessibleName(/Resize column|\d{2,}/);
      }
      // The label stays inline, so the cell's ellipsis still reaches it.
      const labelId = headers[0].getAttribute('aria-labelledby')?.split(' ')[0];
      expect(labelId).toBeDefined();
      expect(document.getElementById(labelId ?? '')?.tagName).toBe('SPAN');
    });

    it('handle has aria-valuemin', () => {
      render(<ResizeTable minWidth={80} />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-valuemin', '80');
    });

    it('handle has aria-valuemax when finite', () => {
      render(<ResizeTable maxWidth={500} />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-valuemax', '500');
      // A real maximum needs no stand-in, so no value text either.
      expect(handle).not.toHaveAttribute('aria-valuetext');
    });

    it("announces its column's rendered width before any resize, not the minimum", () => {
      const original = HTMLElement.prototype.getBoundingClientRect;
      HTMLElement.prototype.getBoundingClientRect = function (
        this: HTMLElement,
      ) {
        if (this.tagName !== 'TH') {
          return original.call(this);
        }
        const width = 180.4;
        const height = 32;
        return {
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          width,
          height,
          right: width,
          bottom: height,
          toJSON: () => ({}),
        };
      };
      try {
        render(<ResizeTable minWidth={60} />);
        for (const handle of getResizeHandles()) {
          expect(handle).toHaveAttribute('aria-valuenow', '180');
          expect(handle).toHaveAttribute('aria-valuetext', '180 pixels');
        }
      } finally {
        HTMLElement.prototype.getBoundingClientRect = original;
      }
    });

    it('keeps the announced range holding a column rendered past its limits', () => {
      const original = HTMLElement.prototype.getBoundingClientRect;
      HTMLElement.prototype.getBoundingClientRect = function (
        this: HTMLElement,
      ) {
        if (this.tagName !== 'TH') {
          return original.call(this);
        }
        const width = 180.4;
        const height = 32;
        return {
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          width,
          height,
          right: width,
          bottom: height,
          toJSON: () => ({}),
        };
      };
      try {
        render(<ResizeTable minWidth={60} maxWidth={150} />);
        for (const handle of getResizeHandles()) {
          // The layout made the column 180 px, past its 150 px maximum.
          expect(handle).toHaveAttribute('aria-valuenow', '180');
          expect(
            Number(handle.getAttribute('aria-valuemax')),
          ).toBeGreaterThanOrEqual(180);
          expect(
            Number(handle.getAttribute('aria-valuemin')),
          ).toBeLessThanOrEqual(180);
        }
      } finally {
        HTMLElement.prototype.getBoundingClientRect = original;
      }
    });

    it('an unbounded column announces a finite maximum, never below its value, and its width in words', () => {
      render(<ResizeTable />);
      for (const handle of getResizeHandles()) {
        const now = Number(handle.getAttribute('aria-valuenow'));
        const min = Number(handle.getAttribute('aria-valuemin'));
        // ARIA's default maximum is 100, which a column wider than 100px
        // would read past.
        expect(handle).toHaveAttribute('aria-valuemax');
        const max = Number(handle.getAttribute('aria-valuemax'));
        expect(Number.isFinite(max)).toBe(true);
        expect(max).toBeGreaterThanOrEqual(now);
        expect(max).toBeGreaterThanOrEqual(min);
        expect(handle).toHaveAttribute('aria-valuetext', `${now} pixels`);
      }
    });

    it('says a fractional width as a whole number of pixels', () => {
      render(<ResizeTable columnWidths={{name: 202.656}} />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-valuetext', '203 pixels');
    });
  });

  // ===========================================================================
  // 6.6 Edge Cases
  // ===========================================================================

  describe('edge cases', () => {
    it('no columns → no crash', () => {
      function EmptyTable() {
        const resizePlugin = useTableColumnResize<TestItem>({});
        return (
          <Table data={[]} columns={[]} plugins={{resize: resizePlugin}} />
        );
      }

      expect(() => render(<EmptyTable />)).not.toThrow();
    });

    it('single column resize works', () => {
      const singleColumn: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name'},
      ];

      function SingleColumnTable() {
        const resizePlugin = useTableColumnResize<TestItem>({
          columnWidths: {name: 300},
        });
        return (
          <Table
            data={testData}
            columns={singleColumn}
            idKey="id"
            plugins={{resize: resizePlugin}}
          />
        );
      }

      render(<SingleColumnTable />);
      const handles = getResizeHandles();
      expect(handles).toHaveLength(1);
    });

    it('column reorder after resize — widths map correctly', () => {
      function ReorderTable() {
        const [cols, setCols] = useState(testColumns);
        const resizePlugin = useTableColumnResize<TestItem>({
          columnWidths: {name: 200, role: 150},
        });
        return (
          <div>
            <button type="button" onClick={() => setCols([...cols].reverse())}>
              Reorder
            </button>
            <Table
              data={testData}
              columns={cols}
              idKey="id"
              plugins={{resize: resizePlugin}}
            />
          </div>
        );
      }

      render(<ReorderTable />);
      let headers = within(screen.getAllByRole('row')[0]).getAllByRole(
        'columnheader',
      );
      expect(headers[0].style.width).toBe('200px');
      expect(headers[1].style.width).toBe('150px');

      // Reorder columns
      fireEvent.click(screen.getByText('Reorder'));

      headers = within(screen.getAllByRole('row')[0]).getAllByRole(
        'columnheader',
      );
      // After reorder, Role is first, Name is second
      expect(headers[0].style.width).toBe('150px');
      expect(headers[1].style.width).toBe('200px');
    });
  });

  // ===========================================================================
  // 6.7 Per-Column Min Width
  // ===========================================================================

  describe('per-column min width', () => {
    it('uses proportional column minWidth as resize minimum', () => {
      const columnsWithMinWidth: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name', width: proportional(1, {minWidth: 150})},
        {key: 'role', header: 'Role', width: pixel(200)},
      ];

      render(<ResizeTable columns={columnsWithMinWidth} />);
      const handle = getResizeHandles()[0];
      // The handle's aria-valuemin should reflect the column's minWidth
      expect(handle).toHaveAttribute('aria-valuemin', '150');
    });

    it('uses pixel column value as resize minimum', () => {
      const columnsWithPixel: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name', width: pixel(180)},
        {key: 'role', header: 'Role', width: pixel(200)},
      ];

      render(<ResizeTable columns={columnsWithPixel} />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-valuemin', '180');
    });

    it('global minWidth overrides per-column minimum', () => {
      const columnsWithMinWidth: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name', width: proportional(1, {minWidth: 150})},
        {key: 'role', header: 'Role'},
      ];

      render(<ResizeTable columns={columnsWithMinWidth} minWidth={60} />);
      const handle = getResizeHandles()[0];
      // Global override wins
      expect(handle).toHaveAttribute('aria-valuemin', '60');
    });

    it('uses the compact flexible floor for a width-less column', () => {
      render(<ResizeTable />);
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute(
        'aria-valuemin',
        String(DEFAULT_FLEXIBLE_COLUMN_MIN_WIDTH),
      );
    });

    it('defaults to DEFAULT_MIN_COLUMN_WIDTH (120) for proportional without explicit minWidth', () => {
      const defaultColumns: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name', width: proportional(1)},
        {key: 'role', header: 'Role', width: pixel(200)},
      ];

      render(<ResizeTable columns={defaultColumns} />);
      const handle = getResizeHandles()[0];
      // proportional() helper defaults minWidth to 120
      expect(handle).toHaveAttribute('aria-valuemin', '120');
    });
  });

  // ===========================================================================
  // 6.8 Proportional-Preserving Resize
  // ===========================================================================

  describe('proportional-preserving resize', () => {
    it('does not render resize handle on last proportional column', () => {
      // Default columns have no explicit width → proportional
      // The last column (role) should have no handle
      render(<ResizeTable />);
      const handles = getResizeHandles();
      // Only the first column should get a handle (proportional with a neighbor)
      // The last proportional column has no handle
      expect(handles).toHaveLength(1);
    });

    it('renders resize handle on last column if it is pixel', () => {
      const columnsWithPixelLast: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name'},
        {key: 'role', header: 'Role', width: pixel(200)},
      ];

      render(<ResizeTable columns={columnsWithPixelLast} />);
      const handles = getResizeHandles();
      // Both columns get handles — last is pixel, not proportional
      expect(handles).toHaveLength(2);
    });

    it('all pixel columns get handles including last', () => {
      const allPixel: TableColumn<TestItem>[] = [
        {key: 'name', header: 'Name', width: pixel(200)},
        {key: 'role', header: 'Role', width: pixel(200)},
      ];

      render(<ResizeTable columns={allPixel} />);
      const handles = getResizeHandles();
      expect(handles).toHaveLength(2);
    });

    it('without columns config, all columns get handles (backward compat)', () => {
      // Don't pass columns to the plugin — falls back to old behavior
      function LegacyResizeTable() {
        const resizePlugin = useTableColumnResize<TestItem>({});
        return (
          <Table
            data={testData}
            columns={testColumns}
            idKey="id"
            plugins={{resize: resizePlugin}}
          />
        );
      }

      render(<LegacyResizeTable />);
      const handles = getResizeHandles();
      expect(handles).toHaveLength(2);
    });

    it('stops the dragged column at maxWidth when the neighbor takes the delta', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 200, role: 300, team: 200}}
          onUpdates={u => updates.push(u)}
          minWidth={50}
          maxWidth={300}
        />,
      );

      dragHandle(getResizeHandles()[0], 200, 450);

      expect(updates).toEqual([{name: 300, role: 200}]);
    });

    // Only the column whose own boundary is dragged wider stops at the
    // maximum. Capping the neighbor too would leave two columns at the maximum
    // with a boundary that never moves again.
    it('lets the neighbor grow past maxWidth when the dragged column shrinks', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 200, role: 200, team: 200}}
          onUpdates={u => updates.push(u)}
          minWidth={50}
          maxWidth={300}
        />,
      );

      dragHandle(getResizeHandles()[0], 200, 50);

      expect(updates).toEqual([{name: 50, role: 350}]);
    });

    it.each([
      {at: 'at it', start: {name: 480, role: 480, team: 480}},
      {at: 'under it', start: {name: 400, role: 400, team: 400}},
    ])(
      'narrows a column beside one $at the maximum and widens it back to the maximum',
      ({start}) => {
        const updates: Record<string, number>[] = [];
        render(
          <ResizeTable
            columns={proportionalColumns}
            columnWidths={start}
            onUpdates={u => updates.push(u)}
            minWidth={80}
            maxWidth={480}
          />,
        );

        dragHandle(getResizeHandles()[0], 400, 100);
        dragHandle(getResizeHandles()[0], 100, 900);

        expect(updates.map(u => u.name)).toEqual([start.name - 300, 480]);
      },
    );

    it('keeps a boundary movable after two columns end up at the maximum', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 400, role: 400, team: 400}}
          onUpdates={u => updates.push(u)}
          minWidth={80}
          maxWidth={300}
        />,
      );

      dragHandle(getResizeHandles()[1], 800, 600); // role 400 → 200
      dragHandle(getResizeHandles()[0], 400, 300); // name 400 → 300, role 300
      dragHandle(getResizeHandles()[0], 300, 240); // narrows: role grows

      expect(updates.at(-1)).toEqual({name: 240, role: 360});
    });

    it('stops a proportional column at maxWidth by keyboard, and announces it', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={proportionalColumns}
          columnWidths={{name: 200, role: 300, team: 200}}
          onUpdates={u => updates.push(u)}
          minWidth={50}
          maxWidth={300}
        />,
      );

      // 50px a press: 200 → 250 → 300, and the third press has nowhere to go.
      for (let press = 0; press < 3; press++) {
        const handle = getResizeHandles()[0];
        handle.focus();
        fireEvent.keyDown(handle, {key: 'ArrowRight', shiftKey: true});
      }

      expect(updates.at(-1)).toEqual({name: 300, role: 200});
      const handle = getResizeHandles()[0];
      expect(handle).toHaveAttribute('aria-valuenow', '300');
      expect(handle).toHaveAttribute('aria-valuemax', '300');
    });

    // The layout does not apply `maxWidth`, so in a wide table a column can
    // start out wider than it. When either column at the dragged boundary
    // does, the drag keeps only the minimums, as it did before `maxWidth`
    // applied to these columns: a cap there would let a narrowed column never
    // grow back.
    it.each([
      {direction: 'wider', toX: 450, expected: {name: 650, role: 150}},
      {direction: 'narrower', toX: 150, expected: {name: 350, role: 450}},
    ])(
      'handles a drag $direction when every column starts wider than maxWidth',
      ({toX, expected}) => {
        const updates: Record<string, number>[] = [];
        render(
          <ResizeTable
            columns={flexibleColumns}
            columnWidths={{name: 400, role: 400, team: 400}}
            onUpdates={u => updates.push(u)}
            minWidth={50}
            maxWidth={300}
          />,
        );

        dragHandle(getResizeHandles()[0], 200, toX);

        expect(updates.at(-1)).toEqual(expected);
      },
    );

    it.each([
      {columns: flexibleColumns, kind: 'width-less'},
      {columns: proportionalColumns, kind: 'proportional'},
    ])(
      'drags $kind columns that start wider than maxWidth back while they stay wider, and to maxWidth once narrowed below it',
      ({columns}) => {
        const updates: Record<string, number>[] = [];
        render(
          <ResizeTable
            columns={columns}
            columnWidths={{name: 600, role: 600, team: 600}}
            onUpdates={u => updates.push(u)}
            minWidth={80}
            maxWidth={480}
          />,
        );

        dragHandle(getResizeHandles()[0], 600, 500);
        dragHandle(getResizeHandles()[0], 500, 600);
        dragHandle(getResizeHandles()[0], 600, 400);
        dragHandle(getResizeHandles()[0], 400, 600);

        expect(updates).toEqual([
          {name: 500, role: 700},
          {name: 600, role: 600},
          {name: 400, role: 800},
          {name: 480, role: 720},
        ]);
      },
    );

    it('resizes columns that start wider than maxWidth back by keyboard', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={proportionalColumns}
          columnWidths={{name: 600, role: 600, team: 600}}
          onUpdates={u => updates.push(u)}
          minWidth={80}
          maxWidth={480}
        />,
      );

      // 50px a press: 600 → 500 → 600.
      for (const key of [
        'ArrowLeft',
        'ArrowLeft',
        'ArrowRight',
        'ArrowRight',
      ]) {
        const handle = getResizeHandles()[0];
        handle.focus();
        fireEvent.keyDown(handle, {key, shiftKey: true});
      }

      expect(updates.at(-1)).toEqual({name: 600, role: 600});
    });

    it('drags the next-to-last column of a wide table back, up to maxWidth once below it', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 600, role: 600, team: 600}}
          onUpdates={u => updates.push(u)}
          minWidth={80}
          maxWidth={480}
        />,
      );

      dragHandle(getResizeHandles()[1], 1200, 1100);
      dragHandle(getResizeHandles()[1], 1100, 1200);
      dragHandle(getResizeHandles()[1], 1200, 1000);
      dragHandle(getResizeHandles()[1], 1000, 1200);

      expect(updates.map(u => u.role)).toEqual([500, 600, 400, 480]);
    });

    it('frees a column that starts wider than maxWidth, beside one at it', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 400, role: 300, team: 300}}
          onUpdates={u => updates.push(u)}
          minWidth={80}
          maxWidth={300}
        />,
      );

      dragHandle(getResizeHandles()[0], 200, 150);
      dragHandle(getResizeHandles()[0], 150, 200);

      expect(updates).toEqual([
        {name: 350, role: 350},
        {name: 400, role: 300},
      ]);
    });

    // A neighbor wider than the maximum frees nothing: otherwise narrowing a
    // column, which pushes its neighbor past the maximum, would free the next
    // drag to take the column past it.
    it('stops a column at maxWidth after narrowing it pushed its neighbor past the maximum', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 200, role: 200, team: 200}}
          onUpdates={u => updates.push(u)}
          minWidth={80}
          maxWidth={300}
        />,
      );

      dragHandle(getResizeHandles()[0], 200, 50); // name 200 → 80, role 320
      dragHandle(getResizeHandles()[0], 80, 480); // widen as far as it goes

      expect(updates).toEqual([
        {name: 80, role: 320},
        {name: 300, role: 100},
      ]);
    });

    it('leaves a neighbor-resizing drag alone when there is no maximum', () => {
      const updates: Record<string, number>[] = [];
      render(
        <ResizeTable
          columns={flexibleColumns}
          columnWidths={{name: 200, role: 300, team: 200}}
          onUpdates={u => updates.push(u)}
          minWidth={50}
        />,
      );

      dragHandle(getResizeHandles()[0], 200, 450);

      expect(updates).toEqual([{name: 450, role: 50}]);
    });
  });

  // ===========================================================================
  // Disclosure — scroll gate (FR10), focus scope (FR9)
  // ===========================================================================

  describe('disclosure', () => {
    /**
     * The gate lives on the scroll wrapper as an inline custom property that
     * the header row and handles inherit. Asserting the property directly is
     * the only honest check in JSDOM: the reveal itself is a CSS media/hover
     * resolution that no JSDOM computed style will report.
     */
    function getScrollWrapper(container: HTMLElement): HTMLElement {
      const table = container.querySelector('table');
      const wrapper = table?.closest('div[class]');
      if (!wrapper) {
        throw new Error('scroll wrapper not found');
      }
      return wrapper as HTMLElement;
    }

    it('closes the disclosure gate while the region scrolls', () => {
      const {container} = render(<ResizeTable columns={pixelColumns} />);
      const wrapper = getScrollWrapper(container);

      expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe('');

      fireEvent.scroll(wrapper);

      expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe(
        'transparent',
      );
    });

    it('reopens the gate once scrolling settles', () => {
      const {container} = render(<ResizeTable columns={pixelColumns} />);
      const wrapper = getScrollWrapper(container);

      fireEvent.scroll(wrapper);
      expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe(
        'transparent',
      );

      fireEvent(wrapper, new Event('scrollend'));

      expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe('');
    });

    it('falls back to a settle timeout where scrollend is unsupported', () => {
      vi.useFakeTimers();
      // Force the fallback path: the gate probes for `onscrollend` when the
      // ref attaches, so the property has to be gone before the first render.
      // Take the descriptor rather than reading the value — the accessor is a
      // real getter and throws when invoked on the prototype itself.
      const proto = window.HTMLElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, 'onscrollend');
      if (descriptor) {
        // @ts-expect-error — deleting a DOM accessor for the duration of one test
        delete proto.onscrollend;
      }

      try {
        const {container} = render(<ResizeTable columns={pixelColumns} />);
        const wrapper = getScrollWrapper(container);

        fireEvent.scroll(wrapper);
        expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe(
          'transparent',
        );

        // Still closed part-way through the settle window.
        vi.advanceTimersByTime(60);
        expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe(
          'transparent',
        );

        vi.advanceTimersByTime(120);
        expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe('');
      } finally {
        if (descriptor) {
          Object.defineProperty(proto, 'onscrollend', descriptor);
        }
        vi.useRealTimers();
      }
    });

    it('scrolling does not rerender the Table', () => {
      const renderSpy = vi.fn();

      function CountingResizeTable() {
        renderSpy();
        const resizePlugin = useTableColumnResize<TestItem>({
          columns: pixelColumns as TableColumn<Record<string, unknown>>[],
        });
        return (
          <Table
            data={testData}
            columns={pixelColumns}
            idKey="id"
            plugins={{resize: resizePlugin}}
          />
        );
      }

      const {container} = render(<CountingResizeTable />);
      const wrapper = getScrollWrapper(container);
      const before = renderSpy.mock.calls.length;

      fireEvent.scroll(wrapper);
      fireEvent.scroll(wrapper);
      fireEvent(wrapper, new Event('scrollend'));

      expect(renderSpy.mock.calls.length).toBe(before);
    });

    it('focusing a handle leaves the gate and the row hint alone', () => {
      const {container} = render(<ResizeTable columns={pixelColumns} />);
      const wrapper = getScrollWrapper(container);
      const [first] = getResizeHandles();

      first.focus();
      expect(first).toHaveFocus();

      // Focus is deliberate: it must not trip the scroll gate, and it must not
      // publish a row-level hint — only the focused boundary is emphasized.
      expect(wrapper.style.getPropertyValue('--resize-hint-gate')).toBe('');
      const headerRow = container.querySelector('thead tr') as HTMLElement;
      expect(headerRow.style.getPropertyValue('--resize-hint')).toBe('');
    });
  });
});

// A render that reads this promise suspends for good.
const pending = new Promise<never>(() => {});
function Pending(): null {
  use(pending);
  return null;
}

interface ResizeState {
  columnWidths: Record<string, number>;
  onColumnResizeEnd: (updates: Record<string, number>) => void;
}

function PixelResizeTable({columnWidths, onColumnResizeEnd}: ResizeState) {
  const resize = useTableColumnResize<TestItem>({
    columnWidths,
    onColumnResizeEnd,
    columns: pixelColumns as TableColumn<Record<string, unknown>>[],
  });
  return (
    <Table
      data={testData}
      columns={pixelColumns}
      idKey="id"
      plugins={{resize}}
    />
  );
}

function ControlledResizeTable({
  isPending,
  ...state
}: ResizeState & {isPending: boolean}) {
  return (
    <Suspense fallback={null}>
      <PixelResizeTable {...state} />
      {isPending ? <Pending /> : null}
    </Suspense>
  );
}

describe('useTableColumnResize after a render React discards', () => {
  it('a keyboard resize starts from the widths on screen and reports to the committed callback', async () => {
    const committed: Record<string, number>[] = [];
    const discarded: Record<string, number>[] = [];
    const {rerender} = render(
      <ControlledResizeTable
        columnWidths={{name: 200}}
        onColumnResizeEnd={updates => committed.push(updates)}
        isPending={false}
      />,
    );
    // The next props render in a transition, then suspend for good, so React
    // keeps the committed tree and never commits that render.
    await act(async () => {
      startTransition(() => {
        rerender(
          <ControlledResizeTable
            columnWidths={{name: 300}}
            onColumnResizeEnd={updates => discarded.push(updates)}
            isPending
          />,
        );
      });
    });
    const handle = getResizeHandles()[0];
    handle.focus();

    fireEvent.keyDown(handle, {key: 'ArrowRight'});

    expect(discarded).toEqual([]);
    expect(committed).toEqual([{name: 210}]);
  });
});

// A pointercancel gives every header cell back the sizes it had before the
// drag; a value React wrote during the drag stays.
interface CancelItem extends Record<string, unknown> {
  id: string;
  name: string;
  email: string;
  notes: string;
  role: string;
  status: string;
}

const cancelData: CancelItem[] = [
  {id: '1', name: 'Alice', email: 'a@x', notes: 'n', role: 'r', status: 's'},
];

const cancelColumns: TableColumn<CancelItem>[] = [
  {key: 'name', header: 'Name', width: pixel(160)},
  {key: 'email', header: 'Email', width: proportional(1)},
  {key: 'notes', header: 'Notes', width: proportional(1)},
  {key: 'role', header: 'Role', width: pixel(140)},
  {key: 'status', header: 'Status', width: pixel(90), resizable: false},
];

let setSavedWidths: (widths: Record<string, number>) => void = () => {};

function CancelTable({
  initialWidths,
}: {
  initialWidths?: Record<string, number>;
}) {
  const [columnWidths, setColumnWidths] = useState(initialWidths);
  setSavedWidths = setColumnWidths;
  const resize = useTableColumnResize<CancelItem>({
    columnWidths,
    onColumnResizeEnd:
      columnWidths === undefined
        ? undefined
        : updates => {
            setColumnWidths(prev => ({...prev, name: updates.name ?? 0}));
          },
    columns: cancelColumns as TableColumn<Record<string, unknown>>[],
  });
  return (
    <Table
      data={cancelData}
      columns={cancelColumns}
      idKey="id"
      plugins={{resize}}
    />
  );
}

function cancelHeader(name: string) {
  return within(screen.getAllByRole('row')[0]).getByRole('columnheader', {
    name: new RegExp(name),
  });
}

function allSizes() {
  return ['Name', 'Email', 'Notes', 'Role', 'Status'].map(name => {
    const {width, minWidth, maxWidth} = cancelHeader(name).style;
    return [width, minWidth, maxWidth];
  });
}

function startDrag(name: string) {
  const handle = within(cancelHeader(name)).getByRole('separator');
  fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
  window.dispatchEvent(
    new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
  );
}

function cancelDrag() {
  act(() => {
    window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
  });
}

describe('a cancelled drag', () => {
  it('keeps the declared sizes and floors Table wrote, and leaves a non-resizable column alone, in an uncontrolled table', () => {
    render(<CancelTable />);
    const before = allSizes();
    expect(before[1][1]).not.toBe('');

    startDrag('Name');
    cancelDrag();

    expect(allSizes()).toEqual(before);
  });

  it('keeps the widths an earlier resize left, the last column included, in an uncontrolled table', () => {
    render(<CancelTable />);
    act(() => {
      fireEvent.keyDown(within(cancelHeader('Name')).getByRole('separator'), {
        key: 'ArrowRight',
      });
    });
    const before = allSizes();
    expect(before[3][0]).toMatch(/px$/);

    startDrag('Name');
    cancelDrag();

    expect(allSizes()).toEqual(before);
  });

  it('keeps a saved width and the declared sizes of columns the app does not save', () => {
    render(<CancelTable initialWidths={{name: 220}} />);
    const before = allSizes();
    expect(before[0]).toEqual(['220px', '220px', '220px']);

    startDrag('Email');
    cancelDrag();

    expect(allSizes()).toEqual(before);
  });

  it('keeps the widths an earlier resize left on columns the app does not save', () => {
    render(<CancelTable initialWidths={{name: 220}} />);
    act(() => {
      fireEvent.keyDown(within(cancelHeader('Email')).getByRole('separator'), {
        key: 'ArrowRight',
      });
    });
    const before = allSizes();

    startDrag('Email');
    cancelDrag();

    expect(allSizes()).toEqual(before);
  });

  it('keeps a width React wrote during the drag', () => {
    render(<CancelTable initialWidths={{name: 220}} />);
    const before = allSizes();

    startDrag('Name');
    act(() => {
      setSavedWidths({name: 300});
    });
    cancelDrag();

    expect(allSizes()[0]).toEqual(['300px', '300px', '300px']);
    expect(allSizes().slice(1)).toEqual(before.slice(1));
  });

  it('keeps a width React wrote during the drag at the pixels the drag held', () => {
    render(<CancelTable initialWidths={{name: 220}} />);

    startDrag('Name');
    const held = cancelHeader('Name').style.width.replace(
      /^calc\((.*)\)$/,
      '$1',
    );
    act(() => {
      setSavedWidths({name: Number.parseFloat(held)});
    });
    cancelDrag();

    expect(allSizes()[0]).toEqual([held, held, held]);
  });
});

describe('a released drag', () => {
  it('leaves the drag pixels as plain pixel sizes', () => {
    render(<CancelTable />);
    startDrag('Name');
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 260, pointerId: 1}),
      );
    });

    for (const sizes of allSizes().slice(0, 4)) {
      for (const size of sizes) {
        expect(size).toMatch(/^\d+(\.\d+)?px$/);
      }
    }
  });
});

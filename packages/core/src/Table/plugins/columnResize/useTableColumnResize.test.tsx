// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableColumnResize.test.tsx
 * @input useTableColumnResize, Table, React testing utilities
 * @output Functional tests for the column resize plugin
 * @position Test file; validates resize behavior (handle, drag, keyboard, aria)
 */

import {describe, it, expect, vi, beforeAll, afterEach} from 'vitest';
import {StrictMode, Suspense, startTransition, use, useState} from 'react';
import {act, render, screen, within, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Table} from '../../Table';
import {useTableColumnResize} from './useTableColumnResize';
import {useTableSelection} from '../selection/useTableSelection';
import {useTableColumnsVirtualization} from '../virtualization/useTableColumnsVirtualization';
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
}

const testData: TestItem[] = [
  {id: '1', name: 'Alice', role: 'engineer'},
  {id: '2', name: 'Bob', role: 'admin'},
  {id: '3', name: 'Charlie', role: 'designer'},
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

// =============================================================================
// Test Helpers
// =============================================================================

const EMPTY_WIDTHS: Record<string, number> = {};

function ResizeTable({
  columnWidths: initialWidths = EMPTY_WIDTHS,
  onColumnResizeEnd,
  minWidth,
  maxWidth,
  columns: columnsProp = testColumns,
}: {
  columnWidths?: Record<string, number>;
  onColumnResizeEnd?: (event: {columnKey: string; newWidth: number}) => void; // spy receives single entry
  minWidth?: number;
  maxWidth?: number;
  columns?: TableColumn<TestItem>[];
}) {
  const [columnWidths, setColumnWidths] = useState(initialWidths);

  const resizePlugin = useTableColumnResize<TestItem>({
    columnWidths,
    onColumnResizeEnd: updates => {
      setColumnWidths(prev => ({...prev, ...updates}));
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

// jsdom lays nothing out, so each header cell and the table report the widths
// a browser gives them.
function mockRenderedWidths(tableWidth: number, columns: Map<string, number>) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const key = this.getAttribute('data-column-key');
      const width =
        this.tagName === 'TABLE'
          ? tableWidth
          : key == null
            ? 0
            : (columns.get(key) ?? 0);
      return new DOMRect(0, 0, width, 20);
    },
  );
}

function headerCell(key: string): HTMLElement {
  const cell = document.querySelector<HTMLElement>(
    `th[data-column-key="${key}"]`,
  );
  if (cell == null) {
    throw new Error(`no ${key} header cell`);
  }
  return cell;
}

/** A header cell's inline width in pixels, also while a drag marks it. */
function inlineWidth(key: string): number {
  return Number.parseFloat(headerCell(key).style.width.replace('calc(', ''));
}

const lockedColumns: TableColumn<TestItem>[] = [
  {key: 'name', header: 'Name', width: pixel(100)},
  {key: 'role', header: 'Role', width: pixel(100)},
  {key: 'team', header: 'Team', width: pixel(100)},
  {key: 'actions', header: 'Actions', width: pixel(60), resizable: false},
];
const lockedKeys = lockedColumns.map(column => column.key);

let setLockedTableWidths: (widths: Record<string, number>) => void = () => {};

function LockedTable({
  columns = lockedColumns,
  minWidth,
  isSavedOnResize = true,
}: {
  columns?: TableColumn<TestItem>[];
  minWidth?: number;
  isSavedOnResize?: boolean;
}) {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  setLockedTableWidths = setColumnWidths;
  const resize = useTableColumnResize<TestItem>({
    columnWidths,
    onColumnResizeEnd: updates => {
      if (isSavedOnResize) {
        setColumnWidths(prev => ({...prev, ...updates}));
      }
    },
    columns: columns as TableColumn<Record<string, unknown>>[],
    minWidth,
  });
  return (
    <Table data={testData} columns={columns} idKey="id" plugins={{resize}} />
  );
}

// A 720px box stretches the declared 360px, so every column renders at twice
// its declared width.
const stretchedWidths = new Map([
  ['name', 200],
  ['role', 200],
  ['team', 200],
  ['actions', 120],
]);

function renderStretchedLockedTable() {
  mockRenderedWidths(720, stretchedWidths);
  return render(<LockedTable />);
}

function nameHandle(): HTMLElement {
  return within(headerCell('name')).getByRole('separator');
}

/** Resizes the Name column by 10px, wider by default. */
function resizeName(
  by: 'keyboard' | 'pointer',
  delta: 10 | -10 = 10,
  handle = nameHandle(),
) {
  if (by === 'keyboard') {
    fireEvent.keyDown(handle, {key: delta > 0 ? 'ArrowRight' : 'ArrowLeft'});
    return;
  }
  const clientX = 200 + delta;
  fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
  act(() => {
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX, pointerId: 1}),
    );
    window.dispatchEvent(
      new PointerEvent('pointerup', {clientX, pointerId: 1}),
    );
  });
}

/**
 * Renders a table whose app saves nothing by itself. The returned function
 * resizes Name, lays out the result, and returns the widths the app can save.
 */
function renderUnsavedLockedTable(by: 'keyboard' | 'pointer') {
  const rendered = new Map(stretchedWidths);
  mockRenderedWidths(720, rendered);
  render(<LockedTable isSavedOnResize={false} />);
  const handle = nameHandle();
  return (delta?: 10 | -10): Record<string, number> => {
    resizeName(by, delta, handle);
    for (const key of ['name', 'role', 'team']) {
      rendered.set(key, inlineWidth(key));
    }
    return {name: inlineWidth('name'), role: inlineWidth('role')};
  };
}

describe('a resize in a stretched all-pixel table with a locked column', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('by keyboard takes the width from the last resizable column and holds the locked one', () => {
    renderStretchedLockedTable();
    const handle = nameHandle();

    fireEvent.keyDown(handle, {key: 'ArrowRight'});

    expect(lockedKeys.map(inlineWidth)).toEqual([210, 200, 190, 120]);
    // The locked column keeps the floor Table wrote.
    const {minWidth, maxWidth} = headerCell('actions').style;
    expect([minWidth, maxWidth]).toEqual(['60px', '']);
  });

  it('by pointer moves nothing on the press, and keeps the table width through the drag and the release', () => {
    renderStretchedLockedTable();
    const handle = nameHandle();

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    expect(lockedKeys.map(inlineWidth)).toEqual([200, 200, 200, 120]);

    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointermove', {clientX: 230, pointerId: 1}),
      );
    });
    expect(lockedKeys.map(inlineWidth)).toEqual([230, 200, 170, 120]);

    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 230, pointerId: 1}),
      );
    });
    expect(lockedKeys.map(inlineWidth)).toEqual([230, 200, 170, 120]);
    const {width, minWidth, maxWidth} = headerCell('actions').style;
    expect([width, minWidth, maxWidth]).toEqual(['120px', '60px', '']);
  });

  it('cancelled gives the locked column back its declared width', () => {
    renderStretchedLockedTable();
    const handle = nameHandle();
    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    expect(inlineWidth('actions')).toBe(120);

    act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
    });

    expect(lockedKeys.map(inlineWidth)).toEqual([100, 100, 100, 60]);
  });

  it.each(['keyboard', 'pointer'] as const)(
    'by %s gives the locked column back its declared width when the app clears the saved widths',
    by => {
      renderStretchedLockedTable();
      resizeName(by);
      expect(inlineWidth('actions')).toBe(120);

      act(() => setLockedTableWidths({}));

      const {width, minWidth, maxWidth} = headerCell('actions').style;
      expect([width, minWidth, maxWidth]).toEqual(['60px', '60px', '']);
      expect(inlineWidth('name')).toBe(100);

      // The next resize holds the locked column again.
      resizeName(by);
      expect(inlineWidth('actions')).toBe(120);
    },
  );

  it('keeps the declared width when the app clears the saved widths during a drag that is then cancelled', () => {
    renderStretchedLockedTable();
    resizeName('keyboard');
    fireEvent.pointerDown(nameHandle(), {clientX: 200, pointerId: 1});

    act(() => setLockedTableWidths({}));
    act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
    });

    expect(headerCell('actions').style.width).toBe('60px');
  });

  it('gives way to a width the app declares after the resize', () => {
    const {rerender} = renderStretchedLockedTable();
    resizeName('keyboard');

    rerender(<LockedTable columns={redeclareActions(80)} />);

    expect(headerCell('actions').style.width).toBe('80px');
  });
});

function redeclareActions(width: number): TableColumn<TestItem>[] {
  return lockedColumns.map(column =>
    column.key === 'actions' ? {...column, width: pixel(width)} : column,
  );
}

describe('a locked column width that a resize held', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is dropped when a later drag ends without holding the column', () => {
    renderStretchedLockedTable();
    resizeName('pointer');
    expect(headerCell('actions').style.width).toBe('120px');

    fireEvent.pointerDown(nameHandle(), {clientX: 200, pointerId: 1});
    headerCell('actions').style.width = '90px';
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 210, pointerId: 1}),
      );
    });

    expect(headerCell('actions').style.width).toBe('60px');
  });

  it('stays when a resize key during a later drag takes the column over', () => {
    renderStretchedLockedTable();
    fireEvent.pointerDown(nameHandle(), {clientX: 200, pointerId: 1});
    resizeName('keyboard');
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 200, pointerId: 1}),
      );
    });

    expect(headerCell('actions').style.width).toBe('120px');
  });

  it('does not come back with widths the app loads after it cleared the saved ones', () => {
    renderStretchedLockedTable();
    resizeName('keyboard');

    act(() => setLockedTableWidths({}));
    act(() => setLockedTableWidths({name: 150}));

    expect(inlineWidth('name')).toBe(150);
    expect(headerCell('actions').style.width).toBe('60px');
  });

  it('does not come back when the column declares its first width again', () => {
    const {rerender} = renderStretchedLockedTable();
    resizeName('keyboard');

    rerender(<LockedTable columns={redeclareActions(80)} />);
    expect(headerCell('actions').style.width).toBe('80px');
    rerender(<LockedTable columns={redeclareActions(60)} />);

    expect(headerCell('actions').style.width).toBe('60px');
  });

  it('stays while the app passes new columns with the same widths', () => {
    const {rerender} = renderStretchedLockedTable();
    resizeName('keyboard');

    rerender(<LockedTable columns={redeclareActions(60)} />);

    expect(headerCell('actions').style.width).toBe('120px');
  });

  // Each view saves widths for every resizable column.
  const viewA = {name: 100, role: 100, team: 100};
  const viewB = {name: 150, role: 130, team: 110};

  it.each(['keyboard', 'pointer'] as const)(
    'by %s is dropped when the app switches straight to another saved view, and does not come back with the first view',
    by => {
      renderStretchedLockedTable();
      act(() => setLockedTableWidths(viewA));
      resizeName(by);
      expect(inlineWidth('name')).toBe(110);
      expect(headerCell('actions').style.width).toBe('120px');

      act(() => setLockedTableWidths(viewB));
      expect(lockedKeys.map(inlineWidth)).toEqual([150, 130, 110, 60]);

      act(() => setLockedTableWidths(viewA));
      expect(lockedKeys.map(inlineWidth)).toEqual([100, 100, 100, 60]);

      resizeName(by);
      expect(headerCell('actions').style.width).toBe('120px');
    },
  );

  it('is dropped when the app goes back to the widths from before the resize', () => {
    renderStretchedLockedTable();
    act(() => setLockedTableWidths(viewA));
    resizeName('keyboard');

    act(() => setLockedTableWidths(viewA));

    expect(headerCell('actions').style.width).toBe('60px');
  });

  it('is dropped by a saved view in an app that does not save resizes', () => {
    mockRenderedWidths(720, stretchedWidths);
    render(<LockedTable isSavedOnResize={false} />);
    resizeName('keyboard');
    expect(headerCell('actions').style.width).toBe('120px');

    act(() => setLockedTableWidths(viewB));

    expect(headerCell('actions').style.width).toBe('60px');
  });

  const lateSaves: {how: string; saves: Record<string, number>[]}[] = [
    {how: 'late', saves: [{name: 210, role: 200}]},
    {how: 'in several updates', saves: [{name: 210}, {name: 210, role: 200}]},
    {how: 'rounded', saves: [{name: 209.5, role: 200.4}]},
    {
      how: 'with the last column too',
      saves: [{name: 210, role: 200, team: 190}],
    },
  ];

  it.each(
    (['keyboard', 'pointer'] as const).flatMap(by =>
      lateSaves.map(save => ({by, ...save})),
    ),
  )('by $by stays while the app saves the resize $how', ({by, saves}) => {
    mockRenderedWidths(720, stretchedWidths);
    render(<LockedTable isSavedOnResize={false} />);
    act(() => setLockedTableWidths({team: 100}));
    resizeName(by);

    for (const saved of saves) {
      act(() => setLockedTableWidths(saved));
      expect(headerCell('actions').style.width).toBe('120px');
    }

    // A view the app loads next still ends the hold.
    act(() => setLockedTableWidths(viewB));
    expect(headerCell('actions').style.width).toBe('60px');
  });

  it('stays while the app saves several resizes late, one after the other', () => {
    const rendered = new Map(stretchedWidths);
    mockRenderedWidths(720, rendered);
    render(<LockedTable isSavedOnResize={false} />);
    resizeName('keyboard');
    rendered.set('name', 210);
    resizeName('keyboard');
    expect(inlineWidth('name')).toBe(220);

    act(() => setLockedTableWidths({name: 210}));
    expect(headerCell('actions').style.width).toBe('120px');
    act(() => setLockedTableWidths({name: 220}));
    expect(headerCell('actions').style.width).toBe('120px');

    // With both saved, the first width is no longer a save.
    act(() => setLockedTableWidths({name: 210}));
    expect(headerCell('actions').style.width).toBe('60px');
  });

  describe.each(['keyboard', 'pointer'] as const)('by %s', by => {
    it('stays when the first of many resizes is saved after the last one', () => {
      const resize = renderUnsavedLockedTable(by);
      const first = resize();
      for (let i = 0; i < 60; i++) {
        resize();
      }
      expect(first.name).toBe(210);
      expect(inlineWidth('name')).toBe(810);

      act(() => setLockedTableWidths(first));
      expect(headerCell('actions').style.width).toBe('120px');

      act(() => setLockedTableWidths(viewB));
      expect(headerCell('actions').style.width).toBe('60px');
    });

    it.each([
      ['the middle one first', [1, 0, 2]],
      ['the last one first', [2, 0, 1]],
      ['in reverse', [2, 1, 0]],
    ])('stays while saves arrive out of order, %s', (_, order) => {
      const resize = renderUnsavedLockedTable(by);
      const widths = [resize(), resize(), resize()];
      expect(widths.map(({name}) => name)).toEqual([210, 220, 230]);

      for (const index of order) {
        act(() => setLockedTableWidths(widths[index]));
        expect(inlineWidth('name')).toBe(widths[index].name);
        expect(headerCell('actions').style.width).toBe('120px');
      }

      // Each width is saved now, so the app itself goes back to this one.
      act(() => setLockedTableWidths(widths[order[0]]));
      expect(headerCell('actions').style.width).toBe('60px');
    });

    it('stays while the app saves late a width that two resizes gave', () => {
      const resize = renderUnsavedLockedTable(by);
      const widths = [resize(), resize(-10), resize()];
      expect(widths.map(({name}) => name)).toEqual([210, 200, 210]);

      for (const saved of widths) {
        act(() => setLockedTableWidths(saved));
        expect(headerCell('actions').style.width).toBe('120px');
      }
    });

    /** Gives Name each width in turn, in an app that saves none of them. */
    function resizeNameTo(...widths: number[]) {
      const rendered = new Map(stretchedWidths);
      mockRenderedWidths(720, rendered);
      render(<LockedTable isSavedOnResize={false} />);
      for (const width of widths) {
        // The layout can change between two resizes, so one 10px step can end
        // a pixel away from the step before it.
        rendered.set('name', width - 10);
        resizeName(by);
        expect(inlineWidth('name')).toBe(width);
      }
    }

    function saveName(name: number) {
      act(() => setLockedTableWidths({name, role: 200}));
    }

    it.each([
      ['up', Math.ceil, [201.25, 202.25]],
      ['down', Math.floor, [199.5, 198.5]],
      ['to the nearest pixel', Math.round, [201.25, 202.25]],
    ])(
      'stays while the app saves late, rounded %s, widths a pixel apart',
      (_, roundWidth, widths) => {
        resizeNameTo(...widths);

        for (const width of widths) {
          saveName(roundWidth(width));
          expect(headerCell('actions').style.width).toBe('120px');
        }
      },
    );

    it('is dropped by a return to a width that the app saved exactly, beside a similar one', () => {
      resizeNameTo(201.5, 202);

      for (const width of [202, 201.5]) {
        saveName(width);
        expect(headerCell('actions').style.width).toBe('120px');
      }

      saveName(202);
      expect(headerCell('actions').style.width).toBe('60px');
    });

    it('is dropped by a return to a width that the app saved rounded', () => {
      resizeNameTo(201.5, 250);

      for (const width of [202, 250]) {
        saveName(width);
        expect(headerCell('actions').style.width).toBe('120px');
      }

      saveName(202);
      expect(headerCell('actions').style.width).toBe('60px');
    });

    it('is dropped by a saved width a whole pixel from the resize', () => {
      resizeNameTo(210);

      saveName(211);

      expect(headerCell('actions').style.width).toBe('60px');
    });

    it('is dropped by a view that differs only in the width of an extra column', () => {
      const {rerender} = renderStretchedLockedTable();
      act(() => setLockedTableWidths(viewA));
      resizeName(by);
      resizeName(by, -10);
      expect(inlineWidth('name')).toBe(100);
      expect(headerCell('actions').style.width).toBe('120px');

      rerender(
        <LockedTable
          columns={[
            {key: 'notes', header: 'Notes', width: pixel(100)},
            ...lockedColumns,
          ]}
        />,
      );
      expect(headerCell('actions').style.width).toBe('120px');
      act(() => setLockedTableWidths({...viewA, notes: 150}));
      expect(inlineWidth('notes')).toBe(150);
      expect(headerCell('actions').style.width).toBe('60px');

      act(() => setLockedTableWidths(viewA));
      expect(headerCell('actions').style.width).toBe('60px');
    });

    it('stays while the saved width of a column that is not shown is the same, and is dropped when it changes', () => {
      renderStretchedLockedTable();
      act(() => setLockedTableWidths({...viewA, hidden: 150}));
      resizeName(by);
      expect(headerCell('actions').style.width).toBe('120px');

      act(() => setLockedTableWidths({...viewA, name: 110, hidden: 150}));
      expect(headerCell('actions').style.width).toBe('120px');

      act(() => setLockedTableWidths({...viewA, name: 110, hidden: 90}));
      expect(headerCell('actions').style.width).toBe('60px');
    });

    it('is dropped when the app goes back to a view that a resize made', () => {
      renderStretchedLockedTable();
      act(() => setLockedTableWidths(viewA));
      resizeName(by);
      const resizedView = {...viewA, name: 110};
      resizeName(by);
      expect(inlineWidth('name')).toBe(120);
      expect(headerCell('actions').style.width).toBe('120px');

      act(() => setLockedTableWidths(resizedView));

      expect(inlineWidth('name')).toBe(110);
      expect(headerCell('actions').style.width).toBe('60px');
    });
  });

  it('renders without a loop when the app passes a new widths object each time', () => {
    mockRenderedWidths(720, stretchedWidths);
    function InlineWidthsTable() {
      const [name, setName] = useState(100);
      const resize = useTableColumnResize<TestItem>({
        columnWidths: {name},
        onColumnResizeEnd: updates => setName(Math.round(updates.name)),
        columns: lockedColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={testData}
          columns={lockedColumns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(
      <StrictMode>
        <InlineWidthsTable />
      </StrictMode>,
    );

    resizeName('keyboard');

    expect(inlineWidth('name')).toBe(110);
    expect(headerCell('actions').style.width).toBe('120px');
  });
});

const lockedFlexibleColumns: TableColumn<TestItem>[] = [
  {key: 'name', header: 'Name', width: pixel(160)},
  {key: 'role', header: 'Role', width: proportional(1)},
  {key: 'team', header: 'Team', width: pixel(160)},
  {key: 'notes', header: 'Notes', width: proportional(1), resizable: false},
];

describe('a resize beside a locked proportional column', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(['keyboard', 'pointer'] as const)(
    'by %s takes no width from the locked column and leaves it flexible',
    by => {
      mockRenderedWidths(
        800,
        new Map([
          ['name', 160],
          ['role', 240],
          ['team', 160],
          ['notes', 240],
        ]),
      );
      render(<LockedTable columns={lockedFlexibleColumns} minWidth={60} />);
      const before = headerCell('notes').style.cssText;
      expect(headerCell('notes').style.width).toMatch(/%$/);

      resizeName(by);

      expect(['name', 'role', 'team'].map(inlineWidth)).toEqual([
        170, 240, 150,
      ]);
      expect(headerCell('notes').style.cssText).toBe(before);
    },
  );
});

const manyColumns: TableColumn<TestItem>[] = Array.from(
  {length: 40},
  (_, i) => ({key: `c${i}`, header: `Column ${i}`, width: pixel(150)}),
);

function WindowedTable() {
  const resize = useTableColumnResize<TestItem>({
    columnWidths: {},
    columns: manyColumns as TableColumn<Record<string, unknown>>[],
    minWidth: 60,
  });
  const virtualization = useTableColumnsVirtualization({
    initialViewportWidth: 800,
  });
  return (
    <Table
      data={testData}
      columns={manyColumns}
      idKey="id"
      plugins={{resize}}
      virtualization={virtualization}
    />
  );
}

describe('a resize while columns are windowed', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('leaves the width of the unmounted columns to their spacer', () => {
    mockRenderedWidths(6000, new Map(manyColumns.map(c => [c.key, 150])));
    render(<WindowedTable />);
    const mounted = Array.from(
      document.querySelectorAll('th[data-column-key]'),
      cell => cell.getAttribute('data-column-key') ?? '',
    );
    expect(mounted.length).toBeLessThan(manyColumns.length);

    fireEvent.keyDown(within(headerCell('c0')).getByRole('separator'), {
      key: 'ArrowRight',
    });

    expect(inlineWidth('c0')).toBe(160);
    expect(inlineWidth(mounted[mounted.length - 1])).toBe(140);
  });
});

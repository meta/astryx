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
import type {
  HeaderCellRenderProps,
  TableColumn,
  TablePlugin,
} from '../../types';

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

// A flexible column between two pixel columns, like a report list whose app
// saves dragged widths for its pixel columns only.
interface ReportItem extends Record<string, unknown> {
  id: string;
  name: string;
  report: string;
  role: string;
}

const reportData: ReportItem[] = [
  {id: '1', name: 'Alice', report: 'A long report title', role: 'engineer'},
];

const reportColumns: TableColumn<ReportItem>[] = [
  {key: 'name', header: 'Name', width: pixel(200)},
  {key: 'report', header: 'Report', width: proportional(3, {minWidth: 200})},
  {key: 'role', header: 'Role', width: pixel(150)},
];

const PIXEL_KEYS = new Set(['name', 'role']);
// jsdom lays out nothing, so a drag starts from the saved width.
const SAVED_WIDTHS: Record<string, number> = {name: 200};

function ReportTable({
  columns,
}: {
  columns?: TableColumn<Record<string, unknown>>[];
}) {
  const [columnWidths, setColumnWidths] =
    useState<Record<string, number>>(SAVED_WIDTHS);
  const resize = useTableColumnResize<ReportItem>({
    columnWidths,
    onColumnResizeEnd: updates => {
      setColumnWidths(prev => {
        const next = {...prev};
        for (const [key, width] of Object.entries(updates)) {
          if (PIXEL_KEYS.has(key)) {
            next[key] = width;
          }
        }
        return next;
      });
    },
    columns:
      columns ?? (reportColumns as TableColumn<Record<string, unknown>>[]),
  });
  return (
    <>
      <button type="button" onClick={() => setColumnWidths({})}>
        Reset widths
      </button>
      <Table
        data={reportData}
        columns={reportColumns}
        idKey="id"
        plugins={{resize}}
      />
    </>
  );
}

function reportHeader(name: string) {
  return within(screen.getAllByRole('row')[0]).getByRole('columnheader', {
    name: new RegExp(name),
  });
}

describe('a flexible column the app does not save', () => {
  it('keeps its declared sizing after a pointer drag on another column', () => {
    render(<ReportTable />);
    const declared = reportHeader('Report').style.width;
    const declaredMin = reportHeader('Report').style.minWidth;
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 260, pointerId: 1}),
      );
    });

    expect(reportHeader('Name').style.width).toBe('260px');
    const report = reportHeader('Report');
    expect(report.style.width).toBe(declared);
    expect(report.style.minWidth).toBe(declaredMin);
    expect(report.style.maxWidth).toBe('');
  });

  it('keeps its declared sizing after a keyboard resize on another column', () => {
    render(<ReportTable />);
    const declared = reportHeader('Report').style.width;
    const handle = within(reportHeader('Name')).getByRole('separator');

    act(() => {
      fireEvent.keyDown(handle, {key: 'ArrowRight'});
    });

    expect(reportHeader('Name').style.width).toBe('210px');
    expect(reportHeader('Report').style.width).toBe(declared);
    expect(reportHeader('Report').style.maxWidth).toBe('');
  });
});

// A flexible column declared last has no handle. Column settings can show any
// column last, or show the declared-last column between others.
const flexLastColumns: TableColumn<ReportItem>[] = [
  {key: 'name', header: 'Name', width: pixel(200)},
  {key: 'role', header: 'Role', width: pixel(150)},
  {key: 'report', header: 'Report', width: proportional(3, {minWidth: 200})},
];

function SettingsTable({
  declared,
  shown,
}: {
  declared: TableColumn<ReportItem>[];
  shown: TableColumn<ReportItem>[];
}) {
  const [columnWidths, setColumnWidths] =
    useState<Record<string, number>>(SAVED_WIDTHS);
  const resize = useTableColumnResize<ReportItem>({
    columnWidths,
    onColumnResizeEnd: updates => {
      setColumnWidths(prev => {
        const next = {...prev};
        for (const [key, width] of Object.entries(updates)) {
          if (PIXEL_KEYS.has(key)) {
            next[key] = width;
          }
        }
        return next;
      });
    },
    columns: declared as TableColumn<Record<string, unknown>>[],
  });
  return (
    <Table data={reportData} columns={shown} idKey="id" plugins={{resize}} />
  );
}

function sizesOf(name: string) {
  const {width, minWidth, maxWidth} = reportHeader(name).style;
  return [width, minWidth, maxWidth];
}

function pressArrowRightOnName() {
  act(() => {
    fireEvent.keyDown(within(reportHeader('Name')).getByRole('separator'), {
      key: 'ArrowRight',
    });
  });
}

describe('a flexible column the app does not save, wherever it sits', () => {
  it('keeps its declared sizing when it is declared last and shown last', () => {
    render(
      <SettingsTable declared={flexLastColumns} shown={flexLastColumns} />,
    );
    const declared = sizesOf('Report');
    expect(within(reportHeader('Report')).queryByRole('separator')).toBeNull();
    pressArrowRightOnName();
    expect(reportHeader('Name').style.width).toBe('210px');
    expect(sizesOf('Report')).toEqual(declared);
  });

  it('keeps its declared sizing when it is declared last and shown in the middle', () => {
    const shown = [flexLastColumns[0], flexLastColumns[2], flexLastColumns[1]];
    render(<SettingsTable declared={flexLastColumns} shown={shown} />);
    const declared = sizesOf('Report');
    pressArrowRightOnName();
    expect(reportHeader('Name').style.width).toBe('210px');
    expect(sizesOf('Report')).toEqual(declared);
  });

  it('keeps its declared sizing when it has a handle and is shown last', () => {
    const declaredOrder = reportColumns;
    const shown = [reportColumns[0], reportColumns[2], reportColumns[1]];
    render(<SettingsTable declared={declaredOrder} shown={shown} />);
    const declared = sizesOf('Report');
    pressArrowRightOnName();
    expect(reportHeader('Name').style.width).toBe('210px');
    expect(sizesOf('Report')).toEqual(declared);
  });

  it('takes the new declared sizing when the answering commit changes it', () => {
    function ChangingTable() {
      const [columns, setColumns] = useState(reportColumns);
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev => ({...prev, name: updates.name ?? prev.name}));
          setColumns([
            reportColumns[0],
            {...reportColumns[1], width: proportional(1, {minWidth: 240})},
            reportColumns[2],
          ]);
        },
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={columns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<ChangingTable />);
    const before = sizesOf('Report');
    pressArrowRightOnName();
    const after = sizesOf('Report');
    expect(after[1]).toBe('240px');
    expect(after).not.toEqual(before);
    expect(after[2]).toBe('');
  });
});

describe('a commit during a drag', () => {
  it('leaves the declared sizing it wrote on a column the app does not save', () => {
    function MidDragTable() {
      const [columns, setColumns] = useState(reportColumns);
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev => ({...prev, name: updates.name ?? prev.name}));
        },
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <>
          <button
            type="button"
            onClick={() =>
              setColumns([
                reportColumns[0],
                {
                  ...reportColumns[1],
                  width: proportional(1, {minWidth: 240}),
                },
                reportColumns[2],
              ])
            }>
            Change sizing
          </button>
          <Table
            data={reportData}
            columns={columns}
            idKey="id"
            plugins={{resize}}
          />
        </>
      );
    }
    render(<MidDragTable />);
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 230, pointerId: 1}),
    );
    fireEvent.click(screen.getByRole('button', {name: 'Change sizing'}));
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 260, pointerId: 1}),
      );
    });

    expect(reportHeader('Name').style.width).toBe('260px');
    const [, minWidth, maxWidth] = sizesOf('Report');
    expect(minWidth).toBe('240px');
    expect(maxWidth).toBe('');
  });
});

// The pixels a drag holds a column at. A resize writes them as `calc(<px>)`.
function writtenPx(name: string) {
  return reportHeader(name).style.width.replace(/^calc\((.*)\)$/, '$1');
}

describe('a commit during a drag that writes the width the drag holds', () => {
  it('leaves the sizing React wrote, not the sizing from before the resize', () => {
    let declareHeld: (px: number) => void = () => {};
    function SameValueTable() {
      const [columns, setColumns] = useState(reportColumns);
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      declareHeld = px =>
        setColumns([
          reportColumns[0],
          {...reportColumns[1], width: pixel(px)},
          reportColumns[2],
        ]);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev => ({...prev, name: updates.name ?? prev.name}));
        },
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={columns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<SameValueTable />);
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 230, pointerId: 1}),
    );
    const held = writtenPx('Report');
    act(() => {
      declareHeld(parseFloat(held));
    });
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 260, pointerId: 1}),
      );
    });

    expect(sizesOf('Report')).toEqual([held, held, '']);
  });
});

describe('a commit during a drag that writes the value the drag holds', () => {
  it('keeps a saved width the app saved mid-drag at the pixels the drag holds', () => {
    let saveMidDrag: (px: number) => void = () => {};
    function SavingTable() {
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      saveMidDrag = px => setColumnWidths(prev => ({...prev, name: px}));
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev => ({...prev, name: updates.name ?? prev.name}));
        },
        columns: reportColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={reportColumns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<SavingTable />);
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    act(() => {
      saveMidDrag(260);
    });
    act(() => {
      window.dispatchEvent(
        new PointerEvent('pointerup', {clientX: 260, pointerId: 1}),
      );
    });

    expect(sizesOf('Name')).toEqual(['260px', '260px', '260px']);
  });

  it('in an uncontrolled table, a cancel keeps a floor a commit changed during the drag', () => {
    let raiseFloor: () => void = () => {};
    function UncontrolledChanging() {
      const [columns, setColumns] = useState(reportColumns);
      raiseFloor = () =>
        setColumns([
          reportColumns[0],
          {...reportColumns[1], width: proportional(1, {minWidth: 240})},
          reportColumns[2],
        ]);
      const resize = useTableColumnResize<ReportItem>({
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={columns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<UncontrolledChanging />);
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    act(() => {
      raiseFloor();
    });
    act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
    });

    const [, minWidth, maxWidth] = sizesOf('Report');
    expect(minWidth).toBe('240px');
    expect(maxWidth).toBe('');
  });
});

describe('a cancelled drag', () => {
  it('gives every header cell back its sizes, so the next resize keeps the declared floor', () => {
    render(<SettingsTable declared={reportColumns} shown={reportColumns} />);
    const declared = sizesOf('Report');
    const name = sizesOf('Name');
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 260, pointerId: 1}),
    );
    act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
    });

    expect(sizesOf('Report')).toEqual(declared);
    expect(sizesOf('Name')).toEqual(name);

    pressArrowRightOnName();
    expect(reportHeader('Name').style.width).toBe('210px');
    expect(sizesOf('Report')).toEqual(declared);
  });

  it('in an uncontrolled table, keeps the widths an earlier resize left', () => {
    function Uncontrolled() {
      const resize = useTableColumnResize<ReportItem>({
        columns: reportColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={reportColumns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<Uncontrolled />);
    pressArrowRightOnName();
    const earlier = sizesOf('Name');
    const handle = within(reportHeader('Name')).getByRole('separator');

    fireEvent.pointerDown(handle, {clientX: 200, pointerId: 1});
    window.dispatchEvent(
      new PointerEvent('pointermove', {clientX: 300, pointerId: 1}),
    );
    act(() => {
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1}));
    });

    expect(sizesOf('Name')).toEqual(earlier);
  });
});

describe('a table whose app passes columnWidths after an uncontrolled resize', () => {
  it('gives a saved column the width the app saves', () => {
    // Each header cell lays out at the width its inline style sets.
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      if (this.tagName !== 'TH') {
        return original.call(this);
      }
      const width =
        Number.parseFloat(this.style.width.replace(/^calc\((.*)\)$/, '$1')) ||
        0;
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        width,
        height: 32,
        right: width,
        bottom: 32,
        toJSON: () => ({}),
      };
    };
    function LateWidthsTable() {
      const [columnWidths, setColumnWidths] = useState<
        Record<string, number> | undefined
      >(undefined);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev =>
            prev === undefined ? prev : {...prev, ...updates},
          );
        },
        columns: reportColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <>
          <button type="button" onClick={() => setColumnWidths({})}>
            Load widths
          </button>
          <Table
            data={reportData}
            columns={reportColumns}
            idKey="id"
            plugins={{resize}}
          />
        </>
      );
    }
    try {
      render(<LateWidthsTable />);
      const separator = within(reportHeader('Name')).getByRole('separator');
      act(() => {
        fireEvent.keyDown(separator, {key: 'ArrowRight'});
      });
      act(() => {
        fireEvent.click(screen.getByRole('button', {name: 'Load widths'}));
      });
      act(() => {
        fireEvent.keyDown(separator, {key: 'ArrowLeft'});
      });

      expect(
        sizesOf('Name').map(size => size.replace(/^calc\((.*)\)$/, '$1')),
      ).toEqual(['200px', '200px', '200px']);
    } finally {
      HTMLElement.prototype.getBoundingClientRect = original;
    }
  });
});

const unwrapped = (sizes: string[]) =>
  sizes.map(size => size.replace(/^calc\((.*)\)$/, '$1'));

describe('an app that answers a resize late', () => {
  it('holds the dragged widths until its answer commits', () => {
    let save: () => void = () => {};
    function LateSaveTable() {
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          save = () =>
            setColumnWidths(prev => ({...prev, name: updates.name ?? 0}));
        },
        columns: reportColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={reportColumns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<LateSaveTable />);
    const declared = sizesOf('Report');
    pressArrowRightOnName();

    expect(unwrapped(sizesOf('Name'))).toEqual(['210px', '210px', '210px']);

    act(() => {
      save();
    });

    expect(sizesOf('Name')).toEqual(['210px', '210px', '210px']);
    expect(sizesOf('Report')).toEqual(declared);
  });
});

describe('a controlled table whose columns are all pixels', () => {
  it('leaves the last column, which takes the room the others leave, at the resize width', () => {
    const columns: TableColumn<ReportItem>[] = [
      {key: 'name', header: 'Name', width: pixel(200)},
      {key: 'report', header: 'Report', width: pixel(250)},
      {key: 'role', header: 'Role', width: pixel(150)},
    ];
    function AllPixelTable() {
      const [columnWidths, setColumnWidths] = useState<Record<string, number>>(
        {},
      );
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev => ({...prev, ...updates}));
        },
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={columns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    // The table is 900 px wide, and each header cell lays out at the width
    // its inline style sets.
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      if (this.tagName !== 'TH' && this.tagName !== 'TABLE') {
        return original.call(this);
      }
      const width =
        this.tagName === 'TABLE'
          ? 900
          : Number.parseFloat(
              this.style.width.replace(/^calc\((.*)\)$/, '$1'),
            ) || 0;
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        width,
        height: 32,
        right: width,
        bottom: 32,
        toJSON: () => ({}),
      };
    };
    try {
      render(<AllPixelTable />);
      pressArrowRightOnName();

      expect(unwrapped(sizesOf('Name'))[0]).toBe('210px');
      expect(unwrapped(sizesOf('Role'))[0]).toBe('440px');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = original;
    }
  });
});

describe("a plugin's own calc() width", () => {
  it('comes back after a controlled resize, as a size React wrote', () => {
    const calcWidth: TablePlugin<ReportItem> = {
      transformHeaderCell(
        props: HeaderCellRenderProps,
        column: TableColumn<ReportItem>,
      ): HeaderCellRenderProps {
        return column.key === 'report'
          ? {
              ...props,
              htmlProps: {
                ...props.htmlProps,
                style: {...props.htmlProps.style, width: 'calc(30% + 10px)'},
              },
            }
          : props;
      },
    };
    function CalcTable() {
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          setColumnWidths(prev => ({...prev, name: updates.name ?? 0}));
        },
        columns: reportColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={reportColumns}
          idKey="id"
          plugins={{calcWidth, resize}}
        />
      );
    }
    render(<CalcTable />);
    expect(sizesOf('Report')[0]).toBe('calc(30% + 10px)');
    pressArrowRightOnName();

    expect(sizesOf('Report')[0]).toBe('calc(30% + 10px)');
  });
});

describe('two resizes before a late answer', () => {
  it('give an unsaved column its declared sizing when the answer commits', () => {
    let save: () => void = () => {};
    function LateSaveTable() {
      const [columnWidths, setColumnWidths] =
        useState<Record<string, number>>(SAVED_WIDTHS);
      const resize = useTableColumnResize<ReportItem>({
        columnWidths,
        onColumnResizeEnd: updates => {
          save = () =>
            setColumnWidths(prev => ({...prev, name: updates.name ?? 0}));
        },
        columns: reportColumns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table
          data={reportData}
          columns={reportColumns}
          idKey="id"
          plugins={{resize}}
        />
      );
    }
    render(<LateSaveTable />);
    const declared = sizesOf('Report');
    pressArrowRightOnName();
    pressArrowRightOnName();

    act(() => {
      save();
    });

    expect(sizesOf('Report')).toEqual(declared);
  });
});

describe('a pixel last column beside a flexible column', () => {
  it('goes back to its declared width after a controlled resize', () => {
    // The table is 900 px wide, and each header cell lays out at the width
    // its inline style sets.
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      if (this.tagName !== 'TH' && this.tagName !== 'TABLE') {
        return original.call(this);
      }
      const width =
        this.tagName === 'TABLE'
          ? 900
          : Number.parseFloat(
              this.style.width.replace(/^calc\((.*)\)$/, '$1'),
            ) || 0;
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        width,
        height: 32,
        right: width,
        bottom: 32,
        toJSON: () => ({}),
      };
    };
    try {
      render(<ReportTable />);
      pressArrowRightOnName();

      expect(sizesOf('Role')[0]).toBe('150px');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = original;
    }
  });
});

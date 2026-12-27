// Copyright (c) Meta Platforms, Inc. and affiliates.
// @vitest-environment jsdom

/**
 * The custom row example is an orders Table. A plugin replaces the cells of a
 * cancelled order with one full-width cell that says what happened. Every
 * other order keeps one cell per column.
 */

import {act, type ComponentType} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

// The Total column formats each value with Intl.NumberFormat, so the values
// it formats show which rows ran the column renderers.
const formattedTotals: number[] = [];
let TableCustomRowTable: ComponentType;

beforeAll(async () => {
  const RealNumberFormat = Intl.NumberFormat;
  vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
    locales?: string | string[],
    options?: Intl.NumberFormatOptions,
  ) {
    const real = new RealNumberFormat(locales, options);
    return {
      format: (value: number) => {
        formattedTotals.push(value);
        return real.format(value);
      },
    } as Intl.NumberFormat;
  } as unknown as typeof Intl.NumberFormat);
  ({default: TableCustomRowTable} =
    await import('../../assets/templates/blocks/components/Table/TableCustomRowTable'));
});

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT =
  true;

let root: Root | null = null;
let container: HTMLElement;

function columnHeaders(): string[] {
  return Array.from(container.querySelectorAll('thead th')).map(
    th => th.textContent?.trim() ?? '',
  );
}

function bodyRows(): HTMLTableRowElement[] {
  return Array.from(container.querySelectorAll('tbody tr'));
}

function rowContaining(text: string): HTMLTableRowElement {
  const row = bodyRows().find(r => r.textContent?.includes(text));
  if (row == null) {
    throw new Error(`no body row contains "${text}"`);
  }
  return row;
}

beforeEach(() => {
  formattedTotals.length = 0;
  container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    root = createRoot(container);
    root.render(<TableCustomRowTable />);
  });
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
});

describe('Table custom row example', () => {
  it('renders one row for each order under the column headers', () => {
    expect(columnHeaders()).toEqual(['Order', 'Customer', 'Status', 'Total']);
    expect(bodyRows()).toHaveLength(5);
  });

  it('renders a cancelled order as one cell across every column', () => {
    const row = rowContaining('#1043');
    const cells = row.querySelectorAll('td');
    expect(cells).toHaveLength(1);
    expect(cells[0].colSpan).toBe(4);
    expect(cells[0].textContent).toContain('Order #1043 was cancelled');
    expect(cells[0].textContent).toContain('Refund sent to Bruno Silva');
  });

  it('does not run the column renderers for a cancelled order', () => {
    const row = rowContaining('#1043');
    expect(row.textContent).not.toContain('£');
    expect(row.textContent).not.toContain('Cancelled');
    expect(formattedTotals).not.toContain(64.5);
    expect(formattedTotals).toEqual(
      expect.arrayContaining([120, 310.25, 42, 89.99]),
    );
  });

  it('keeps one cell per column for the other orders', () => {
    const row = rowContaining('#1042');
    const cells = Array.from(row.querySelectorAll('td')).map(
      td => td.textContent?.trim() ?? '',
    );
    expect(cells).toEqual(['#1042', 'Ana Costa', 'Shipped', '£120.00']);
    for (const order of ['#1044', '#1045', '#1046']) {
      expect(rowContaining(order).querySelectorAll('td')).toHaveLength(4);
    }
  });
});

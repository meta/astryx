// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import {act, cleanup, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import StackedBarChart from '../components/docs/chart-types-examples/StackedBarChart';

vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps the exact counts in the stock screen-reader table only', () => {
  const measure: Array<() => void> = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private notify: ResizeObserverCallback) {}
      observe(target: Element) {
        measure.push(() =>
          this.notify(
            [
              {target, contentRect: DOMRect.fromRect({width: 520})},
            ] as ResizeObserverEntry[],
            this as unknown as ResizeObserver,
          ),
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
  render(<StackedBarChart />);
  act(() => measure.forEach(notify => notify()));
  expect(
    screen.getByRole('img', {name: 'Orders by product and channel'}),
  ).toBeInTheDocument();
  const table = screen.getByRole('table', {
    name: /Orders by product and channel/i,
  });
  expect(screen.getAllByRole('table', {hidden: true})).toEqual([table]);
  expect(
    screen.queryByRole('button', {name: /exact counts/i}),
  ).not.toBeInTheDocument();
  const rows = within(table).getAllByRole('row');
  expect(
    within(rows[0])
      .getAllByRole('columnheader')
      .map(cell => cell.textContent),
  ).toEqual(['product', 'online', 'store']);
  expect(
    rows.slice(1).map(row => [
      within(row).getByRole('rowheader').textContent,
      ...within(row)
        .getAllByRole('cell')
        .map(cell => cell.textContent),
    ]),
  ).toEqual([
    ['Sneakers', '64', '30'],
    ['Jackets', '47', '34'],
    ['Bags', '36', '27'],
  ]);
});

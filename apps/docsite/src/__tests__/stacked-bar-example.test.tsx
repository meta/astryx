// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

import {cleanup, render, screen, within} from '@testing-library/react';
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

it('shows each segment’s exact counts without relying on the bar colors', () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  render(<StackedBarChart />);
  const table = screen.getByRole('table', {
    name: 'Order counts by product and channel',
  });
  const rows = within(table).getAllByRole('row');
  expect(
    within(rows[0])
      .getAllByRole('columnheader')
      .map(cell => cell.textContent),
  ).toEqual(['Product', 'Online', 'In-store']);
  expect(
    rows.slice(1).map(row =>
      within(row)
        .getAllByRole('cell')
        .map(cell => cell.textContent),
    ),
  ).toEqual([
    ['Sneakers', '64', '30'],
    ['Jackets', '47', '34'],
    ['Bags', '36', '27'],
  ]);
});

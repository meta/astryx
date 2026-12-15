// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import ExploreOrders from '../components/docs/foundations-examples/ExploreOrders';
import OrderStates from '../components/docs/foundations-examples/OrderStates';
import OrderValues from '../components/docs/foundations-examples/OrderValues';

// Vitest does not run the docsite's StyleX transform. Astryx imports use the
// built packages; browser tests cover painted output and keyboard input.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('renders zero and no report as separate exact values', () => {
  render(<OrderValues />);
  const table = screen.getByRole('table', {name: 'Daily order counts'});
  expect(within(table).getByRole('row', {name: 'Tue 0'})).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Wed No report'}),
  ).toBeInTheDocument();
});

it('announces clearing the filter in a region already present before the action', () => {
  const {container} = render(
    <OrderStates initialState="No matching results" />,
  );
  const status = () => container.querySelector('div[role="status"]');
  const before = status();
  expect(before).toBeEmptyDOMElement();

  fireEvent.click(screen.getByRole('button', {name: 'Clear filters'}));

  expect(status()).toBe(before);
  expect(before).toHaveTextContent('Showing all regions.');
});

it('exposes exact counts on demand and drops only the toggled channel', () => {
  render(<ExploreOrders lesson="legend" />);
  const disclose = screen.getByRole('button', {name: 'View order counts'});
  expect(disclose).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(disclose);
  expect(disclose).toHaveAttribute('aria-expanded', 'true');
  const table = screen.getByRole('table', {name: 'Order counts · West'});
  expect(
    within(table).getByRole('row', {name: 'Jun 1–7 148 98'}),
  ).toBeInTheDocument();

  const online = screen.getByRole('button', {name: 'Online', pressed: true});
  fireEvent.click(online);
  expect(online).toHaveAttribute('aria-pressed', 'false');
  expect(online).toBeEnabled();
  expect(
    within(table).queryByRole('columnheader', {name: 'Online'}),
  ).not.toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Jun 1–7 98'}),
  ).toBeInTheDocument();
  fireEvent.click(online);
  expect(online).toHaveAttribute('aria-pressed', 'true');
  expect(
    within(table).getByRole('row', {name: 'Jun 1–7 148 98'}),
  ).toBeInTheDocument();
});

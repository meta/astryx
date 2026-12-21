// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import ChartAnatomy from '../components/docs/foundations-examples/ChartAnatomy';
import LiveOrders from '../components/docs/foundations-examples/LiveOrders';
import OrderStates from '../components/docs/foundations-examples/OrderStates';
import OrderValues from '../components/docs/foundations-examples/OrderValues';
import ProductSeries from '../components/docs/foundations-examples/ProductSeries';

// Vitest does not run the docsite's StyleX transform. Astryx imports use the
// built packages; browser tests cover painted output and keyboard input.
vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

const observedSizes = new Map<Element, () => void>();

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private notify: ResizeObserverCallback) {}

      observe(target: Element) {
        observedSizes.set(target, () => {
          const contentRect = new DOMRect(0, 0, 520, 175);
          this.notify([{target, contentRect} as ResizeObserverEntry], this);
        });
      }

      unobserve(target: Element) {
        observedSizes.delete(target);
      }

      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  observedSizes.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the product chart to the three leaders and the Other total', () => {
  render(<ProductSeries />);
  act(() => {
    observedSizes.forEach(notify => notify());
  });

  const legend = screen.getByRole('list', {name: /legend/i});
  expect(
    within(legend)
      .getAllByRole('listitem')
      .map(item => item.textContent),
  ).toEqual(['Sneakers', 'Jackets', 'Bags', 'Other (7 products)']);
  const table = screen.getByRole('table', {name: /Monthly product sales/i});
  expect(
    within(table).getByRole('row', {name: 'Apr 420 360 260 228'}),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'May 390 330 300 238'}),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Jun 510 370 310 210'}),
  ).toBeInTheDocument();
});

it('shows the Anatomy example with the chart legend and labeled target', () => {
  const {container} = render(<ChartAnatomy />);
  act(() => {
    observedSizes.forEach(notify => notify());
  });

  const chart = screen.getByRole('img', {
    name: 'Weekly orders by sales channel',
  });
  expect(chart).toHaveAccessibleDescription(
    'June 1–28 · Weekly target: 80 orders per channel',
  );
  expect(within(chart).getByText('Target: 80 orders')).toBeInTheDocument();
  const annotations = container.querySelector(
    'svg[aria-hidden="true"][pointer-events="none"]',
  );
  expect(annotations).toBeInTheDocument();
  expect(annotations?.querySelectorAll('circle')).toHaveLength(8);
  expect(
    [...(annotations?.querySelectorAll('text') ?? [])].map(
      item => item.textContent,
    ),
  ).toEqual(['1', '2', '5', '3', '4', '7', '8', '6']);
  const markerX = (number: string) =>
    Array.from(annotations?.querySelectorAll('text') ?? [])
      .find(label => label.textContent === number)
      ?.parentElement?.querySelector('circle')
      ?.getAttribute('cx');
  expect(markerX('8')).toBeDefined();
  expect(markerX('8')).toBe(markerX('1'));
  expect(markerX('8')).toBe(markerX('2'));
  expect(markerX('8')).toBe(markerX('5'));
  const legend = screen.getByRole('list', {name: /legend/i});
  expect(
    within(legend)
      .getAllByRole('listitem')
      .map(item => item.textContent),
  ).toEqual(['Online', 'In-store']);
  expect(
    within(
      screen.getByRole('table', {name: /weekly orders by sales channel/i}),
    ).getByRole('row', {name: 'Jun 15 66 45'}),
  ).toBeInTheDocument();
});

it('labels missing weeks “No data”, distinct from zero, in the chart and both tables', () => {
  render(<OrderValues />);
  act(() => observedSizes.forEach(notify => notify()));
  expect(
    screen.getByRole('img', {name: 'Weekly orders'}),
  ).toHaveAccessibleDescription(
    'Weeks of May 4–Aug 24 · Jun 8: 0 orders · Jun 15 and 29: no data',
  );
  // Layout & interactions: label missing values “No data”.
  const tables = screen.getAllByRole('table', {name: /Weekly orders/});
  expect(tables).toHaveLength(2);
  for (const table of tables) {
    for (const name of [
      'Jun 8 0',
      'Jun 15 No data',
      'Jun 22 61',
      'Jun 29 No data',
    ]) {
      // A string name matches the row's whole accessible name.
      expect(within(table).getByRole('row', {name})).toBeInTheDocument();
    }
  }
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

it('announces retry loading through the spinner without a second live status', async () => {
  vi.spyOn(document, 'readyState', 'get').mockReturnValue('complete');
  const onRetry = vi.fn();
  const {container} = render(
    <OrderStates initialState="Error" onRetry={onRetry} />,
  );

  fireEvent.click(screen.getByRole('button', {name: 'Retry'}));

  expect(onRetry).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole('progressbar', {name: 'Loading weekly orders…'}),
  ).toBeInTheDocument();
  expect(within(container).getByRole('status')).toBeEmptyDOMElement();
  await waitFor(() => {
    const loadingStatuses = screen
      .getAllByRole('status')
      .filter(status => status.textContent?.includes('Loading weekly orders…'));
    expect(loadingStatuses).toHaveLength(1);
  });
});

it('mounts the live chart status region empty and announces an update in it', () => {
  const {container, rerender} = render(<LiveOrders />);
  const statuses = () =>
    Array.from(container.querySelectorAll('[role="status"]'));
  const [mounted] = statuses();
  expect(statuses()).toHaveLength(1);
  expect(mounted).toBeEmptyDOMElement();

  rerender(<LiveOrders status="The 9:20 count rose from 51 to 57 orders." />);

  expect(statuses()).toEqual([mounted]);
  expect(mounted).toHaveTextContent(
    'The 9:20 count rose from 51 to 57 orders.',
  );
});

it('mounts the live chart status region empty even when it starts with a status', () => {
  const {container, rerender} = render(
    <LiveOrders status="The 9:20 count rose from 51 to 57 orders." />,
  );
  const statuses = () =>
    Array.from(container.querySelectorAll('[role="status"]'));
  const [mounted] = statuses();
  expect(statuses()).toHaveLength(1);
  expect(mounted).toBeEmptyDOMElement();
  expect(
    screen.getByText('The 9:20 count rose from 51 to 57 orders.'),
  ).toBeInTheDocument();

  rerender(<LiveOrders status="A 9:25 reading arrived." />);

  expect(statuses()).toEqual([mounted]);
  expect(mounted).toHaveTextContent('A 9:25 reading arrived.');
});

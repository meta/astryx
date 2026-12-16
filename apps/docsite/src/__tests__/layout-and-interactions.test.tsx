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
import LineChart from '../components/docs/chart-types-examples/LineChart';
import ChartAnatomy from '../components/docs/foundations-examples/ChartAnatomy';
import ExploreOrders from '../components/docs/foundations-examples/ExploreOrders';
import OrderStates from '../components/docs/foundations-examples/OrderStates';
import OrderValues from '../components/docs/foundations-examples/OrderValues';
import ProductSeries from '../components/docs/foundations-examples/ProductSeries';
import RelatedCharts from '../components/docs/foundations-examples/RelatedCharts';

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
  const chart = screen.getByRole('img', {name: 'Monthly product sales'});
  expect(
    legend.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
  expect(
    within(legend)
      .getAllByRole('listitem')
      .map(item => item.textContent),
  ).toEqual(['Sneakers', 'Jackets', 'Bags', 'Other (7 products)']);
  const table = screen.getByRole('table', {name: /Monthly product sales/i});
  expect(within(table).getAllByRole('row')).toHaveLength(13);
  expect(
    within(table).getByRole('row', {name: 'Jul 318 276 205 194'}),
  ).toBeInTheDocument();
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

it('plots an isolated weekly order count between two missing reports', () => {
  render(<LineChart />);
  act(() => observedSizes.forEach(notify => notify()));

  const chart = screen.getByRole('img', {name: 'Weekly online orders'});
  expect(chart.querySelectorAll('circle')).toHaveLength(15);
  const table = screen.getByRole('table', {name: /weekly online orders/i});
  expect(within(table).getAllByRole('row')).toHaveLength(18);
  for (const name of ['Jun 15 No data', 'Jun 22 61', 'Jun 29 No data']) {
    expect(within(table).getByRole('row', {name})).toBeInTheDocument();
  }

  const path = chart.querySelector('path[d][fill="none"]');
  expect(path?.getAttribute('d')?.match(/M/g)).toHaveLength(3);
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
    'From June 1 to 28, the target was 80 orders per channel each week.',
  );
  expect(within(chart).getByText('Target: 80 orders')).toBeInTheDocument();
  const annotations = container.querySelector(
    'svg[aria-hidden="true"][pointer-events="none"]',
  );
  expect(annotations).toBeInTheDocument();
  expect(annotations?.querySelectorAll('circle')).toHaveLength(7);
  expect(
    [...(annotations?.querySelectorAll('text') ?? [])].map(
      item => item.textContent,
    ),
  ).toEqual(['1', '2', '5', '3', '4', '7', '8']);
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

it('renders all related chart panels with their own subtitles', () => {
  render(<RelatedCharts />);
  act(() => observedSizes.forEach(notify => notify()));

  for (const region of ['West', 'East']) {
    expect(
      screen.getByRole('img', {name: `${region} · Checkout requests`}),
    ).toHaveAccessibleDescription('Each bar shows one week of requests.');
  }
  expect(
    screen.getByRole('img', {name: 'Checkout response time'}),
  ).toHaveAccessibleDescription('Weekly medians are measured in milliseconds.');
});

it('keeps zero and no report distinct in the chart and its built-in data table', () => {
  render(<OrderValues />);
  act(() => observedSizes.forEach(notify => notify()));
  expect(
    screen.getByRole('img', {name: 'Daily orders'}),
  ).toHaveAccessibleDescription(
    'Tuesday had no orders, and Wednesday was not reported.',
  );
  const table = screen.getByRole('table', {name: /Daily orders/});
  expect(screen.getAllByRole('table')).toEqual([table]);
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

it.each([
  [
    'selection',
    'Week',
    'Jun 8–14',
    'Jun 8–14: 271 orders. The chart still shows all three weeks.',
  ],
  ['filter', 'Region', 'East', 'East · Sample order counts'],
  ['drill', 'Week', 'Jun 8–14', 'West · Sample order counts'],
] as const)(
  'mounts the %s lesson status region empty and announces a change in it',
  (lesson, label, option, announcement) => {
    const {container} = render(<ExploreOrders lesson={lesson} />);
    const statuses = () =>
      Array.from(container.querySelectorAll('[role="status"]'));
    const mounted = statuses();
    expect(mounted.length).toBeGreaterThan(0);
    for (const status of mounted) {
      expect(status).toBeEmptyDOMElement();
    }

    fireEvent.click(screen.getByRole('button', {name: 'Filters'}));
    fireEvent.click(screen.getByRole('combobox', {name: label}));
    fireEvent.click(screen.getByRole('option', {name: option}));

    const announcing = statuses().filter(
      status => status.textContent === announcement,
    );
    expect(announcing).toHaveLength(1);
    expect(mounted).toContain(announcing[0]);
  },
);

it.each(['selection', 'filter', 'drill'] as const)(
  'draws channel bars side by side in the %s lesson',
  lesson => {
    render(<ExploreOrders lesson={lesson} />);
    act(() => {
      observedSizes.forEach(notify => notify());
    });

    expect(screen.getByRole('button', {name: 'Filters'})).toBeInTheDocument();
    const chart = screen.getByRole('img', {name: /Online.*In-store/});
    const bars = chart.querySelectorAll('g[clip-path] > g');
    expect(bars).toHaveLength(2);
    const online = bars[0].querySelectorAll('path');
    const store = bars[1].querySelectorAll('path');
    expect(online).toHaveLength(3);
    expect(store).toHaveLength(3);

    const xCoordinates = (path: SVGPathElement) => {
      const coordinates = Array.from(
        path.getAttribute('d')!.matchAll(/[MHQ](-?[\d.]+)/g),
        match => Number(match[1]),
      );
      expect(coordinates.length).toBeGreaterThan(1);
      return coordinates;
    };
    online.forEach((bar, index) => {
      expect(Math.max(...xCoordinates(bar))).toBeLessThan(
        Math.min(...xCoordinates(store[index])),
      );
    });
  },
);

it('keeps hidden channels operable and updates the built-in data table', () => {
  render(<ExploreOrders lesson="legend" />);
  act(() => observedSizes.forEach(notify => notify()));
  const table = screen.getByRole('table', {name: /Weekly orders/});
  expect(
    screen.queryByRole('button', {name: 'View order counts'}),
  ).not.toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Jun 1–7 148 98'}),
  ).toBeInTheDocument();

  const online = screen.getByRole('button', {name: 'Online'});
  expect(online).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(online);
  expect(online).toHaveAttribute('aria-pressed', 'false');
  expect(online.querySelector('s')).toHaveTextContent('Online');
  expect(online).toBeEnabled();
  expect(
    within(table).getByRole('row', {name: 'Jun 1–7 98'}),
  ).toBeInTheDocument();
  fireEvent.click(online);
  expect(online).toHaveAttribute('aria-pressed', 'true');
  expect(
    within(table).getByRole('row', {name: 'Jun 1–7 148 98'}),
  ).toBeInTheDocument();
});

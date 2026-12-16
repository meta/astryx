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
import LegendDirection from '../components/docs/foundations-examples/LegendDirection';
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
    screen.getByRole('img', {name: 'Weekly orders'}),
  ).toHaveAccessibleDescription(
    'The week of June 8 had zero orders, and the June 15 and June 29 reports are missing.',
  );
  const table = screen.getByRole('table', {name: /Weekly orders/});
  expect(screen.getAllByRole('table')).toEqual([table]);
  expect(within(table).getByRole('row', {name: 'Jun 8 0'})).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Jun 15 No report'}),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Jun 22 61'}),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Jun 29 No report'}),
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

it.each([false, true])(
  'keeps the ten-week legend above the plot and shows horizontal gridlines (RTL: %s)',
  rtl => {
    render(<LegendDirection rtl={rtl} />);
    act(() => observedSizes.forEach(notify => notify()));
    const chart = screen.getByRole('img', {
      name: 'Weekly orders by sales channel',
    });
    expect(chart.closest('[dir]')).toHaveAttribute('dir', rtl ? 'rtl' : 'ltr');
    const horizontalPlotLines = Array.from(
      chart.querySelectorAll('line'),
    ).filter(
      line =>
        line.getAttribute('x1') === '0' &&
        line.getAttribute('y1') !== null &&
        line.getAttribute('y1') === line.getAttribute('y2') &&
        Number(line.getAttribute('x2')) > 100,
    );
    expect(horizontalPlotLines.length).toBeGreaterThan(1);
    const legend = screen.getByRole('list', {name: /legend/i});
    expect(
      legend.compareDocumentPosition(chart) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
    const table = screen.getByRole('table', {
      name: /weekly orders by sales channel/i,
    });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(11);
    expect(rows[1]).toHaveTextContent('Jun 1');
    expect(rows.at(-1)).toHaveTextContent('Aug 3');
  },
);

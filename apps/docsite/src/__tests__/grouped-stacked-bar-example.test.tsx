// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @input The live Chart types grouped and stacked bar example.
 * @output Proof that each channel keeps one color in both years, that the
 *   legend lists each channel once, and that tooltip labels still name the
 *   year and the channel.
 * @position Docsite Chart types regression tests.
 */

import '@testing-library/jest-dom/vitest';
import {act, cleanup, render, screen, within} from '@testing-library/react';
import type {ComponentProps, ReactNode} from 'react';
import type * as Charts from '@astryxdesign/charts';
import {afterEach, expect, it, vi} from 'vitest';
import GroupedStackedBarChart from '../components/docs/chart-types-examples/GroupedStackedBarChart';

type RecordedSeries = {key: string; label?: string; color?: unknown};
const chartProps = vi.hoisted(
  () =>
    [] as Array<{
      series: RecordedSeries[];
      legend?: unknown;
      tooltip?: unknown;
    }>,
);

vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

// Records what the example hands the chart.
vi.mock('@astryxdesign/charts', async importOriginal => {
  const charts = await importOriginal<typeof Charts>();
  function Chart(props: ComponentProps<typeof charts.Chart>) {
    chartProps.push(props as unknown as (typeof chartProps)[number]);
    return <charts.Chart {...props} />;
  }
  return {...charts, Chart};
});

afterEach(() => {
  cleanup();
  chartProps.length = 0;
  vi.unstubAllGlobals();
});

function renderMeasured() {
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
  render(<GroupedStackedBarChart />);
  act(() => measure.forEach(notify => notify()));
}

it('colors each channel the same in both years, and in no other channel', () => {
  renderMeasured();
  const {series} = chartProps.at(-1) ?? {series: []};
  const colorOf = (key: string) => series.find(item => item.key === key)?.color;
  // The data keys name the year and the channel.
  expect(colorOf('2026 Online')).toBeTruthy();
  expect(colorOf('2026 In-store')).toBeTruthy();
  expect(colorOf('2025 Online')).toBe(colorOf('2026 Online'));
  expect(colorOf('2025 In-store')).toBe(colorOf('2026 In-store'));
  expect(colorOf('2026 In-store')).not.toBe(colorOf('2026 Online'));
  // Each bar still names its year and channel, which the tooltip reads.
  expect(series.map(item => item.label ?? item.key)).toEqual([
    '2025 Online',
    '2025 In-store',
    '2026 Online',
    '2026 In-store',
  ]);
});

it("lists each channel once in the legend, in its bars' colors", () => {
  renderMeasured();
  const {series, legend: legendProp} = chartProps.at(-1) ?? {series: []};
  const colorOf = (key: string) => series.find(item => item.key === key)?.color;
  const items = (legendProp as {items?: Array<{label: string; color: unknown}>})
    ?.items;
  expect(items?.map(item => [item.label, item.color])).toEqual([
    ['Online', colorOf('2026 Online')],
    ['In-store', colorOf('2026 In-store')],
  ]);
  const legend = screen.getByRole('list');
  expect(
    within(legend)
      .getAllByRole('listitem')
      .map(item => item.textContent),
  ).toEqual(['Online', 'In-store']);
  // The subtitle still names the year on each side.
  expect(
    screen.getByText('Average orders per week · Left: 2025 · Right: 2026', {
      selector: 'span',
    }),
  ).toBeInTheDocument();
});

it('groups the tooltip by year, with Online and In-store in each and no total', () => {
  renderMeasured();
  const {series, tooltip} = chartProps.at(-1) ?? {series: []};
  const renderCard = (
    tooltip as {render?: (x: unknown, rows: unknown[]) => ReactNode}
  )?.render;
  expect(renderCard).toBeTypeOf('function');
  const values: Record<string, number> = {
    '2025 Online': 49,
    '2025 In-store': 24,
    '2026 Online': 64,
    '2026 In-store': 30,
  };
  const rows = series.map(item => ({
    key: item.key,
    label: item.label ?? item.key,
    color: String(item.color),
    type: 'bar',
    value: values[item.key],
    formattedValue: String(values[item.key]),
  }));
  cleanup();
  render(<>{renderCard?.('Sneakers', rows)}</>);
  expect(screen.getByText('Sneakers')).toBeInTheDocument();
  expect(screen.getByText('2025')).toBeInTheDocument();
  expect(screen.getByText('2026')).toBeInTheDocument();
  expect(screen.getAllByText('Online')).toHaveLength(2);
  expect(screen.getAllByText('In-store')).toHaveLength(2);
  // Reading order pairs each value with its year and channel.
  expect(
    screen
      .getAllByText(/^(Sneakers|2025|2026|Online|In-store|\d+)$/)
      .map(node => node.textContent),
  ).toEqual([
    'Sneakers',
    '2025',
    'Online',
    '49',
    'In-store',
    '24',
    '2026',
    'Online',
    '64',
    'In-store',
    '30',
  ]);
  expect(screen.queryByText(/total/i)).not.toBeInTheDocument();
  expect(screen.queryByText('2025 Online')).not.toBeInTheDocument();
});

it('names the year and the channel in each data table column', () => {
  renderMeasured();
  const table = screen.getByRole('table', {
    name: /Orders by channel and year/i,
    hidden: true,
  });
  const header = within(table).getAllByRole('row', {hidden: true})[0];
  expect(
    within(header)
      .getAllByRole('columnheader', {hidden: true})
      .map(cell => cell.textContent),
  ).toEqual([
    'product',
    '2025 Online',
    '2025 In-store',
    '2026 Online',
    '2026 In-store',
  ]);
});

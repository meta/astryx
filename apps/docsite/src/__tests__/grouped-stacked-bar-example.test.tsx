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
import type {ComponentProps} from 'react';
import type * as Charts from '@astryxdesign/charts';
import {afterEach, expect, it, vi} from 'vitest';
import GroupedStackedBarChart from '../components/docs/chart-types-examples/GroupedStackedBarChart';

type RecordedSeries = {key: string; label?: string; color?: unknown};
const chartProps = vi.hoisted(
  () =>
    [] as Array<{
      series: RecordedSeries[];
      legend?: unknown;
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
  // The data keys name the channel: online and previousOnline are Online.
  expect(colorOf('online')).toBeTruthy();
  expect(colorOf('store')).toBeTruthy();
  expect(colorOf('previousOnline')).toBe(colorOf('online'));
  expect(colorOf('previousStore')).toBe(colorOf('store'));
  expect(colorOf('store')).not.toBe(colorOf('online'));
  // Each bar still names its year and channel, which the tooltip reads.
  expect(series.map(item => item.label)).toEqual([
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
    ['Online', colorOf('online')],
    ['In-store', colorOf('store')],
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

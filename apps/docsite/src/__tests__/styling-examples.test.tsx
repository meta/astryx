// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @input The live Styling chart and the authored guide snippets.
 * @output Coverage for candlestick geometry, exact values, and Code tab parity.
 * @position Docsite Styling regression tests.
 */

import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import '@testing-library/jest-dom/vitest';
import {act, cleanup, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, onTestFinished, vi} from 'vitest';
import SharePriceCandlestick from '../components/docs/foundations-examples/SharePriceCandlestick';
import ChartStyling from '../components/docs/foundations-examples/ChartStyling';
import ResponseTimeHeatmap from '../components/docs/foundations-examples/ResponseTimeHeatmap';
import DivergingBarChart from '../components/docs/chart-types-examples/DivergingBarChart';
import OrderChangeHeatmap from '../components/docs/foundations-examples/OrderChangeHeatmap';
import {getChartColors} from '@astryxdesign/charts';
import {resolveThemeTokens, Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {docs as guidance} from '../../../../packages/cli/assets/docs/tree/chart-color-guidance.doc.mjs';
import {docs as sequential} from '../../../../packages/cli/assets/docs/tree/chart-sequential-colors.doc.mjs';
import {docs as diverging} from '../../../../packages/cli/assets/docs/tree/chart-diverging-colors.doc.mjs';

vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function measureChart(width: number) {
  const measure: Array<() => void> = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        measure.push(() =>
          this.callback(
            [
              {target, contentRect: DOMRect.fromRect({width})},
            ] as ResizeObserverEntry[],
            this as unknown as ResizeObserver,
          ),
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
  return () => act(() => measure.splice(0).forEach(notify => notify()));
}

it('draws the 25 trading days of the candlestick example', () => {
  const measure = measureChart(480);
  render(<SharePriceCandlestick />);
  measure();
  const chart = screen.getByRole('img', {name: 'Example Co. share price'});
  const table = screen.getByRole('table', {
    name: 'Example Co. share price data',
  });
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map(cell => cell.textContent),
  ).toEqual(['day', 'open', 'high', 'low', 'close']);
  const rows = within(table).getAllByRole('row').slice(1);
  expect(rows).toHaveLength(25);
  expect(within(table).getAllByRole('cell')).toHaveLength(100);
  expect(rows[0]).toHaveAccessibleName('Mar 3 47.24 47.48 46.21 46.58');
  expect(rows[24]).toHaveAccessibleName('Apr 4 51.82 51.94 51.11 51.31');
  const bodies = chart.querySelectorAll(
    'rect[fill="var(--color-success)"], rect[fill="var(--color-error)"]',
  );
  expect(bodies).toHaveLength(25);
  expect(
    chart.querySelectorAll(
      'line[stroke="var(--color-success)"], line[stroke="var(--color-error)"]',
    ),
  ).toHaveLength(25);
});

it('uses default chart styling and no legend for the one-series quarterly chart', () => {
  const measure = measureChart(480);
  render(
    <Theme theme={neutralTheme} mode="light">
      <ChartStyling />
    </Theme>,
  );
  measure();
  const chart = screen.getByRole('img', {
    name: 'U.S. retail sales: percent sold online',
  });
  const [color] = getChartColors(neutralTheme).categorical(1);
  expect(chart.querySelector(`path[stroke="${color}"]`)).toHaveAttribute('d');
  expect(chart.querySelectorAll(`circle[fill="${color}"]`)).toHaveLength(4);
  expect(
    chart.querySelector(
      'line[stroke="var(--color-border-emphasized)"][stroke-dasharray="6 3"]',
    ),
  ).toBeInTheDocument();
  expect(screen.getAllByText('Example target: 12%').length).toBeGreaterThan(0);
  expect(screen.getByRole('row', {name: 'Q1 11.7%'})).toBeInTheDocument();
  // Anatomy: skip the legend for a single series.
  expect(screen.queryByRole('list', {name: /legend/i})).not.toBeInTheDocument();
});

it('colors response times with the single-hue blue ramp from light to dark', () => {
  const blocks = sequential.sections.flatMap(section => section.content);
  const index = blocks.findIndex(
    block =>
      block.type === 'heading' && 'text' in block && block.text === 'Blue',
  );
  const table = blocks[index + 1];
  // The Token reference lists the ramp from darkest to lightest.
  const stops = (table && 'rows' in table ? table.rows : [])
    .map(([cell]) => String(cell).replaceAll('`', ''))
    .reverse();
  expect(stops).toEqual(
    [1, 2, 3, 4, 5].map(step => `--color-data-blue-${step}`),
  );
  const source = readFileSync(
    resolve(
      __dirname,
      '../components/docs/foundations-examples/ResponseTimeHeatmap.tsx',
    ),
    'utf8',
  );
  expect(
    [...source.matchAll(/token\('(--color-data-[a-z0-9-]+)'\)/g)].map(
      ([, token]) => token,
    ),
  ).toEqual(stops);
});

it('labels the response-time scale in milliseconds and lists every time in a table', () => {
  // jsdom has no SVG geometry. The heatmap reads its plot's screen matrix,
  // and Astryx Charts falls back to the plot origin when it is null.
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => null;
  };
  const hadGetScreenCTM = 'getScreenCTM' in svgProto;
  if (!hadGetScreenCTM) {
    svgProto.getScreenCTM = () => null;
  }
  onTestFinished(() => {
    if (!hadGetScreenCTM) {
      delete svgProto.getScreenCTM;
    }
  });
  const measure = measureChart(520);
  render(
    <Theme theme={neutralTheme} mode="light">
      <ResponseTimeHeatmap />
    </Theme>,
  );
  measure();
  for (const label of ['100 ms', '250 ms', '400 ms']) {
    expect(screen.getByText(label, {exact: true})).toBeInTheDocument();
  }
  expect(screen.getByText('View exact times')).toBeInTheDocument();
  const table = screen.getByRole('table', {
    name: 'Median response time by hour and weekday, in milliseconds',
    hidden: true,
  });
  expect(
    within(table).getByRole('row', {
      name: '18:00 176 182 190 198 371',
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(within(table).getAllByRole('row', {hidden: true})).toHaveLength(6);
});

it.each([
  ['Daily share prices', 'foundations-examples/SharePriceCandlestick'],
  ['Online orders by day and time of day', 'foundations-examples/Heatmap'],
  [
    'Change in online orders from last week',
    'foundations-examples/OrderChangeHeatmap',
  ],
  ['Chart styling in practice', 'foundations-examples/ChartStyling'],
  ['Compare revenue and costs', 'QuarterlyRevenueAndCosts'],
  [
    'Median response time by hour and weekday',
    'foundations-examples/ResponseTimeHeatmap',
  ],
] as const)('shows the live source in the Code tab for %s', (label, file) => {
  const code = guidance.sections
    .flatMap(section => section.content)
    .find(block => block.type === 'code' && block.label === label);
  const snippet = code && 'code' in code ? code.code : undefined;
  const source = readFileSync(
    resolve(__dirname, `../components/docs/${file}.tsx`),
    'utf8',
  );
  expect(snippet).toBe(
    source
      .slice(source.indexOf("'use client';"))
      .replace(/\n\/\*\*[\s\S]*?\*\/\n/, '')
      .trim(),
  );
});

it('shows the candlestick once, under Diverging in Color sets', () => {
  const section = guidance.sections.find(({title}) => title === 'Color sets');
  const headings = section?.content.filter(
    block => block.type === 'heading' && 'text' in block,
  );
  const divergingIndex =
    headings?.findIndex(block => block.text === 'Diverging') ?? -1;
  expect(divergingIndex).toBeGreaterThanOrEqual(0);
  expect(headings?.[divergingIndex + 1]?.text).toBe('Daily share prices');
  const labels = guidance.sections
    .flatMap(({content}) => content)
    .flatMap(block => ('label' in block ? [block.label] : []));
  expect(labels.filter(label => label === 'Daily share prices')).toHaveLength(
    1,
  );
  expect(labels).not.toContain('Compare spending with budget');
});

it('uses semantic colors for both signs of monthly profit and loss', () => {
  const measure = measureChart(480);
  render(
    <Theme theme={neutralTheme} mode="light">
      <DivergingBarChart />
    </Theme>,
  );
  measure();
  const chart = screen.getByRole('img', {name: 'Monthly profit and loss'});
  const {positive, negative} = getChartColors(neutralTheme).semantic;
  expect(chart.querySelectorAll(`path[fill="${positive}"]`)).toHaveLength(3);
  expect(chart.querySelectorAll(`path[fill="${negative}"]`)).toHaveLength(2);
  expect(screen.getByText('$0')).toBeInTheDocument();
  const legend = screen.getByRole('list', {name: /legend/i});
  expect(legend).toHaveTextContent('Profit');
  expect(legend).toHaveTextContent('Loss');
  expect(
    Array.from(legend.querySelectorAll('[role="listitem"]'), item =>
      item.textContent?.trim(),
    ),
  ).toEqual(['Profit', 'Loss']);
});

it('keeps the eight token-backed Yellow–orange–red swatches and no Yellow–green–blue table', () => {
  const blocks = sequential.sections.flatMap(section => section.content);
  const hasHeading = (text: string) =>
    blocks.findIndex(
      block =>
        block.type === 'heading' && 'text' in block && block.text === text,
    );
  expect(hasHeading('Yellow–green–blue')).toBe(-1);
  const index = hasHeading('Yellow–orange–red');
  expect(index).toBeGreaterThanOrEqual(0);
  const table = blocks[index + 1];
  expect(table && 'rows' in table ? table.rows : undefined).toEqual(
    [
      'yellow-1',
      'yellow-2',
      'orange-2',
      'orange-3',
      'categorical-orange',
      'orange-4',
      'red-4',
      'red-5',
    ].map(hue => {
      const token = `--color-data-${hue}`;
      return [
        `\`${token}\``,
        `{@swatch ${token} light}`,
        `{@swatch ${token} dark}`,
      ];
    }),
  );
});

/** WCAG 2.2 relative luminance of a #rrggbb color. */
function relativeLuminance(hex: string) {
  expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
  const [r, g, b] = [1, 3, 5].map(index => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it('builds the heatmap from Token reference stops that get darker in Core and Neutral, light and dark', () => {
  const blocks = sequential.sections.flatMap(section => section.content);
  const index = blocks.findIndex(
    block =>
      block.type === 'heading' &&
      'text' in block &&
      block.text === 'Yellow–orange–red',
  );
  const table = blocks[index + 1];
  const documented = (table && 'rows' in table ? table.rows : []).map(
    ([cell]) => String(cell).replaceAll('`', ''),
  );
  const heatmap = readFileSync(
    resolve(__dirname, '../components/docs/foundations-examples/Heatmap.tsx'),
    'utf8',
  );
  const stops = [
    ...heatmap.matchAll(/token\('(--color-data-[a-z0-9-]+)'\)/g),
  ].map(([, token]) => token);
  expect(stops.length).toBeGreaterThan(1);

  const positions = stops.map(stop => documented.indexOf(stop));
  stops.forEach((stop, i) => {
    expect(positions[i], `${stop} is in the Token reference table`).not.toBe(
      -1,
    );
  });
  for (let stop = 1; stop < stops.length; stop++) {
    expect(
      positions[stop],
      `${stops[stop]} comes after ${stops[stop - 1]} in the Token reference table`,
    ).toBeGreaterThan(positions[stop - 1]);
  }

  for (const [name, theme] of [
    ['Core', null],
    ['Neutral', neutralTheme],
  ] as const) {
    for (const mode of ['light', 'dark'] as const) {
      const tokens = resolveThemeTokens(theme, {mode});
      const luminances = stops.map(stop => relativeLuminance(tokens[stop]));
      for (let stop = 1; stop < stops.length; stop++) {
        expect(
          luminances[stop],
          `${name} ${mode}: ${stops[stop]} is darker than ${stops[stop - 1]}`,
        ).toBeLessThan(luminances[stop - 1]);
      }
    }
  }
});

it('colors the order-change heatmap with the Cold / Warm diverging stops, in order', () => {
  const blocks = diverging.sections.flatMap(section => section.content);
  const index = blocks.findIndex(
    block =>
      block.type === 'heading' &&
      'text' in block &&
      block.text === 'Cold / Warm',
  );
  const table = blocks.slice(index).find(block => 'rows' in block);
  const stops = (table && 'rows' in table ? table.rows : []).map(([cell]) =>
    String(cell).replaceAll('`', ''),
  );
  expect(stops).toHaveLength(11);
  expect(stops[5]).toBe('--color-data-gray-1');
  const source = readFileSync(
    resolve(
      __dirname,
      '../components/docs/foundations-examples/OrderChangeHeatmap.tsx',
    ),
    'utf8',
  );
  expect(
    [...source.matchAll(/token\('(--color-data-[a-z0-9-]+)'\)/g)].map(
      ([, token]) => token,
    ),
  ).toEqual(stops);
});

it('labels the order-change scale at both ends and 0%, and lists every change in a table', () => {
  // jsdom has no SVG geometry. The heatmap reads its plot's screen matrix,
  // and Astryx Charts falls back to the plot origin when it is null.
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => null;
  };
  const hadGetScreenCTM = 'getScreenCTM' in svgProto;
  if (!hadGetScreenCTM) {
    svgProto.getScreenCTM = () => null;
  }
  onTestFinished(() => {
    if (!hadGetScreenCTM) {
      delete svgProto.getScreenCTM;
    }
  });
  const measure = measureChart(520);
  render(
    <Theme theme={neutralTheme} mode="light">
      <OrderChangeHeatmap />
    </Theme>,
  );
  measure();
  // The table also holds 0% and +30%, so look for the labels outside it.
  for (const label of ['−30%', '0%', '+30%']) {
    expect(
      screen
        .getAllByText(label, {exact: true})
        .filter(element => !element.closest('table')),
      label,
    ).toHaveLength(1);
  }
  expect(screen.getByText('View exact changes')).toBeInTheDocument();
  const table = screen.getByRole('table', {
    name: 'Change in online orders from last week',
    hidden: true,
  });
  expect(
    within(table).getByRole('row', {
      name: 'Evening +10% −28% −4% +22% +30%',
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(within(table).getAllByRole('row', {hidden: true})).toHaveLength(4);
});

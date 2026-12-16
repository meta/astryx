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
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import HeatmapPreview from '../components/docs/foundations-examples/HeatmapPreview';
import SharePriceCandlestick from '../components/docs/foundations-examples/SharePriceCandlestick';
import ResponseTimeHeatmapPreview from '../components/docs/foundations-examples/ResponseTimeHeatmapPreview';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {docs as guidance} from '../../../../packages/cli/assets/docs/tree/chart-color-guidance.doc.mjs';
import {docs as diverging} from '../../../../packages/cli/assets/docs/tree/chart-diverging-colors.doc.mjs';
import {docs as sequential} from '../../../../packages/cli/assets/docs/tree/chart-sequential-colors.doc.mjs';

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

it('draws the 30 trading days from the standard Astryx candlestick story', () => {
  const measure = measureChart(480);
  render(<SharePriceCandlestick />);
  measure();
  const chart = screen.getByRole('img', {name: 'Example Co. share price'});
  const bodies = chart.querySelectorAll(
    'rect[fill="var(--color-success)"], rect[fill="var(--color-error)"]',
  );
  expect(bodies).toHaveLength(30);
  expect(
    chart.querySelectorAll(
      'line[stroke="var(--color-success)"], line[stroke="var(--color-error)"]',
    ),
  ).toHaveLength(30);
});

it('uses the built-in heatmap and labels weekdays and time windows', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const screenMatrix = Object.getOwnPropertyDescriptor(
    SVGElement.prototype,
    'getScreenCTM',
  );
  Object.defineProperty(SVGElement.prototype, 'getScreenCTM', {
    configurable: true,
    value: () => null,
  });
  try {
    const measure = measureChart(520);
    const {container} = render(
      <Theme theme={neutralTheme} mode="light">
        <ResponseTimeHeatmapPreview />
      </Theme>,
    );
    measure();
    const chart = screen.getByRole('img', {
      name: 'Median response time by day and time of day',
    });
    expect(chart).toHaveAccessibleDescription(
      'Darker blue means slower responses.',
    );
    expect(chart).toHaveTextContent('Mon');
    expect(chart).toHaveTextContent('Fri');
    expect(chart).toHaveTextContent('Morning');
    expect(chart).toHaveTextContent('Evening');
    expect(container.querySelector('canvas')).toBeInTheDocument();
    const scale = screen.getByRole('group', {name: 'Heatmap color scale'});
    for (const label of ['100 ms', '225 ms', '350 ms']) {
      expect(within(scale).getByText(label)).toBeInTheDocument();
    }
  } finally {
    if (screenMatrix) {
      Object.defineProperty(SVGElement.prototype, 'getScreenCTM', screenMatrix);
    } else {
      Reflect.deleteProperty(SVGElement.prototype, 'getScreenCTM');
    }
  }
});

it.each([
  [
    HeatmapPreview,
    'View exact order counts',
    'Sample online orders by day and time of day',
    'Evening 31 38 44 59 96',
  ],
  [
    ResponseTimeHeatmapPreview,
    'View exact response times',
    'Sample median response times in milliseconds by day and time of day',
    'Evening 126 155 169 207 131',
  ],
] as const)(
  'renders accessible heatmap values for %s',
  (Preview, label, tableLabel, eveningRow) => {
    measureChart(520);
    render(<Preview />);
    const trigger = screen.getByRole('button', {name: label});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const table = screen.getByRole('table', {
      name: tableLabel,
    });
    expect(within(table).getAllByRole('columnheader')).toHaveLength(6);
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map(cell => cell.textContent),
    ).toEqual(['Morning', 'Afternoon', 'Evening']);
    expect(
      within(table).getByRole('row', {name: eveningRow}),
    ).toBeInTheDocument();
  },
);

it.each([
  ['Daily share prices', 'foundations-examples/SharePriceCandlestick'],
  ['Multi-hue heatmap', 'foundations-examples/Heatmap'],
  ['Compare revenue and costs', 'FoundationsRevenueExample'],
  ['Single-hue heatmap', 'foundations-examples/ResponseTimeHeatmap'],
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
  expect(labels).not.toContain('Chart styling in practice');
});

it('keeps the sign guidance and candlestick description together above the example', () => {
  const blocks =
    guidance.sections.find(({title}) => title === 'Color sets')?.content ?? [];
  const chart = blocks.findIndex(
    block => block.type === 'heading' && block.text === 'Daily share prices',
  );
  expect(chart).toBeGreaterThan(0);
  expect(blocks[chart - 1]).toMatchObject({
    type: 'prose',
    text: expect.stringContaining('shows the sign without color'),
  });
  expect(blocks[chart - 1]).toMatchObject({
    text: expect.stringContaining('Each candle shows the opening'),
  });
  expect(
    diverging.sections.flatMap(section => section.content),
  ).not.toContainEqual(
    expect.objectContaining({
      text: expect.stringContaining('shows the sign without color'),
    }),
  );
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

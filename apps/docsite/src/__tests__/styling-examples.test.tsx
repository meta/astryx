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
import {act, cleanup, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, expect, it, vi} from 'vitest';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import SharePriceCandlestick from '../components/docs/foundations-examples/SharePriceCandlestick';
import StoreSalesMap from '../components/docs/foundations-examples/StoreSalesMap';
import ChartStyling from '../components/docs/foundations-examples/ChartStyling';
import DivergingTarget from '../components/docs/foundations-examples/DivergingTarget';
import DivergingBarChart from '../components/docs/chart-types-examples/DivergingBarChart';
import {getChartColors} from '@astryxdesign/charts';
import {Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {docs as guidance} from '../../../../packages/cli/assets/docs/tree/chart-color-guidance.doc.mjs';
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

it('renders 51 Recharts state shapes with the linked warm tokens and a gray no-data state', async () => {
  const geography = readFileSync(
    resolve(__dirname, '../../public/images/styling-us-states.json'),
    'utf8',
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(geography)),
  );
  const {container} = render(<StoreSalesMap />);
  const california = await screen.findByRole('button', {
    name: 'California: $28,400',
  });
  expect(california).toHaveAttribute('fill', dataVars['--color-data-red-5']);
  expect(screen.getByRole('button', {name: 'Idaho: $8,400'})).toHaveAttribute(
    'fill',
    dataVars['--color-data-yellow-1'],
  );
  expect(screen.getByRole('button', {name: 'Maine: No data'})).toHaveAttribute(
    'fill',
    dataVars['--color-data-neutral'],
  );
  const paths = [...container.querySelectorAll('.recharts-surface path[fill]')];
  expect(paths).toHaveLength(51);
  expect(new Set(paths.map(path => path.getAttribute('fill')))).toEqual(
    new Set([
      dataVars['--color-data-yellow-1'],
      dataVars['--color-data-yellow-2'],
      dataVars['--color-data-orange-2'],
      dataVars['--color-data-orange-3'],
      dataVars['--color-data-categorical-orange'],
      dataVars['--color-data-orange-4'],
      dataVars['--color-data-red-4'],
      dataVars['--color-data-red-5'],
      dataVars['--color-data-neutral'],
    ]),
  );
  await userEvent.click(california);
  expect(
    screen.getByText('California: $28,400', {selector: 'span, p'}),
  ).toBeVisible();
});

it('draws the four quarterly points and a distinct dashed 12% target', () => {
  const measure: Array<() => void> = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        measure.push(() =>
          this.callback(
            [
              {target, contentRect: DOMRect.fromRect({width: 480})},
            ] as ResizeObserverEntry[],
            this as unknown as ResizeObserver,
          ),
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );

  const {container} = render(<ChartStyling />);
  act(() => measure.splice(0).forEach(notify => notify()));
  const blue = dataVars['--color-data-categorical-blue'];
  const purple = dataVars['--color-data-purple-3'];
  const line = container.querySelector(`svg path[stroke="${blue}"]`);
  const points = container.querySelectorAll(`svg circle[fill="${blue}"]`);
  const target = container.querySelector(`svg line[stroke="${purple}"]`);
  expect(line).toHaveAttribute('d');
  expect(points).toHaveLength(4);
  expect(target).toHaveAttribute('stroke-dasharray', '6 3');
  expect(screen.getAllByText('Example target: 12%').length).toBeGreaterThan(0);
});

it.each([
  ['Daily share prices', 'SharePriceCandlestick'],
  ['Online orders by day and time of day', 'Heatmap'],
  ['Chart styling in practice', 'ChartStyling'],
] as const)('shows the live source in the Code tab for %s', (label, file) => {
  const code = guidance.sections
    .flatMap(section => section.content)
    .find(block => block.type === 'code' && block.label === label);
  const snippet = code && 'code' in code ? code.code : undefined;
  const source = readFileSync(
    resolve(__dirname, `../components/docs/foundations-examples/${file}.tsx`),
    'utf8',
  );
  expect(snippet).toBe(
    source
      .slice(source.indexOf("'use client';"))
      .replace(/\n\/\*\*[\s\S]*?\*\/\n/, '')
      .trim(),
  );
});

it.each([320, 480])(
  'keeps the budget target separate from the zero baseline at %ipx',
  width => {
    const measure = measureChart(width);
    render(
      <Theme theme={neutralTheme} mode="light">
        <DivergingTarget />
      </Theme>,
    );
    measure();
    const chart = screen.getByRole('img', {
      name: 'Monthly project spending',
    });
    const {
      positive: under,
      negative: over,
      neutral,
    } = getChartColors(neutralTheme).semantic;
    expect(chart.querySelectorAll(`path[fill="${under}"]`)).toHaveLength(2);
    expect(chart.querySelectorAll(`path[fill="${over}"]`)).toHaveLength(3);
    const budgetLine = chart.querySelector(
      `line[stroke="${neutral}"][stroke-dasharray]`,
    );
    expect(budgetLine).toBeInTheDocument();
    expect(
      chart.querySelector('[aria-label="bottom axis"] line'),
    ).toBeInTheDocument();
    const budgetLabel = screen.getByText('Budget: $40k');
    expect(budgetLabel.closest('[aria-label="left axis"]')).toBeInTheDocument();
    expect(Number(budgetLabel.getAttribute('x'))).toBeLessThan(0);
    expect(budgetLabel.parentElement?.style.transform).toBe(
      `translateY(${budgetLine?.getAttribute('y1')}px)`,
    );
    const zero = screen.getByText('$0');
    expect(zero.closest('[aria-label="left axis"]')).toBeInTheDocument();
    expect(zero.parentElement?.style.transform).not.toBe(
      budgetLabel.parentElement?.style.transform,
    );
    expect(screen.getByText('At or under budget')).toBeVisible();
    expect(screen.getByText('Over budget')).toBeVisible();
  },
);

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

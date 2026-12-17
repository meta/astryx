// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @input The live diverging heatmap table, its Chart types snippet, and the
 *   Cold / Warm token reference.
 * @output Coverage for Code tab parity, signed cell values, the No data cell,
 *   the stepped legend, and the order of the diverging stops.
 * @position Docsite Chart types regression tests.
 */

import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import '@testing-library/jest-dom/vitest';
import {cleanup, render, screen, within} from '@testing-library/react';
import {afterEach, expect, it, vi} from 'vitest';
import DivergingHeatmapTable from '../components/docs/chart-types-examples/DivergingHeatmapTable';
import {docs as chartTypes} from '../../../../packages/cli/assets/docs/tree/common-chart-types.doc.mjs';
import {docs as diverging} from '../../../../packages/cli/assets/docs/tree/chart-diverging-colors.doc.mjs';

// A test-only StyleX adapter: styles this example creates keep their plain
// values and reach the DOM as inline styles, so a test can read which color
// each cell and swatch gets. Compiled styles from packages render nothing.
vi.mock('@stylexjs/stylex', () => {
  const own = new WeakSet<object>();
  return {
    create: (styles: Record<string, object>) => {
      for (const style of Object.values(styles)) {
        own.add(style);
      }
      return styles;
    },
    props: (...styles: unknown[]) => {
      const mine = styles
        .flat(Infinity)
        .filter(
          (style): style is object =>
            typeof style === 'object' && style !== null && own.has(style),
        );
      return mine.length > 0 ? {style: Object.assign({}, ...mine)} : {};
    },
  };
});

afterEach(cleanup);

const source = readFileSync(
  resolve(
    __dirname,
    '../components/docs/chart-types-examples/DivergingHeatmapTable.tsx',
  ),
  'utf8',
);

function coldWarmStops() {
  const blocks = diverging.sections.flatMap(section => section.content);
  const index = blocks.findIndex(
    block =>
      block.type === 'heading' &&
      'text' in block &&
      block.text === 'Cold / Warm',
  );
  const table = blocks.slice(index).find(block => 'rows' in block);
  return (table && 'rows' in table ? table.rows : []).map(([cell]) =>
    String(cell).replaceAll('`', ''),
  );
}

it('shows the live source under the Diverging heatmap table heading', () => {
  const blocks = chartTypes.sections.flatMap(section => section.content);
  const heading = blocks.findIndex(
    block =>
      block.type === 'heading' &&
      'text' in block &&
      block.text === 'Diverging heatmap table',
  );
  expect(heading).toBeGreaterThanOrEqual(0);
  const code = blocks
    .slice(heading)
    .find(block => block.type === 'code' && 'code' in block);
  expect(code && 'label' in code ? code.label : undefined).toBe(
    'Headcount change by team',
  );
  expect(code && 'code' in code ? code.code : undefined).toBe(
    source.replace(/^\/\/[^\n]*\n\n/, '').trimEnd(),
  );
  // The caption follows the code as prose.
  const caption = blocks[blocks.indexOf(code!) + 1];
  expect(caption?.type).toBe('prose');
  expect('text' in caption ? caption.text : '').toContain('No data');
});

it('prints every change with its sign, and No data with no shade', () => {
  render(<DivergingHeatmapTable />);
  const table = screen.getByRole('table', {name: 'Headcount change by team'});
  expect(table).toHaveAccessibleDescription(
    'People who joined minus people who left, each quarter',
  );
  expect(
    within(table).getByRole('row', {name: 'Engineering +5 +3 −1 +6'}),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {name: 'Support −1 −4 0 +2'}),
  ).toBeInTheDocument();
  const research = within(table).getByRole('row', {
    name: 'Research No data +2 +4 +1',
  });
  const noData = within(research).getByText('No data');
  expect(noData.closest('td')?.textContent).toBe('No data');
  expect(within(table).getAllByRole('row')).toHaveLength(6);
  // The missing value has no shade.
  expect(noData.closest('td')?.style.backgroundColor ?? '').toBe('');
});

/** The legend's swatches, each with its visible range label, in order. */
function legendSteps() {
  const unit = screen.getByText('Change in people');
  const legend = unit.parentElement!;
  return [...legend.querySelectorAll<HTMLElement>('[aria-hidden="true"]')].map(
    swatch => ({
      color: swatch.style.backgroundColor,
      range: swatch.parentElement?.textContent ?? '',
    }),
  );
}

/** Reads a legend range such as "−3 to −1" or "+4 or more" as numbers. */
function parseRange(range: string): [number, number] {
  const number = (text: string) => Number(text.replace('−', '-'));
  const [first, , last] = range.split(' ');
  if (range.endsWith('or less')) {
    return [-Infinity, number(first)];
  }
  if (range.endsWith('or more')) {
    return [number(first), Infinity];
  }
  return range.includes(' to ')
    ? [number(first), number(last)]
    : [number(range), number(range)];
}

it('labels the legend with its unit, both ends, and each step’s range, in order', () => {
  render(<DivergingHeatmapTable />);
  const unit = screen.getByText('Change in people');
  const legend = unit.parentElement;
  expect(legend?.closest('table')).toBeNull();
  expect(legend?.textContent).toBe(
    [
      'Change in people',
      'Large drop',
      'Large gain',
      '−4 or less',
      '−3 to −1',
      '0',
      '+1 to +3',
      '+4 or more',
    ].join(''),
  );
  expect(legendSteps()).toHaveLength(5);
});

it('shades each value with the legend step whose range holds it', () => {
  render(<DivergingHeatmapTable />);
  const steps = legendSteps().map(({color, range}) => ({
    color,
    range: parseRange(range),
  }));
  const table = screen.getByRole('table', {name: 'Headcount change by team'});
  const cells = within(table)
    .getAllByRole('cell')
    .filter(cell => cell.textContent !== 'No data');
  expect(cells).toHaveLength(19);
  const seen = new Set<number>();
  for (const cell of cells) {
    const value = Number(cell.textContent?.replace('−', '-'));
    seen.add(value);
    const step = steps.find(
      ({range: [low, high]}) => value >= low && value <= high,
    );
    expect(cell.style.backgroundColor, cell.textContent ?? '').toBe(
      step?.color,
    );
  }
  // The data reaches both edges of every step.
  for (const edge of [-4, -3, -1, 0, 1, 3, 4]) {
    expect(seen.has(edge), String(edge)).toBe(true);
  }
});

it('shades the steps with Cold / Warm stops, symmetric around the neutral midpoint', () => {
  const stops = coldWarmStops();
  expect(stops).toHaveLength(11);
  expect(stops[5]).toBe('--color-data-gray-1');
  render(<DivergingHeatmapTable />);
  const positions = legendSteps().map(({color}) =>
    stops.findIndex(stop => color === `var(${stop})`),
  );
  expect(positions.every(position => position >= 0)).toBe(true);
  for (let step = 1; step < positions.length; step++) {
    expect(positions[step]).toBeGreaterThan(positions[step - 1]);
  }
  expect(positions[2]).toBe(5);
  for (let step = 0; step < positions.length; step++) {
    expect(positions[step] + positions[positions.length - 1 - step]).toBe(10);
  }
});

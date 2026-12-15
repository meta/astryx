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
import userEvent from '@testing-library/user-event';
import {afterEach, expect, it, vi} from 'vitest';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import BudgetCandlestick from '../components/docs/foundations-examples/BudgetCandlestick';
import ChartStyling from '../components/docs/foundations-examples/ChartStyling';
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

it('renders Recharts candles and puts the exact-values disclosure in the tab order', async () => {
  // JSDOM does not perform layout. Give Recharts a compact measured width.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({width: 288, height: 220}),
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );

  const user = userEvent.setup();
  render(<BudgetCandlestick />);
  const chart = screen.getByRole('img', {name: /Q3 budget variance/});
  const bodies = chart.querySelectorAll('.recharts-bar-rectangle rect');
  expect(bodies).toHaveLength(5);
  expect(chart.querySelectorAll('.recharts-bar-rectangle line')).toHaveLength(
    10,
  );
  expect(bodies[0]).toHaveAttribute('fill', 'none');
  expect(bodies[1].getAttribute('fill')).toBeTruthy();
  expect(bodies[1]).not.toHaveAttribute('fill', 'none');
  expect(Number(bodies[0].getAttribute('height'))).toBeGreaterThan(0);
  const salesWicks = bodies[0].parentElement!.querySelectorAll('line');
  const bodyTop = Number(bodies[0].getAttribute('y'));
  const bodyBottom = bodyTop + Number(bodies[0].getAttribute('height'));
  expect(Number(salesWicks[0].getAttribute('y1'))).toBeLessThan(bodyTop);
  expect(Number(salesWicks[1].getAttribute('y2'))).toBeGreaterThan(bodyBottom);

  await user.tab();
  const summary = screen.getByText('View exact budget variances');
  expect(summary).toHaveFocus();
  await user.click(summary);
  expect(summary.closest('details')).toHaveAttribute('open');
  const table = screen.getByRole('table', {
    name: 'Illustrative Q3 budget variances in dollars',
  });
  const rows = within(table).getAllByRole('row').slice(1);
  expect(
    rows.map(row =>
      within(row)
        .getAllByRole('cell')
        .map(cell => cell.textContent),
    ),
  ).toEqual([
    ['−$4,000', '+$3,000', '−$19,000', '−$15,000'],
    ['−$3,000', '+$15,000', '−$6,000', '+$12,000'],
    ['+$2,000', '+$5,000', '−$12,000', '−$8,000'],
    ['+$7,000', '+$28,000', '+$4,000', '+$25,000'],
    ['−$2,000', '+$8,000', '−$4,000', '+$5,000'],
  ]);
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
  ['Compare spending with budget', 'BudgetCandlestick'],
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

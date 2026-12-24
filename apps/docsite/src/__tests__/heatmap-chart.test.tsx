// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

/**
 * @input The live Chart types heatmap and the Cold / Warm Token reference table.
 * @output Coverage for its scale labels, missing cell, exact values, color stops, and domain.
 * @position Docsite Chart types regression tests.
 */

import '@testing-library/jest-dom/vitest';
import {act, cleanup, render, screen, within} from '@testing-library/react';
import type {ComponentProps} from 'react';
import type * as Charts from '@astryxdesign/charts';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {resolveThemeTokens, Theme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import HeatmapChart from '../components/docs/chart-types-examples/HeatmapChart';
import {docs as chartTypes} from '../../../../packages/cli/assets/docs/tree/common-chart-types.doc.mjs';
import {docs as diverging} from '../../../../packages/cli/assets/docs/tree/chart-diverging-colors.doc.mjs';

const chartProps = vi.hoisted(
  () => [] as Array<{data: Array<Record<string, unknown>>}>,
);
const heatmapOptions = vi.hoisted(
  () => [] as Array<{colorRange: string[]; domain?: [number, number]}>,
);

vi.mock('@stylexjs/stylex', () => ({
  create: <T,>(styles: T) => styles,
  props: () => ({}),
}));

// Records what the example hands the chart and the heatmap mark.
vi.mock('@astryxdesign/charts', async importOriginal => {
  const charts = await importOriginal<typeof Charts>();
  function Chart(props: ComponentProps<typeof charts.Chart>) {
    chartProps.push(props as unknown as (typeof chartProps)[number]);
    return <charts.Chart {...props} />;
  }
  const heatmapGL: typeof charts.heatmapGL = options => {
    heatmapOptions.push(options);
    return charts.heatmapGL(options);
  };
  return {...charts, Chart, heatmapGL};
});

beforeEach(() => {
  // jsdom has no SVG geometry. The heatmap reads its plot's screen matrix,
  // and Astryx Charts falls back to the plot origin when it is null.
  const svgProto = SVGElement.prototype as unknown as {
    getScreenCTM?: () => null;
  };
  if (!('getScreenCTM' in svgProto)) {
    svgProto.getScreenCTM = () => null;
    return () => {
      delete svgProto.getScreenCTM;
    };
  }
});

afterEach(() => {
  cleanup();
  chartProps.length = 0;
  heatmapOptions.length = 0;
  vi.unstubAllGlobals();
});

function renderHeatmap(width = 520) {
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
  render(
    <Theme theme={neutralTheme} mode="light">
      <HeatmapChart />
    </Theme>,
  );
  act(() => measure.splice(0).forEach(notify => notify()));
  return screen.getByRole('img', {name: 'Headcount change by team'});
}

const outsideTable = (label: string) =>
  screen
    .getAllByText(label, {exact: true})
    .filter(element => !element.closest('table'));

it('names the scale unit and labels both ends and the midpoint of the scale', () => {
  renderHeatmap();
  expect(outsideTable('Change in people')).toHaveLength(1);
  // The table also holds 0 and +6, so look for the labels outside it.
  for (const label of ['−6', '0', '+6']) {
    expect(outsideTable(label), label).toHaveLength(1);
  }
  // The scale keeps the plot's left-to-right order in every reading direction.
  const [low] = outsideTable('−6');
  const [high] = outsideTable('+6');
  expect(low.closest('[dir="ltr"]')).not.toBeNull();
  expect(low.closest('[dir="ltr"]')).toBe(high.closest('[dir="ltr"]'));
  expect(
    low.compareDocumentPosition(high) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it('draws no cell for the missing value, and marks it No data in the plot and the table', () => {
  const chart = renderHeatmap();
  const [{data}] = chartProps;
  // 5 teams × 4 quarters, less the one missing value.
  expect(data).toHaveLength(19);
  expect(
    data.find(row => row.team === 'Research' && row.quarter === 'Q1'),
  ).toBeUndefined();
  for (const row of data) {
    expect(Number.isFinite(row.people), JSON.stringify(row)).toBe(true);
  }
  const label = within(chart as unknown as HTMLElement).getByText('No data');
  const outline = label.closest('g')?.querySelector('rect');
  expect(outline).toHaveAttribute('stroke-dasharray');
  expect(outline).toHaveAttribute('fill', 'none');

  const table = screen.getByRole('table', {
    name: 'Headcount change by team, in people',
    hidden: true,
  });
  expect(
    within(table).getByRole('row', {
      name: 'Research No data +2 +4 +1',
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('row', {
      name: 'Sales −3 −6 −2 +1',
      hidden: true,
    }),
  ).toBeInTheDocument();
  expect(within(table).getAllByRole('row', {hidden: true})).toHaveLength(6);
});

it('places the No data outline on the Research row and the Q1 column', () => {
  const chart = renderHeatmap();
  const outline = within(chart as unknown as HTMLElement)
    .getByText('No data')
    .closest('g')
    ?.querySelector('rect');
  // Each axis tick is a group moved along its axis to the tick's offset.
  const tick = (text: string, axis: 'X' | 'Y') => {
    const label = within(chart as unknown as HTMLElement).getByText(text, {
      exact: true,
    });
    const transform = (label.parentElement as HTMLElement | null)?.style
      .transform;
    const offset = transform?.match(
      new RegExp(`translate${axis}\\(([-\\d.]+)px\\)`),
    )?.[1];
    expect(offset, `${text} tick offset`).toBeDefined();
    return Number(offset);
  };
  const x = Number(outline?.getAttribute('x'));
  const y = Number(outline?.getAttribute('y'));
  const width = Number(outline?.getAttribute('width'));
  const height = Number(outline?.getAttribute('height'));
  expect(width).toBeGreaterThan(0);
  expect(height).toBeGreaterThan(0);
  expect(x + width / 2).toBeCloseTo(tick('Q1', 'X'), 0);
  expect(y + height / 2).toBeCloseTo(tick('Research', 'Y'), 0);
});

it('hands the heatmap the Cold / Warm stops in Token reference order, around a symmetric domain', () => {
  renderHeatmap();
  const blocks = diverging.sections.flatMap(section => section.content);
  const index = blocks.findIndex(
    block =>
      block.type === 'heading' &&
      'text' in block &&
      block.text === 'Cold / Warm',
  );
  const table = blocks.slice(index).find(block => 'rows' in block);
  const documented = (table && 'rows' in table ? table.rows : []).map(
    ([cell]) => String(cell).replaceAll('`', ''),
  );
  expect(documented[(documented.length - 1) / 2]).toBe('--color-data-gray-1');
  const tokens = resolveThemeTokens(neutralTheme, {mode: 'light'});
  const documentedColors = documented.map(token => tokens[token]);
  const {colorRange, domain} = heatmapOptions.at(-1) ?? {colorRange: []};
  // A subset of the stops is fine: in table order, from both sides, with the
  // neutral stop in the middle.
  const positions = colorRange.map(color => documentedColors.indexOf(color));
  expect(positions).not.toContain(-1);
  expect(positions.length).toBeGreaterThanOrEqual(3);
  for (let stop = 1; stop < positions.length; stop++) {
    expect(positions[stop], colorRange[stop]).toBeGreaterThan(
      positions[stop - 1],
    );
  }
  expect(positions.length % 2).toBe(1);
  expect(documented[positions[(positions.length - 1) / 2]]).toBe(
    '--color-data-gray-1',
  );
  expect(domain).toBeDefined();
  expect(domain?.[0]).toBe(-(domain?.[1] ?? 0));
  // The scale's end labels name the ends of the domain the heatmap colors by.
  expect(outsideTable(`−${domain?.[1]}`)).toHaveLength(1);
  expect(outsideTable(`+${domain?.[1]}`)).toHaveLength(1);
});

it('names the unit in each quarter header of the exact-value table', () => {
  renderHeatmap();
  const table = screen.getByRole('table', {
    name: 'Headcount change by team, in people',
    hidden: true,
  });
  expect(
    within(table)
      .getAllByRole('columnheader', {hidden: true})
      .map(header => header.textContent),
  ).toEqual([
    'Team',
    ...['Q1', 'Q2', 'Q3', 'Q4'].map(quarter => `${quarter}, change in people`),
  ]);
});

it('splits the No data label over two lines when the cells are narrow', () => {
  const wide = renderHeatmap(520);
  expect(
    Array.from(wide.querySelectorAll('tspan'), tspan => tspan.textContent),
  ).toEqual(['No data']);
  cleanup();
  // A 320px phone gives the chart about 232px.
  const narrow = renderHeatmap(232);
  expect(
    Array.from(narrow.querySelectorAll('tspan'), tspan => tspan.textContent),
  ).toEqual(['No', 'data']);
});

it('shows the heatmap under Heatmaps, after Scatter charts, with its caption after the code', () => {
  const titles = chartTypes.sections.map(section => section.title);
  const heatmaps = titles.indexOf('Heatmaps');
  expect(titles[heatmaps - 1]).toBe('Scatter charts');
  const content =
    chartTypes.sections.find(section => section.title === 'Heatmaps')
      ?.content ?? [];
  const code = content.findIndex(
    block =>
      block.type === 'code' && block.label === 'Headcount change by team',
  );
  expect(code).toBeGreaterThan(0);
  const caption = content[code + 1];
  expect(caption?.type).toBe('prose');
  expect(caption && 'text' in caption ? caption.text : '').toMatch(/No data/);
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {expect, waitFor, within} from 'storybook/test';
import {Chart, ChartLegend, bar, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const sampleItems = [
  {
    label: 'Revenue',
    color: dataVars['--color-data-categorical-blue'],
    type: 'bar',
  },
  {
    label: 'Costs',
    color: dataVars['--color-data-categorical-red'],
    type: 'bar',
  },
  {
    label: 'Trend',
    color: dataVars['--color-data-categorical-orange'],
    type: 'line',
  },
];

/**
 * `ChartLegend` pairs each series label with a color swatch. This page shows a
 * standalone legend with controls for its position and alignment. By default
 * the `legend` prop of `Chart` derives the items from the series, and
 * `legend.items` replaces them. Render `ChartLegend` yourself to use a legend
 * outside a chart.
 */
const meta: Meta<typeof ChartLegend> = {
  title: 'Charts/Chrome/Legend',
  component: ChartLegend,
  tags: ['autodocs'],
  argTypes: {
    position: {
      control: {
        type: 'inline-radio',
        labels: {bottom: 'bottom (row)', start: 'start (column)'},
      },
      options: ['bottom', 'start'],
    },
    alignment: {control: 'inline-radio', options: ['start', 'center', 'end']},
    items: {table: {disable: true}},
  },
  args: {items: sampleItems, position: 'bottom', alignment: 'start'},
  render: args => <ChartLegend {...args} />,
};
export default meta;

/**
 * Standalone legend. Swatch shape follows the mark type (square for bar). On
 * its own, `position` only sets the direction: `top` and `bottom` lay the items
 * out in a row, and `start` and `end` in a column, so the control offers
 * `bottom` and `start`. Inside a chart, the `legend` prop of `Chart` also
 * places the legend on that side.
 */
export const Default: StoryObj = {};

const positions = ['top', 'bottom', 'start', 'end'] as const;
const description = 'Actual and forecast sales';
const chartData = [
  {month: 'Jan', revenue: 6, costs: 4, trend: 5},
  {month: 'Feb', revenue: 9, costs: 5, trend: 7},
];

/** Legend spacing at the base token values, including a wrapped row. */
export const Spacing: StoryObj = {
  globals: {astryxTheme: 'none', direction: 'ltr'},
  parameters: {controls: {disable: true}},
  render: () => (
    <VStack gap={8}>
      {positions.map(position => (
        <VStack key={position} width={position === 'bottom' ? '8rem' : '20rem'}>
          <Chart
            data-testid={`legend-${position}`}
            data={chartData}
            xKey="month"
            title={`Legend at ${position}`}
            subtitle={position === 'top' ? description : undefined}
            series={[
              bar('revenue', {label: 'Revenue', group: 'sales'}),
              bar('costs', {label: 'Costs', group: 'sales'}),
              line('trend', {label: 'Trend'}),
            ]}
            legend={{position}}
            height={96}
            margin={{top: 0, right: 0, bottom: 0, left: 0}}
          />
        </VStack>
      ))}
    </VStack>
  ),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);
    await document.fonts.ready;
    const rem = Number.parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    await waitFor(() => {
      for (const position of positions) {
        const chart = within(canvas.getByTestId(`legend-${position}`));
        const frame = chart.getByRole('img').getBoundingClientRect();
        const list = chart.getByRole('list', {name: 'Chart legend'});
        const legend = list.getBoundingClientRect();
        const frameGap = {
          top: frame.top - legend.bottom,
          bottom: legend.top - frame.bottom,
          start: frame.left - legend.right,
          end: legend.left - frame.right,
        }[position];
        expect(frameGap, `${position}: chart frame to legend`).toBeCloseTo(
          rem * 2,
          1,
        );
        if (position === 'top') {
          const subtitle = chart.getByText(description, {selector: 'span'});
          const descriptionBlock = subtitle.parentElement!;
          expect(
            legend.top - descriptionBlock.getBoundingClientRect().bottom,
          ).toBeCloseTo(rem / 2, 1);
        }

        const items = within(list).getAllByRole('listitem');
        let previous: DOMRect | undefined;
        let wrapped = false;
        for (const item of items) {
          const swatch = item.querySelector('[aria-hidden="true"]');
          const label = item.lastElementChild;
          if (!swatch || !label) {
            throw new Error('Expected a painted swatch and a visible label');
          }
          expect(
            label.getBoundingClientRect().left -
              swatch.getBoundingClientRect().right,
          ).toBeCloseTo(rem / 2, 1);
          const box = item.getBoundingClientRect();
          if (previous) {
            const newRow = box.top > previous.top;
            wrapped ||= newRow;
            expect(
              newRow ? box.top - previous.bottom : box.left - previous.right,
              `${position}: legend item gap`,
            ).toBeCloseTo(rem, 1);
          }
          previous = box;
        }
        if (position === 'bottom') {
          expect(wrapped, 'the narrow legend wraps').toBe(true);
        }
      }
    });
  },
};

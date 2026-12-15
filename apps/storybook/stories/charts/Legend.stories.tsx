// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {ChartLegend} from '@astryxdesign/charts';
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

// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Chart, ChartAxis, bar} from '@astryxdesign/charts';

const DATA = [
  {month: 'January', value: 18},
  {month: 'February', value: 31},
  {month: 'March', value: 24},
  {month: 'April', value: 42},
];

const PRODUCT_DATA = [
  {product: 'Enterprise Analytics Suite', revenue: 42},
  {product: 'Cloud Storage Plus', revenue: 31},
  {product: 'Mobile Device Management', revenue: 27},
  {product: 'Customer Support Portal', revenue: 24},
  {product: 'Data Warehouse Pro', revenue: 19},
  {product: 'Security Operations Center', revenue: 16},
  {product: 'Marketing Automation', revenue: 12},
  {product: 'Developer Tools Bundle', revenue: 9},
];

const DAILY_DATA = Array.from({length: 60}, (_, index) => ({
  day: `Day ${index + 1}`,
  visits: 20 + ((index * 37) % 23),
}));

const GRAPHEME_DATA = [
  {month: '👨‍👩‍👧‍👦 Family', value: 18},
  {month: '👩🏽‍🚀 Space', value: 31},
  {month: '🇯🇵 Japan', value: 24},
  {month: 'éclair', value: 42},
];

/**
 * `ChartAxis` draws tick labels on one edge of the plot, with an optional edge
 * line and tick marks. This page has a Playground for its props, all four
 * positions, category label fit, and label truncation. Put it in the `axes` slot of `Chart`, and
 * pair it with `ChartGrid` for guide lines.
 */
const meta = {
  title: 'Charts/Chrome/ChartAxis',
  component: ChartAxis,
  tags: ['autodocs'],
  args: {
    position: 'bottom',
  },
  argTypes: {
    formatTick: {control: false},
  },
  render: args => (
    <Chart
      data={DATA}
      xKey="month"
      series={[bar('value')]}
      axes={<ChartAxis {...args} />}
      height={300}
    />
  ),
} satisfies Meta<typeof ChartAxis>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Drive the ChartAxis props against one stable categorical/linear chart.
 * `tickCount` applies to a numeric axis, so set `position` to `left` to see
 * it. `formatTick` takes a function and is listed for reference only.
 */
export const Playground: Story = {};

/** Compare all four physical plot-edge placements in one chart. */
export const AllPositions: Story = {
  parameters: {controls: {disable: true}},
  render: () => (
    <Chart
      data={DATA}
      xKey="month"
      series={[bar('value')]}
      axes={
        <>
          <ChartAxis position="top" showAxisLine showTicks />
          <ChartAxis position="right" showAxisLine showTicks />
          <ChartAxis position="bottom" showAxisLine showTicks />
          <ChartAxis position="left" showAxisLine showTicks />
        </>
      }
      height={300}
    />
  ),
};

/** Truncation keeps each user-perceived character intact before the ellipsis. */
export const GraphemeTruncation: Story = {
  parameters: {controls: {disable: true}},
  args: {
    position: 'bottom',
    truncate: 1,
    animated: false,
  },
  render: args => (
    <Chart
      data={GRAPHEME_DATA}
      xKey="month"
      series={[bar('value')]}
      axes={<ChartAxis {...args} />}
      height={300}
    />
  ),
};

/**
 * Long category names fit without overlapping: each label wraps at its
 * spaces up to `maxLabelLines`, then ends in an ellipsis. When a shortened
 * label would keep too few characters, the labels turn 45° and steepen as
 * needed. Narrow the window to see each step. Hover or tap a shortened label
 * to read it in full.
 */
export const CategoryLabelFit: Story = {
  args: {
    position: 'bottom',
    maxLabelLines: 2,
    animated: false,
  },
  argTypes: {
    position: {control: 'inline-radio', options: ['bottom', 'top']},
  },
  render: args => (
    <Chart
      data={PRODUCT_DATA}
      xKey="product"
      series={[bar('revenue')]}
      axes={
        <>
          <ChartAxis {...args} />
          <ChartAxis position="left" />
        </>
      }
      height={300}
    />
  ),
};

/**
 * Sixty daily categories: labels turn toward vertical before any drops out,
 * and they thin only when even vertical labels have no room. The last day
 * keeps its label.
 */
export const ManyCategories: Story = {
  parameters: {controls: {disable: true}},
  render: () => (
    <Chart
      data={DAILY_DATA}
      xKey="day"
      series={[bar('visits')]}
      axes={
        <>
          <ChartAxis position="bottom" animated={false} />
          <ChartAxis position="left" />
        </>
      }
      height={300}
    />
  ),
};

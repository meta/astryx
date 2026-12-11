// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Chart, ChartAxis, bar} from '@astryxdesign/charts';

const DATA = [
  {month: 'January', value: 18},
  {month: 'February', value: 31},
  {month: 'March', value: 24},
  {month: 'April', value: 42},
];

const GRAPHEME_DATA = [
  {month: '👨‍👩‍👧‍👦 Family', value: 18},
  {month: '👩🏽‍🚀 Space', value: 31},
  {month: '🇯🇵 Japan', value: 24},
  {month: 'éclair', value: 42},
];

/**
 * `ChartAxis` draws tick labels on one edge of the plot, with an optional edge
 * line and tick marks. This page has a Playground for its props, all four
 * positions, and label truncation. Put it in the `axes` slot of `Chart`, and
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

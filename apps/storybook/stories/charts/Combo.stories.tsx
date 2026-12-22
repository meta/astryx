// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Chart, bar, line, ChartGrid, ChartAxis} from '@astryxdesign/charts';
import {monthlyData} from './_data';

/**
 * A combo chart draws bars and a line on the same scales. This page shows
 * monthly revenue as bars with a trend line over them. Use it when a line
 * summarizes or follows the values that the bars show.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Marks/Combo',
  component: Chart,
  tags: ['autodocs'],
};
export default meta;

const axes = (
  <>
    <ChartAxis position="bottom" />
    <ChartAxis position="left" />
  </>
);

/** Bars + a trendline overlay sharing one scale. */
export const BarsAndLine: StoryObj = {
  name: 'Bars + line',
  parameters: {controls: {disable: true}},
  render: () => (
    <Chart
      data={monthlyData}
      xKey="month"
      title="Revenue vs trend"
      subtitle="Bars with a trendline overlay"
      series={[
        bar('revenue', {label: 'Revenue'}),
        line('trend', {label: 'Trend'}),
      ]}
      tooltip
      legend
      grid={<ChartGrid />}
      axes={axes}
      height={320}
    />
  ),
};

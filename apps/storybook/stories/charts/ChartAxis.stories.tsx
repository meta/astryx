// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';
import './chart-chrome-preview.css';

const DATA = [
  {month: 'January', value: 18},
  {month: 'February', value: 31},
  {month: 'March', value: 24},
  {month: 'April', value: 42},
];

const MONTHLY_PROFIT = [
  {month: 'January', profit: -12},
  {month: 'February', profit: 8},
  {month: 'March', profit: -5},
  {month: 'April', profit: 16},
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
  id: 'charts-chrome-chartaxis',
  title: 'Charts/Axes/Visibility and baseline',
  component: ChartAxis,
  tags: ['autodocs'],
  args: {
    position: 'bottom',
  },
  argTypes: {
    formatTick: {control: false},
    axisLineWidth: {control: {type: 'range', min: 1, max: 4, step: 0.5}},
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

const AXIS_VISIBILITY_OPTIONS = [
  'Labels and line',
  'Labels only',
  'Hidden',
] as const;
type AxisVisibility = (typeof AXIS_VISIBILITY_OPTIONS)[number];

/** Control labels and the line separately for each axis, without changing the grid. */
export const AxisHidden: StoryObj<{
  xAxis: AxisVisibility;
  yAxis: AxisVisibility;
}> = {
  name: 'Axis Visibility',
  args: {xAxis: 'Labels and line', yAxis: 'Labels only'},
  argTypes: {
    xAxis: {
      name: 'X-axis',
      control: 'select',
      options: AXIS_VISIBILITY_OPTIONS,
    },
    yAxis: {
      name: 'Y-axis',
      control: 'select',
      options: AXIS_VISIBILITY_OPTIONS,
    },
  },
  parameters: {controls: {include: ['xAxis', 'yAxis']}},
  render: ({xAxis, yAxis}) => (
    <Chart
      data={DATA}
      xKey="month"
      series={[bar('value')]}
      title="Monthly value"
      grid={<ChartGrid />}
      axes={
        <>
          {xAxis !== 'Hidden' && (
            <ChartAxis
              position="bottom"
              showAxisLine={xAxis === 'Labels and line'}
            />
          )}
          {yAxis !== 'Hidden' && (
            <ChartAxis
              position="left"
              showAxisLine={yAxis === 'Labels and line'}
            />
          )}
        </>
      }
      height={300}
    />
  ),
};

/** Keep the month labels and hide the X-axis line. */
export const XAxisLabelsOnly: typeof AxisHidden = {
  ...AxisHidden,
  name: 'X-axis labels only',
  args: {xAxis: 'Labels only', yAxis: 'Labels only'},
  parameters: {controls: {disable: true}},
};

type BaselineComparison = {
  label: string;
  width: number;
  emphasizeZeroBaseline?: boolean;
};

function CompareBaselines({variants}: {variants: BaselineComparison[]}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
        gap: 24,
      }}>
      {variants.map(({label, width, emphasizeZeroBaseline}) => (
        <Chart
          key={label}
          className={
            emphasizeZeroBaseline
              ? 'chart-grid-proposal chart-grid-proposal-emphasized'
              : 'chart-grid-proposal'
          }
          data={MONTHLY_PROFIT}
          xKey="month"
          yDomain={[-20, 20]}
          title={`Monthly profit: ${label}`}
          height={260}
          grid={<ChartGrid />}
          axes={
            <>
              <ChartAxis
                position="bottom"
                axisLineWidth={width}
                emphasizeZeroBaseline={emphasizeZeroBaseline}
              />
              <ChartAxis position="left" formatTick={value => `$${value}K`} />
            </>
          }
          series={[bar('profit', {label: 'Profit ($ thousands)'})]}
        />
      ))}
    </div>
  );
}

/**
 * Neutral proposal: compare a 1 px zero line that matches the guides with a
 * stronger 2 px line for charts where zero marks an important split. The
 * branch default uses the theme's regular grid color, not these proposed values.
 */
export const ZeroBaseline: Story = {
  globals: {astryxTheme: 'neutral'},
  parameters: {controls: {disable: true}},
  render: () => (
    <CompareBaselines
      variants={[
        {label: 'Proposed grid-color zero line · 1 px', width: 1},
        {
          label: 'Proposed emphasized zero line · 2 px',
          width: 2,
          emphasizeZeroBaseline: true,
        },
      ]}
    />
  ),
};

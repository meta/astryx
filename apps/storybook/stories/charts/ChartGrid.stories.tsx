// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';

const CATEGORICAL_DATA = [
  {month: 'January', value: 18},
  {month: 'February', value: 31},
  {month: 'March', value: 24},
  {month: 'April', value: 42},
];

const REQUESTS_BY_HOUR = [
  {label: '0 h', hour: 0, requests: 120},
  {label: '4 h', hour: 4, requests: 80},
  {label: '8 h', hour: 8, requests: 260},
  {label: '12 h', hour: 12, requests: 410},
  {label: '16 h', hour: 16, requests: 380},
  {label: '20 h', hour: 20, requests: 300},
  {label: '24 h', hour: 24, requests: 150},
];

/**
 * `ChartGrid` draws horizontal and vertical guide lines behind the marks. Use
 * the Playground to try the controls, or compare preset directions and
 * densities. The last stories show how density works on different x scales.
 * Put `ChartGrid` in the `grid` slot of `Chart`, with `ChartAxis` beside it.
 */
const meta = {
  title: 'Charts/Chrome/ChartGrid',
  component: ChartGrid,
  tags: ['autodocs'],
  args: {
    horizontal: true,
    vertical: false,
    tickCount: 5,
  },
  argTypes: {
    tickCount: {control: {type: 'range', min: 0, max: 10, step: 1}},
  },
  render: args => (
    <Chart
      data={CATEGORICAL_DATA}
      xKey="month"
      series={[bar('value')]}
      title="Monthly value"
      grid={<ChartGrid {...args} />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      }
      height={300}
    />
  ),
} satisfies Meta<typeof ChartGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Change either direction and try any density from zero to ten. */
export const Playground: Story = {};

/** Horizontal guides are on by default when ChartGrid is present. */
export const HorizontalOnly: Story = {
  args: {horizontal: true, vertical: false},
};

/** With a categorical x-axis, each vertical guide runs through a bar center. */
export const VerticalOnly: Story = {
  args: {horizontal: false, vertical: true},
};

/** Show both sets of guides on the same plot. */
export const BothDirections: Story = {
  args: {horizontal: true, vertical: true},
};

/** Turn off both directions. The bars and axes still render. */
export const NoGrid: Story = {
  args: {horizontal: false, vertical: false},
};

/** A lower tick count requests fewer horizontal guides. It is not an exact count. */
export const SparseGrid: Story = {
  args: {horizontal: true, vertical: false, tickCount: 2},
};

/** A higher tick count requests more guides without changing the scale or bars. */
export const DenseGrid: Story = {
  args: {horizontal: true, vertical: false, tickCount: 10},
};

/** Zero removes guides on the continuous y-scale. Categorical x guides remain. */
export const ZeroContinuousTicks: Story = {
  args: {horizontal: true, vertical: true, tickCount: 0},
};

/**
 * Requests per minute in the 24 hours after a launch, one bar every 4 hours.
 * Category labels on x put one vertical grid line on each band center, so
 * each bar has a grid line. Continuous X uses the same rows.
 */
export const CategoricalX: Story = {
  args: {
    horizontal: false,
    vertical: true,
    tickCount: 5,
  },
  render: args => (
    <Chart
      data={REQUESTS_BY_HOUR}
      xKey="label"
      series={[bar('requests', {label: 'Requests per minute'})]}
      title="Categorical x: grid on band centers"
      grid={<ChartGrid {...args} />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      }
      height={300}
    />
  ),
};

/**
 * Requests per minute in the 24 hours after a launch, with the hours since
 * the launch on x. Numbers on x put vertical grid lines on d3 ticks, which
 * need not match the data points. Categorical X uses the same rows.
 */
export const ContinuousX: Story = {
  args: {
    horizontal: false,
    vertical: true,
    tickCount: 5,
  },
  render: args => (
    <Chart
      data={REQUESTS_BY_HOUR}
      xKey="hour"
      series={[line('requests', {dots: true, label: 'Requests per minute'})]}
      title="Continuous x: grid on d3 ticks"
      grid={<ChartGrid {...args} />}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      }
      height={300}
    />
  ),
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';

/**
 * `xScaleType="time"` places each row at its instant, so gaps between rows
 * read in proportion and the bottom axis ticks fall on calendar steps. These
 * stories use `xTimezoneID="UTC"`, so every viewer sees the same ticks.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Time axis',
  component: Chart,
  tags: ['autodocs'],
  parameters: {controls: {disable: true}},
};
export default meta;

const DAY = 86_400_000;
const START = Date.UTC(2024, 0, 1);

// Weekdays of four weeks, with the weekends missing.
const weekdayVisits = Array.from({length: 28}, (_, i) => i)
  .filter(i => i % 7 < 5)
  .map(i => ({
    day: new Date(START + i * DAY),
    visits: 120 + ((i * 37) % 53),
    trend: 130 + i,
  }));

const monthlyRevenue = Array.from({length: 24}, (_, i) => ({
  month: new Date(Date.UTC(2023, i, 1)),
  revenue: 80 + ((i * 29) % 41) + i * 2,
}));

const groupedSignups = [0, 1, 2, 3, 5, 6].map(i => ({
  day: new Date(START + i * DAY),
  web: 30 + ((i * 11) % 17),
  mobile: 20 + ((i * 7) % 13),
}));

// The tooltip heading and the hidden table read the date in UTC too.
const utcDay = (value: unknown) =>
  value instanceof Date ? value.toISOString().slice(0, 10) : null;

function Axes() {
  return (
    <>
      <ChartAxis position="bottom" />
      <ChartAxis position="left" />
    </>
  );
}

/**
 * Bars at their days, with the weekends left empty, and a line through the
 * group centers. Check: each weekend is a gap two bars wide, the ticks read
 * days with "Jan 1, 2024" first, and every label is horizontal on one line.
 */
export const WeekdayBars: StoryObj = {
  render: () => (
    <Chart
      data={weekdayVisits}
      xKey="day"
      xScaleType="time"
      xTimezoneID="UTC"
      formatXValue={utcDay}
      series={[
        bar('visits', {label: 'Visits'}),
        line('trend', {label: 'Trend'}),
      ]}
      grid={<ChartGrid vertical />}
      axes={<Axes />}
      title="Weekday visits"
      legend
      tooltip
    />
  ),
};

/**
 * The same rows on a category axis, without `xScaleType`: every row takes
 * one band, so the weekends disappear. Compare with Weekday bars.
 */
export const WeekdayBarsOnACategoryAxis: StoryObj = {
  render: () => (
    <Chart
      data={weekdayVisits}
      xKey="day"
      formatXValue={utcDay}
      series={[
        bar('visits', {label: 'Visits'}),
        line('trend', {label: 'Trend'}),
      ]}
      grid={<ChartGrid vertical />}
      axes={<Axes />}
      title="Weekday visits (category axis)"
      legend
      tooltip
    />
  ),
};

/**
 * Two years of months. Check: ticks fall on the first of a month or a
 * quarter, the first tick and the first tick of 2024 show the year, and on
 * a narrow screen the labels thin to quarters instead of turning.
 */
export const MonthlyLine: StoryObj = {
  render: () => (
    <Chart
      data={monthlyRevenue}
      xKey="month"
      xScaleType="time"
      xTimezoneID="UTC"
      formatXValue={utcDay}
      series={[line('revenue', {label: 'Revenue'})]}
      grid={<ChartGrid vertical />}
      axes={<Axes />}
      title="Monthly revenue"
      tooltip
    />
  ),
};

/**
 * Grouped bars on a time axis share one group per day, and day 5 is
 * missing. Check: the two bars of a day sit side by side, centered on the
 * day, and hovering a day tints the whole group once.
 */
export const GroupedBars: StoryObj = {
  render: () => (
    <Chart
      data={groupedSignups}
      xKey="day"
      xScaleType="time"
      xTimezoneID="UTC"
      formatXValue={utcDay}
      series={[
        bar('web', {label: 'Web', group: 'signups'}),
        bar('mobile', {label: 'Mobile', group: 'signups'}),
      ]}
      axes={<Axes />}
      title="Signups"
      legend
      tooltip
    />
  ),
};

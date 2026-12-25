// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {
  Chart,
  bar,
  line,
  band,
  errorBar,
  follow,
  referenceLine,
  trendLine,
  dot,
  ChartGrid,
  ChartAxis,
} from '@astryxdesign/charts';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {
  apiErrorRateData,
  checkoutFlowByDeviceData,
  conversionTestData,
  cpuUtilizationData,
  dailyVisitorsWithGapData,
  latencyByConcurrencyData,
  pageWeightLoadTimeData,
  salesData,
  signupForecastData,
} from './_data';

/**
 * Annotations mark values on a chart: targets, ranges, events, uncertainty.
 * Build them with `referenceLine()`, `band()`, `errorBar()` and
 * `trendLine()`, the same factories you pass in `series`. They get no legend
 * entry and no tooltip row.
 *
 * `referenceLine({x})` takes a number on a numeric x axis, or a category name
 * on a categorical x axis. A number on a categorical axis, or a name on a
 * numeric axis, draws nothing.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Annotations',
  component: Chart,
  tags: ['autodocs'],
  parameters: {controls: {disable: true}},
};
export default meta;

const axes = (
  <>
    <ChartAxis position="bottom" />
    <ChartAxis position="left" />
  </>
);

/**
 * A horizontal reference line marks a fixed threshold, here a 1% service
 * level objective (SLO). The `y` control moves the threshold, and the label
 * follows it. Check, at the default 1%: two hours breach it, 09:00 and 15:00;
 * the dashed line sits at 1% with its label, and exactly two bars cross it.
 */
export const ReferenceLine: StoryObj<{
  y: number;
  labelPosition: 'start' | 'end';
}> = {
  args: {y: 1, labelPosition: 'end'},
  argTypes: {
    y: {control: {type: 'range', min: 0.2, max: 1.4, step: 0.1}},
    labelPosition: {control: 'inline-radio', options: ['start', 'end']},
  },
  parameters: {controls: {disable: false, include: ['y', 'labelPosition']}},
  render: ({y, labelPosition}) => (
    <Chart
      data={apiErrorRateData}
      xKey="hour"
      title="API error rate"
      subtitle="Percent of requests that failed, by hour of day"
      series={[
        bar('errorRate', {label: 'Error rate'}),
        referenceLine({
          y,
          label: `SLO ${Number(y.toFixed(1))}%`,
          labelPosition,
          color: '#ef4444',
        }),
      ]}
      grid={<ChartGrid />}
      axes={axes}
      height={300}
    />
  ),
};

/**
 * A reference range (`y` + `y2`) shades a band between two values, here the
 * healthy CPU range of 40–70%. Utilization falls below the range at night and
 * rises above it at midday and in the early evening. Check: the band spans
 * 40–70% and the line leaves it on both sides.
 */
export const ReferenceRange: StoryObj = {
  render: () => (
    <Chart
      data={cpuUtilizationData}
      xKey="hour"
      title="CPU utilization"
      subtitle="Percent of capacity, by hour of day. Shaded: healthy range, 40–70%"
      series={[
        referenceLine({
          y: 40,
          y2: 70,
          label: 'Healthy',
          color: '#22c55e',
          bandOpacity: 0.12,
        }),
        line('cpu', {label: 'CPU'}),
      ]}
      grid={<ChartGrid />}
      axes={axes}
      height={300}
    />
  ),
};

/**
 * An annotation label that covers a mark draws on a surface-colored backing,
 * in place; one that covers nothing draws as bare text. A vertical line stops
 * short of its annotation label. Check: the "Alert 0.3%" label at the right
 * end sits on a backing over the last bars; the "Deploy" label at the top sits
 * on a backing over the tall 09:00 bar, and its dashed line starts below it.
 */
export const AnnotationLabelBacking: StoryObj = {
  render: () => (
    <Chart
      data={apiErrorRateData}
      xKey="hour"
      title="API error rate"
      subtitle="Percent of requests that failed, by hour of day, on a fixed 0–1.5% scale. Dashed: alert threshold 0.3% and a 09:00 deploy"
      series={[
        bar('errorRate', {label: 'Error rate'}),
        referenceLine({y: 0.3, label: 'Alert 0.3%'}),
        referenceLine({x: '09:00', label: 'Deploy'}),
      ]}
      yDomain={[0, 1.5]}
      grid={<ChartGrid />}
      axes={axes}
      height={300}
    />
  ),
};

/**
 * A vertical reference line (`x`) marks a value on a numeric x axis, here the
 * tested capacity of 800 concurrent users. Latency rises steeply above it.
 * Check: the x axis is numeric, and the line sits at 800 users.
 */
export const VerticalReferenceLine: StoryObj = {
  render: () => (
    <Chart
      data={latencyByConcurrencyData}
      xKey="users"
      title="Latency under load"
      subtitle="95th-percentile response time (ms) by concurrent users"
      series={[
        line('p95LatencyMs', {
          dots: true,
          label: 'p95 latency',
        }),
        referenceLine({x: 800, label: 'Capacity', color: '#6b1efd'}),
      ]}
      grid={<ChartGrid />}
      axes={axes}
      height={300}
    />
  ),
};

/**
 * A vertical reference range (`x` + `x2`) shades a window on the x axis, here
 * a two-day tracking outage. On a categorical axis, `x` and `x2` name
 * categories, and the range covers both days whole. The shading tells the
 * reader why the line has a gap: visitor counts for those days are
 * unavailable. Check: the shading starts halfway between Jun 9 and Jun 10 and
 * ends halfway between Jun 11 and Jun 12, and the line has no points inside
 * it.
 */
export const VerticalReferenceRange: StoryObj = {
  name: 'Vertical reference range',
  parameters: {controls: {disable: true}},
  render: () => (
    <Chart
      data={dailyVisitorsWithGapData}
      xKey="day"
      title="Daily website visitors"
      subtitle="Unique visitors per day, Jun 2–15. Shaded: tracking outage, Jun 10–11; visitor counts unavailable"
      series={[
        referenceLine({
          x: 'Jun 10',
          x2: 'Jun 11',
          label: 'Tracking outage',
          color: 'var(--color-text-secondary)',
        }),
        line('visitors', {dots: true, label: 'Visitors'}),
      ]}
      grid={<ChartGrid />}
      axes={axes}
      height={300}
    />
  ),
};

/**
 * Nested bands show forecast uncertainty: the inner band is the 80% interval
 * and the outer band is the 95% interval. Both widen as the forecast goes
 * further out. Both bands follow the forecast line (`series: follow(forecast)`),
 * so they take its color. Check: the forecast starts where the actuals end
 * (week 8), the inner band stays inside the outer band, and both bands are the
 * forecast line's color.
 */
export const ConfidenceBand: StoryObj = {
  render: () => {
    const forecast = line('forecast', {
      color: dataVars['--color-data-categorical-orange'],
      strokeWidth: 2,
      label: 'Forecast',
    });
    return (
      <Chart
        data={signupForecastData}
        xKey="week"
        title="Weekly signups"
        subtitle="Signups per week. Weeks 1–8 actual; weeks 9–20 forecast with 80% and 95% intervals"
        series={[
          band({
            series: follow(forecast),
            upper: 'upper95',
            lower: 'lower95',
            opacity: 0.12,
          }),
          band({
            series: follow(forecast),
            upper: 'upper80',
            lower: 'lower80',
            opacity: 0.22,
          }),
          line('actual', {
            color: dataVars['--color-data-categorical-blue'],
            strokeWidth: 2,
            label: 'Actual',
          }),
          forecast,
        ]}
        legend
        grid={<ChartGrid />}
        axes={axes}
        height={320}
      />
    );
  },
};

/**
 * Error bars pair with a value mark (here, bars) to show a range, here the
 * 95% confidence interval of each variant. Only Variant C's interval does not
 * overlap Control's. Check: each bar has a whisker, and Variant C's lower cap
 * is above Control's upper cap.
 */
export const ErrorBars: StoryObj = {
  render: () => (
    <Chart
      data={conversionTestData}
      xKey="variant"
      title="Checkout conversion by variant"
      subtitle="Percent of sessions that converted, with 95% confidence intervals"
      series={[
        bar('conversionRate', {label: 'Conversion rate'}),
        errorBar({high: 'ciHigh', low: 'ciLow'}),
      ]}
      grid={<ChartGrid />}
      axes={axes}
      height={320}
    />
  ),
};

/**
 * Error bars on grouped bars follow their own bar:
 * `errorBar({series: follow(bar)})` draws each whisker on the bar it belongs
 * to, not at the center of the group. The data is illustrative. On mobile, the One-page
 * interval sits above the Current interval; on desktop and tablet the Current
 * and One-page intervals overlap. Check: each of the nine bars has one
 * whisker, centered on it.
 *
 * The chart's built-in data table lists the conversion estimates, not the
 * interval bounds. When readers need every bound, provide a separate table
 * beside the chart.
 */
export const GroupedErrorBars: StoryObj = {
  parameters: {controls: {disable: true}},
  render: () => {
    const current = bar('current', {group: 'flow', label: 'Current'});
    const onePage = bar('onePage', {group: 'flow', label: 'One-page'});
    const express = bar('express', {group: 'flow', label: 'Express'});
    return (
      <Chart
        data={checkoutFlowByDeviceData}
        xKey="device"
        title="Checkout conversion by device and flow"
        subtitle="Illustrative checkout data, with 95% confidence intervals. On mobile, the One-page interval (3.4–3.8%) is above Current (2.7–3.1%); those two intervals overlap on desktop and tablet."
        series={[
          current,
          onePage,
          express,
          errorBar({
            series: follow(current),
            high: 'currentHigh',
            low: 'currentLow',
          }),
          errorBar({
            series: follow(onePage),
            high: 'onePageHigh',
            low: 'onePageLow',
          }),
          errorBar({
            series: follow(express),
            high: 'expressHigh',
            low: 'expressLow',
          }),
        ]}
        legend
        grid={<ChartGrid />}
        axes={axes}
        height={320}
      />
    );
  },
};

// A least-squares fit of load time on page weight, computed here: the chart
// draws the values it is given and computes no fit itself.
const trendData = (() => {
  const rows = [...pageWeightLoadTimeData].sort(
    (a, b) => a.pageWeightKb - b.pageWeightKb,
  );
  const meanX = rows.reduce((s, d) => s + d.pageWeightKb, 0) / rows.length;
  const meanY = rows.reduce((s, d) => s + d.loadTimeMs, 0) / rows.length;
  let sxy = 0;
  let sxx = 0;
  for (const d of rows) {
    sxy += (d.pageWeightKb - meanX) * (d.loadTimeMs - meanY);
    sxx += (d.pageWeightKb - meanX) ** 2;
  }
  const slope = sxy / sxx;
  return {
    msPer100Kb: Math.round(slope * 100),
    rows: rows.map(d => ({
      ...d,
      trendMs: meanY + slope * (d.pageWeightKb - meanX),
    })),
  };
})();

/**
 * A trend line draws a value for every x that you compute, here a straight
 * least-squares fit, as a dashed annotation. It adds no legend item, tooltip
 * row or table column. The subtitle, which is the chart's accessible
 * description, states what it shows, rounded. The line joins rows in data
 * order, so sort scatter rows by x. Unlike a `line()`, it also joins across
 * rows with no value; draw two trend lines where a gap matters.
 * Check: one straight dashed line runs through the dots from the lightest to
 * the heaviest page, labelled "Trend" at its right end, and the tooltip on a
 * dot has no trend row.
 */
export const TrendLine: StoryObj = {
  render: () => (
    <Chart
      data={trendData.rows}
      xKey="pageWeightKb"
      title="Page load time by page weight"
      subtitle={`Load time (ms) against page weight (KB), 60 pages. The dashed trend line shows load time rising about ${trendData.msPer100Kb} ms per 100 KB.`}
      series={[
        dot('loadTimeMs', {radius: 4, opacity: 0.7, label: 'Load time'}),
        trendLine('trendMs', {label: 'Trend'}),
      ]}
      tooltip
      grid={<ChartGrid horizontal vertical />}
      axes={axes}
      height={360}
    />
  ),
};

/** Many marks at once: bars, reference range, confidence band, reference line, line, error bars. */
export const Layering: StoryObj = {
  render: () => {
    const runningAverage = line('runAvg', {
      color: dataVars['--color-data-categorical-orange'],
      strokeWidth: 2,
      label: 'Run avg',
    });
    const data = salesData.map((d, i, arr) => {
      const avg =
        arr.slice(0, i + 1).reduce((s, v) => s + v.sales, 0) / (i + 1);
      return {
        ...d,
        runAvg: Math.round(avg * 10) / 10,
        upper: Math.round((avg + 8) * 10) / 10,
        lower: Math.round((avg - 8) * 10) / 10,
      };
    });
    return (
      <Chart
        data={data}
        xKey="month"
        title="Kitchen sink"
        series={[
          bar('sales', {
            color: dataVars['--color-data-categorical-blue'],
            label: 'Sales',
          }),
          referenceLine({y: 40, y2: 60, color: '#22c55e', bandOpacity: 0.08}),
          band({
            series: follow(runningAverage),
            upper: 'upper',
            lower: 'lower',
            opacity: 0.15,
          }),
          referenceLine({y: 50, label: 'Target', color: '#ef4444'}),
          runningAverage,
          errorBar({high: 'errorHigh', low: 'errorLow'}),
        ]}
        grid={<ChartGrid />}
        axes={axes}
        height={400}
      />
    );
  },
};

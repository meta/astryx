// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {
  Chart,
  bar,
  ChartGrid,
  ChartAxis,
  compactNumber,
  currency,
} from '@astryxdesign/charts';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {
  customersByQuarterData,
  departmentSpendData,
  monthlyRevenueData,
  netCashFlowData,
  ordersByChannelData,
} from './_data';

/**
 * `bar()` draws one bar for each drawable value on a categorical axis. This
 * page shows single, stacked, grouped, grouped and stacked, and negative bars.
 * Use bars to compare values across categories or periods.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Marks/Bar',
  component: Chart,
  tags: ['autodocs'],
  parameters: {controls: {disable: true}},
};
export default meta;

const BAR_COLOR_TOKENS = [
  '--color-data-categorical-teal',
  '--color-data-categorical-blue',
  '--color-data-categorical-purple',
  '--color-data-categorical-orange',
] as const;
type BarColorToken = (typeof BAR_COLOR_TOKENS)[number];

function CurrencyAxes() {
  return (
    <>
      <ChartAxis position="bottom" />
      <ChartAxis position="left" formatTick={currency('$')} />
    </>
  );
}

function CompactAxes() {
  return (
    <>
      <ChartAxis position="bottom" />
      <ChartAxis position="left" formatTick={compactNumber} />
    </>
  );
}

/**
 * Compare one value across periods. Revenue rises through the year and peaks
 * in December. This story also shows an explicit color: `color` takes any CSS
 * color, here the data token `--color-data-categorical-teal`. An explicit
 * color wins over the theme palette; most other chart stories omit `color`
 * and get palette colors in series order. `formatValue: currency('$')` makes
 * the tooltip and the hidden data table read in dollars, like the axis.
 * Check: bars start at $0, every bar is teal with the default color, and the
 * tooltip shows each month's revenue, such as "$152.3K" for December.
 */
export const Default: StoryObj<{color: BarColorToken; radius: number}> = {
  args: {color: '--color-data-categorical-teal', radius: 4},
  argTypes: {
    color: {control: 'select', options: BAR_COLOR_TOKENS},
    radius: {control: {type: 'range', min: 0, max: 12, step: 1}},
  },
  parameters: {controls: {disable: false, include: ['color', 'radius']}},
  render: ({color, radius}) => (
    <Chart
      data={monthlyRevenueData}
      xKey="month"
      title="Monthly revenue"
      subtitle="US dollars, January to December"
      series={[
        bar('revenue', {
          color: dataVars[color],
          radius,
          label: 'Revenue',
          formatValue: currency('$'),
        }),
      ]}
      tooltip
      grid={<ChartGrid />}
      axes={<CurrencyAxes />}
      height={300}
    />
  ),
};

/**
 * Show a total and its parts. Online orders are the larger channel every
 * month, and both channels peak in December. Check: each bar's height is the
 * sum of its two segments, and the legend names both channels.
 */
export const Stacked: StoryObj = {
  render: () => (
    <Chart
      data={ordersByChannelData}
      xKey="month"
      title="Orders by channel"
      subtitle="Orders per month, January to December"
      series={[
        bar('online', {stack: 'totals', label: 'Online'}),
        bar('inStore', {stack: 'totals', label: 'In-store'}),
      ]}
      legend={{position: 'bottom', alignment: 'center'}}
      grid={<ChartGrid />}
      axes={<CompactAxes />}
      height={300}
    />
  ),
};

/**
 * Compare two values side by side in each category. Engineering and Sales
 * spent more than their budget; the other departments spent less. Check: each
 * department has a budget bar and an actual bar, sorted by budget.
 */
export const Grouped: StoryObj = {
  render: () => (
    <Chart
      data={departmentSpendData}
      xKey="department"
      title="Budget and actual spend"
      subtitle="US dollars by department, Q3"
      series={[
        bar('budget', {
          group: 'compare',
          label: 'Budget',
          formatValue: currency('$'),
        }),
        bar('actual', {
          group: 'compare',
          label: 'Actual',
          formatValue: currency('$'),
        }),
      ]}
      legend={{position: 'top', alignment: 'end'}}
      grid={<ChartGrid />}
      axes={<CurrencyAxes />}
      height={300}
    />
  ),
};

/**
 * Compare totals and their parts across two groups. Each quarter has one bar
 * per year, and each bar stacks new and returning customers. This year is
 * higher in every quarter. Check: the legend names all four segments, and
 * each quarter shows two stacked bars.
 */
export const GroupedStacked: StoryObj = {
  render: () => (
    <Chart
      data={customersByQuarterData}
      xKey="quarter"
      title="Customers by quarter"
      subtitle="New and returning customers, last year and this year, Q1 to Q4"
      series={[
        bar('newLastYear', {
          color: '#3b82f6',
          stack: 'lastYear',
          group: 'year',
          label: 'New, last year',
        }),
        bar('returningLastYear', {
          color: '#93c5fd',
          stack: 'lastYear',
          group: 'year',
          label: 'Returning, last year',
        }),
        bar('newThisYear', {
          color: '#f59e0b',
          stack: 'thisYear',
          group: 'year',
          label: 'New, this year',
        }),
        bar('returningThisYear', {
          color: '#fcd34d',
          stack: 'thisYear',
          group: 'year',
          label: 'Returning, this year',
        }),
      ]}
      legend
      grid={<ChartGrid />}
      axes={<CompactAxes />}
      height={300}
    />
  ),
};

const ordersByRegionData = [
  {
    month: 'Jan',
    northOnline: 42,
    northStore: 30,
    southOnline: 35,
    southStore: 38,
  },
  {
    month: 'Feb',
    northOnline: 48,
    northStore: 28,
    southOnline: 39,
    southStore: 36,
  },
  {
    month: 'Mar',
    northOnline: 55,
    northStore: 31,
    southOnline: 44,
    southStore: 35,
  },
  {
    month: 'Apr',
    northOnline: 61,
    northStore: 29,
    southOnline: 50,
    southStore: 33,
  },
];

/**
 * Split each bar into the same parts in two places. Each month has one bar per
 * region, and each bar stacks online and store orders in the same two colors.
 * Series that share a label, a color and a key shape share one legend item.
 * Check: the legend shows Online and Store once each, not once per region.
 */
export const StacksShareKeys: StoryObj = {
  render: () => (
    <Chart
      data={ordersByRegionData}
      xKey="month"
      title="Orders by region"
      subtitle="Online and store orders, North then South, January to April"
      series={[
        bar('northOnline', {
          color: dataVars['--color-data-categorical-blue'],
          stack: 'north',
          group: 'region',
          label: 'Online',
        }),
        bar('northStore', {
          color: dataVars['--color-data-categorical-orange'],
          stack: 'north',
          group: 'region',
          label: 'Store',
        }),
        bar('southOnline', {
          color: dataVars['--color-data-categorical-blue'],
          stack: 'south',
          group: 'region',
          label: 'Online',
        }),
        bar('southStore', {
          color: dataVars['--color-data-categorical-orange'],
          stack: 'south',
          group: 'region',
          label: 'Store',
        }),
      ]}
      legend
      grid={<ChartGrid />}
      axes={<CompactAxes />}
      height={300}
    />
  ),
};

/**
 * Show values above and below zero. Four months (February, April, June and
 * September) have a negative net cash flow. Check: those four bars grow down
 * from the $0 line, and the y axis shows negative values.
 */
export const NegativeValues: StoryObj = {
  render: () => (
    <Chart
      data={netCashFlowData}
      xKey="month"
      title="Net cash flow"
      subtitle="US dollars per month, January to December"
      series={[
        bar('netCashFlow', {
          label: 'Net cash flow',
          formatValue: currency('$'),
        }),
      ]}
      grid={<ChartGrid />}
      axes={<CurrencyAxes />}
      height={300}
    />
  ),
};

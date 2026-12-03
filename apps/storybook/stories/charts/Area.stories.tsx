// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {
  Chart,
  area,
  line,
  ChartGrid,
  ChartAxis,
  compactNumber,
  useChartColors,
} from '@astryxdesign/charts';
import {useLocale} from '@astryxdesign/core';
import {subscriberGrowthData, visitsByDeviceData} from './_data';

/**
 * `area()` fills the space under a line. This page shows one total filled down
 * to zero, and a stacked area. Use an area to show a total over time; stack
 * areas to show how the parts of that total change.
 */
const meta: Meta<typeof Chart> = {
  title: 'Charts/Marks/Area',
  component: Chart,
  tags: ['autodocs'],
};
export default meta;

function CompactAxes() {
  const locale = useLocale();
  return (
    <>
      <ChartAxis position="bottom" />
      <ChartAxis
        position="left"
        formatTick={value => compactNumber(value, locale)}
      />
    </>
  );
}

/**
 * Show one total over time, with the area filled down to zero. A March
 * campaign adds subscribers, and a May list cleanup removes inactive ones.
 * Check: the fill fades from the line toward the x axis, and the y axis
 * starts at 0.
 */
export const Gradient: StoryObj = {
  render: function GradientStory() {
    // The area and its outline are two series; one palette color keeps them one shape.
    const [color] = useChartColors().categorical(1);
    return (
      <Chart
        data={subscriberGrowthData}
        xKey="month"
        title="Newsletter subscribers"
        subtitle="Subscribers at the end of each month, January to December"
        series={[
          area('subscribers', {color, gradient: true}),
          line('subscribers', {color, label: 'Subscribers'}),
        ]}
        grid={<ChartGrid />}
        axes={<CompactAxes />}
        height={300}
      />
    );
  },
};

/**
 * Show how parts of a total change over time. Mobile is the larger part
 * every month; desktop visits drop in the summer. Check: the top edge is the
 * total of both devices, and the legend names both.
 */
export const Stacked: StoryObj = {
  render: () => (
    <Chart
      data={visitsByDeviceData}
      xKey="month"
      title="Website visits by device"
      subtitle="Visits per month, January to December"
      series={[
        area('mobile', {stack: 'total', label: 'Mobile'}),
        area('desktop', {stack: 'total', label: 'Desktop'}),
      ]}
      legend
      grid={<ChartGrid />}
      axes={<CompactAxes />}
      height={300}
    />
  ),
};

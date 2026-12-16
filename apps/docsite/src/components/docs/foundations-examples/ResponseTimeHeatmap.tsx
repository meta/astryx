// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  heatmapGL,
  useChartColors,
} from '@astryxdesign/charts';

export const responseTimeDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const responseTimeWindows = [
  {time: 'Morning', medians: [148, 172, 154, 181, 143]},
  {time: 'Afternoon', medians: [215, 268, 242, 304, 225]},
  {time: 'Evening', medians: [126, 155, 169, 207, 131]},
];
const data = responseTimeWindows.flatMap(({time, medians}) =>
  medians.map((ms, index) => ({day: responseTimeDays[index], time, ms})),
);

export const responseTimeDomain: [number, number] = [100, 350];

export function useResponseTimeRamp() {
  return useChartColors().sequential.blue(5).reverse();
}

export default function ResponseTimeHeatmap() {
  const colorRange = useResponseTimeRamp();

  return (
    <Chart
      title="Median response time by day and time of day"
      subtitle="Darker blue means slower responses."
      data={data}
      xKey="day"
      height={230}
      margin={{left: 92}}
      axes={
        <>
          <ChartAxis position="bottom" />
          <ChartAxis position="left" />
        </>
      }
      series={[
        heatmapGL({
          xKey: 'day',
          yKey: 'time',
          valueKey: 'ms',
          colorRange,
          domain: responseTimeDomain,
        }),
      ]}
    />
  );
}

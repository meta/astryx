// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  useChartColors,
} from '@astryxdesign/charts';

const data = [
  {range: '0–99', count: 32},
  {range: '100–199', count: 96},
  {range: '200–299', count: 51},
  {range: '300–399', count: 17},
  {range: '400–499', count: 8},
];

export default function ResponseTimeDistribution() {
  const ramp = useChartColors().sequential.blue(data.length).reverse();
  const colorByRange = new Map(
    data.map(({range}, index) => [range, ramp[index]]),
  );

  return (
    <Chart
      title="Requests by response time"
      subtitle="Number of requests · Shading repeats the response-time range"
      data={data}
      xKey="range"
      formatXValue={range => `${range} ms`}
      height={220}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" formatTick={range => `${range} ms`} />
        </>
      }
      series={[
        bar('count', {
          label: 'Requests',
          color: ({range}) => colorByRange.get(String(range)) ?? ramp[0],
          formatValue: value => `${value} requests`,
        }),
      ]}
      tooltip
    />
  );
}

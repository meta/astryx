// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
  useChartColors,
} from '@astryxdesign/charts';

export const initialOrders = [
  {time: '9:00', orders: 33},
  {time: '9:05', orders: 42},
  {time: '9:10', orders: 36},
  {time: '9:15', orders: 47},
  {time: '9:20', orders: 51},
];

export default function LiveOrders({
  data = initialOrders,
  selectedTime = '9:00',
}: {data?: typeof initialOrders; selectedTime?: string} = {}) {
  const {neutral} = useChartColors().semantic;
  const series = [line('orders', {label: 'Orders', dots: true})];
  if (data.some(row => row.time === selectedTime)) {
    series.push(referenceLine({x: selectedTime, color: neutral}));
  }

  const firstTime = data[0]?.time;
  const lastTime = data.at(-1)?.time;
  const subtitle =
    firstTime && lastTime
      ? `This simulation shows West region orders from ${firstTime} to ${lastTime}.`
      : 'This simulation shows orders from the West region.';

  return (
    <Chart
      title="Recent orders"
      subtitle={subtitle}
      data={data}
      xKey="time"
      yDomain={[0, 60]}
      height={185}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      series={series}
    />
  );
}

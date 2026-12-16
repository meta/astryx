// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartLegend,
  referenceLine,
} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

// NOAA Climate at a Glance: contiguous U.S. February departures from 1901–2000.
const data = [
  {year: '2019', departure: -1.98},
  {year: '2020', departure: 2.34},
  {year: '2021', departure: -3.21},
  {year: '2022', departure: -0.16},
  {year: '2023', departure: 2.52},
  {year: '2024', departure: 6.96},
  {year: '2025', departure: 0.9},
];

const cooler = dataVars['--color-data-categorical-blue'];
const warmer = dataVars['--color-data-categorical-red'];
const neutral = dataVars['--color-data-neutral'];

function formatDeparture(value: number, decimals = 0) {
  const sign = value < 0 ? '−' : value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(decimals)}°F`;
}

export default function DivergingTarget() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Chart
        title="February temperatures in the contiguous U.S."
        subtitle="Change from the 1901–2000 February average of 33.82°F"
        data={data}
        xKey="year"
        height={240}
        yDomain={[-8, 8]}
        margin={{left: 94, right: 16}}
        grid={<ChartGrid />}
        axes={
          <>
            <ChartAxis
              position="left"
              formatTick={value =>
                value === 0 ? '33.82°F avg.' : formatDeparture(Number(value))
              }
            />
            <ChartAxis position="bottom" showAxisLine={false} />
          </>
        }
        tooltip
        series={[
          bar('departure', {
            label: 'Difference from average',
            color: datum => (Number(datum.departure) < 0 ? cooler : warmer),
            formatValue: value => formatDeparture(Number(value), 2),
          }),
          referenceLine({y: 0, color: neutral}),
        ]}
      />
      <ChartLegend
        items={[
          {label: 'Cooler than average', color: cooler, type: 'bar'},
          {label: 'Warmer than average', color: warmer, type: 'bar'},
        ]}
      />
    </VStack>
  );
}

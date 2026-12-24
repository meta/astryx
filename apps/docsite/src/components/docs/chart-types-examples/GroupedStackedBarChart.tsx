// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  ChartSwatch,
  bar,
  useChartColors,
  type TooltipSeriesValue,
} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const data = [
  {
    product: 'Sneakers',
    online: 64,
    store: 30,
    previousOnline: 49,
    previousStore: 24,
  },
  {
    product: 'Jackets',
    online: 54,
    store: 26,
    previousOnline: 34,
    previousStore: 46,
  },
  {
    product: 'Bags',
    online: 36,
    store: 27,
    previousOnline: 29,
    previousStore: 26,
  },
];

const years = [
  {year: '2025', online: 'previousOnline', store: 'previousStore'},
  {year: '2026', online: 'online', store: 'store'},
];

// The default card lists four rows. This one groups them by year, with the
// default card's text styles and swatches.
function YearTooltip(
  product: unknown,
  rows: TooltipSeriesValue[],
  online: string,
  store: string,
) {
  const rowFor = (key: string) => rows.find(row => row.key === key);
  return (
    <VStack gap={2}>
      <Text type="body" weight="semibold">
        {String(product)}
      </Text>
      {years.map(({year, ...keys}) => (
        <VStack key={year} gap={1}>
          <Text type="supporting" weight="semibold" color="primary">
            {year}
          </Text>
          {(
            [
              ['Online', online, rowFor(keys.online)],
              ['In-store', store, rowFor(keys.store)],
            ] as const
          ).map(([channel, color, row]) => (
            <HStack key={channel} gap={2} vAlign="center">
              <ChartSwatch color={color} variant="square" />
              <Text type="supporting">{channel}</Text>
              <Text type="supporting" weight="semibold">
                {row?.formattedValue ?? 'No data'}
              </Text>
            </HStack>
          ))}
        </VStack>
      ))}
    </VStack>
  );
}

export default function GroupedStackedBarChart() {
  // Color by channel, the same in both years, so readers compare each channel
  // across years. The legend lists the channels once.
  const [online, store] = useChartColors().categorical(2);
  const series = [
    bar('previousOnline', {
      color: online,
      label: '2025 Online',
      group: 'years',
      stack: 'previous',
    }),
    bar('previousStore', {
      color: store,
      label: '2025 In-store',
      group: 'years',
      stack: 'previous',
    }),
    bar('online', {
      color: online,
      label: '2026 Online',
      group: 'years',
      stack: 'current',
    }),
    bar('store', {
      color: store,
      label: '2026 In-store',
      group: 'years',
      stack: 'current',
    }),
  ];
  return (
    <Chart
      title="Orders by channel and year"
      subtitle="Average orders per week · Left: 2025 · Right: 2026"
      data={data}
      xKey="product"
      height={220}
      yDomain={[0, 100]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      legend={{
        items: [
          {label: 'Online', color: online, type: 'bar'},
          {label: 'In-store', color: store, type: 'bar'},
        ],
      }}
      tooltip={{
        render: (product, rows) => YearTooltip(product, rows, online, store),
      }}
      series={series}
    />
  );
}

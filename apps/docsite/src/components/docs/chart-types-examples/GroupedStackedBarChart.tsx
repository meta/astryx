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
    '2025 Online': 49,
    '2025 In-store': 24,
    '2026 Online': 64,
    '2026 In-store': 30,
  },
  {
    product: 'Jackets',
    '2025 Online': 34,
    '2025 In-store': 46,
    '2026 Online': 54,
    '2026 In-store': 26,
  },
  {
    product: 'Bags',
    '2025 Online': 29,
    '2025 In-store': 26,
    '2026 Online': 36,
    '2026 In-store': 27,
  },
];

const years = [
  {year: '2025', online: '2025 Online', store: '2025 In-store'},
  {year: '2026', online: '2026 Online', store: '2026 In-store'},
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
    bar('2025 Online', {
      color: online,
      group: 'years',
      stack: 'previous',
    }),
    bar('2025 In-store', {
      color: store,
      group: 'years',
      stack: 'previous',
    }),
    bar('2026 Online', {
      color: online,
      group: 'years',
      stack: 'current',
    }),
    bar('2026 In-store', {
      color: store,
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

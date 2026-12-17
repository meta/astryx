// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {useTheme} from '@astryxdesign/core/theme';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const rows = [
  {window: 'Morning', change: [-24, -12, 0, 8, 18]},
  {window: 'Afternoon', change: [-6, 4, 14, -18, 26]},
  {window: 'Evening', change: [10, -28, -4, 22, 30]},
];
const data = rows.flatMap(({window, change}) =>
  change.map((percent, index) => ({day: days[index], window, percent})),
);
const limit = 30;
const domain: [number, number] = [-limit, limit];

function formatChange(percent: number) {
  if (percent === 0) {
    return '0%';
  }
  return percent > 0 ? `+${percent}%` : `−${-percent}%`;
}

export default function OrderChangeHeatmap() {
  const {token} = useTheme();
  // Cold / Warm stops: blue for fewer orders, neutral for no change, red for more.
  const colorRange = [
    token('--color-data-blue-5'),
    token('--color-data-blue-4'),
    token('--color-data-blue-3'),
    token('--color-data-blue-2'),
    token('--color-data-blue-1'),
    token('--color-data-gray-1'),
    token('--color-data-red-1'),
    token('--color-data-red-2'),
    token('--color-data-red-3'),
    token('--color-data-red-4'),
    token('--color-data-red-5'),
  ];

  return (
    <VStack gap={3}>
      <Chart
        title="Change in online orders from last week"
        subtitle="Percent change by day and time of day"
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
            yKey: 'window',
            valueKey: 'percent',
            colorRange,
            domain,
          }),
        ]}
      />
      {/* The plot keeps its left-to-right order in every reading direction, so its scale does too. */}
      <div dir="ltr">
        <VStack gap={1}>
          <div
            aria-hidden="true"
            style={{
              height: 12,
              background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,
            }}
          />
          <HStack justify="between">
            {[-limit, 0, limit].map(percent => (
              <Text key={percent} type="supporting">
                {formatChange(percent)}
              </Text>
            ))}
          </HStack>
        </VStack>
      </div>
      <details>
        <summary>View exact changes</summary>
        <table>
          <caption>Change in online orders from last week</caption>
          <thead>
            <tr>
              <th scope="col">Time of day</th>
              {days.map(day => (
                <th key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({window, change}) => (
              <tr key={window}>
                <th scope="row">{window}</th>
                {change.map((percent, index) => (
                  <td key={days[index]}>{formatChange(percent)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}

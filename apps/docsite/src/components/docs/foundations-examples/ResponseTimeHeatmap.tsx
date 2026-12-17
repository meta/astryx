// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {useTheme} from '@astryxdesign/core/theme';

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const rows = [
  {hour: '06:00', times: [118, 124, 121, 130, 126]},
  {hour: '09:00', times: [212, 236, 228, 241, 205]},
  {hour: '12:00', times: [268, 284, 296, 302, 255]},
  {hour: '15:00', times: [244, 251, 263, 278, 232]},
  {hour: '18:00', times: [176, 182, 190, 198, 371]},
];
const data = rows.flatMap(({hour, times}) =>
  times.map((ms, index) => ({day: days[index], hour, ms})),
);
const domain: [number, number] = [100, 400];

export default function ResponseTimeHeatmap() {
  const {token} = useTheme();
  // One hue for one measure: lighter is faster, darker is slower.
  const colorRange = [
    token('--color-data-blue-1'),
    token('--color-data-blue-2'),
    token('--color-data-blue-3'),
    token('--color-data-blue-4'),
    token('--color-data-blue-5'),
  ];
  const [min, max] = domain;

  return (
    <VStack gap={3}>
      <Chart
        title="Median response time by hour and weekday"
        subtitle="Milliseconds · Weekdays, 06:00 to 18:00"
        data={data}
        xKey="day"
        height={260}
        margin={{left: 64}}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        series={[
          heatmapGL({
            xKey: 'day',
            yKey: 'hour',
            valueKey: 'ms',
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
            {[min, (min + max) / 2, max].map(ms => (
              <Text key={ms} type="supporting">
                {ms} ms
              </Text>
            ))}
          </HStack>
        </VStack>
      </div>
      <details>
        <summary>View exact times</summary>
        <table>
          <caption>
            Median response time by hour and weekday, in milliseconds
          </caption>
          <thead>
            <tr>
              <th scope="col">Hour</th>
              {days.map(day => (
                <th key={day} scope="col">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({hour, times}) => (
              <tr key={hour}>
                <th scope="row">{hour}</th>
                {times.map((ms, index) => (
                  <td key={days[index]}>{ms}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}

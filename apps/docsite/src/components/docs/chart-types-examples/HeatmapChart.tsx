// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  heatmapGL,
  isBandScale,
  useChart,
} from '@astryxdesign/charts';
import {useMemo} from 'react';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useTheme} from '@astryxdesign/core/theme';

const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
const rows = [
  {team: 'Design', change: [1, 0, -2, 3]},
  {team: 'Engineering', change: [5, 3, -1, 6]},
  {team: 'Research', change: [null, 2, 4, 1]},
  {team: 'Sales', change: [-3, -6, -2, 1]},
  {team: 'Support', change: [-1, -4, 0, 2]},
];
// A missing value gets no cell, so the heatmap never colors it as 0.
const data = rows.flatMap(({team, change}) =>
  change.flatMap((people, index) =>
    people == null ? [] : [{quarter: quarters[index], team, people}],
  ),
);
const missing = rows.flatMap(({team, change}) =>
  change.flatMap((people, index) =>
    people == null ? [{quarter: quarters[index], team}] : [],
  ),
);
const limit = 6;
const domain: [number, number] = [-limit, limit];
const margin = {left: 88};

// Each signed value keeps its sign before the number in right-to-left layouts too.
function formatChange(people: number) {
  if (people === 0) {
    return '0';
  }
  return people > 0 ? `+${people}` : `−${-people}`;
}

// heatmapGL centers each cell on its band and sizes it to the band step.
function NoDataCells() {
  const {xScale, yBandScale} = useChart();
  if (!isBandScale(xScale) || !yBandScale) {
    return null;
  }
  const width = xScale.step() - 4;
  const height = yBandScale.step() - 4;
  // A narrow cell can't fit "No data" on one line.
  const lines = width < 48 ? ['No', 'data'] : ['No data'];
  return missing.map(({quarter, team}) => {
    const column = xScale(quarter);
    const row = yBandScale(team);
    if (column == null || row == null) {
      return null;
    }
    const x = column + (xScale.bandwidth() - width) / 2;
    const y = row + (yBandScale.bandwidth() - height) / 2;
    return (
      <g key={`${team}-${quarter}`}>
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          fill="none"
          stroke="var(--color-border-emphasized)"
          strokeDasharray="4 3"
        />
        <text
          dominantBaseline="central"
          textAnchor="middle"
          fontSize={11}
          fill="var(--color-text-secondary)">
          {lines.map((line, index) => (
            <tspan
              key={line}
              x={x + width / 2}
              y={y + height / 2 + (index - (lines.length - 1) / 2) * 13}>
              {line}
            </tspan>
          ))}
        </text>
      </g>
    );
  });
}

export default function HeatmapChart() {
  const {token} = useTheme();
  const colorRange = useMemo(
    // Cold / Warm stops: blue for fewer people, neutral for no change, red for more.
    () => [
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
    ],
    [token],
  );
  // A new series array reruns the chart layout and rebuilds every cell.
  const series = useMemo(
    () => [
      heatmapGL({
        xKey: 'quarter',
        yKey: 'team',
        valueKey: 'people',
        colorRange,
        domain,
      }),
    ],
    [colorRange],
  );

  return (
    <VStack gap={3}>
      <Chart
        title="Headcount change by team"
        subtitle="People who joined minus people who left · Each quarter, Q1 to Q4"
        data={data}
        xKey="quarter"
        height={260}
        margin={margin}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" />
          </>
        }
        series={series}>
        <NoDataCells />
      </Chart>
      <VStack gap={1}>
        <Text type="supporting" weight="semibold">
          Change in people
        </Text>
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
              {[-limit, 0, limit].map(people => (
                <Text key={people} type="supporting">
                  {formatChange(people)}
                </Text>
              ))}
            </HStack>
          </VStack>
        </div>
      </VStack>
      <details>
        <summary>View exact changes</summary>
        <table>
          <caption>Headcount change by team, in people</caption>
          <thead>
            <tr>
              <th scope="col">Team</th>
              {quarters.map(quarter => (
                <th key={quarter} scope="col">
                  {quarter}
                  <VisuallyHidden>, change in people</VisuallyHidden>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({team, change}) => (
              <tr key={team}>
                <th scope="row">{team}</th>
                {change.map((people, index) => (
                  <td key={quarters[index]}>
                    {people == null ? (
                      'No data'
                    ) : (
                      <bdi dir="ltr">{formatChange(people)}</bdi>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </VStack>
  );
}

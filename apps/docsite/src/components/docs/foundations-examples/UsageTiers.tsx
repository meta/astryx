// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {
  Bar,
  BarChart,
  Rectangle,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';

// Percentages are estimated from the widths in the reference illustration.
const ageGroups = [
  {range: '18–24', percent: 5, color: dataVars['--color-data-blue-1']},
  {range: '25–34', percent: 21, color: dataVars['--color-data-blue-2']},
  {range: '35–44', percent: 48, color: dataVars['--color-data-blue-3']},
  {range: '45–54', percent: 21, color: dataVars['--color-data-blue-4']},
  {range: '55–64', percent: 5, color: dataVars['--color-data-blue-5']},
];

const data = [
  {
    group: 'People by age group',
    ...Object.fromEntries(
      ageGroups.map(({range, percent}) => [range, percent]),
    ),
  },
];

export default function AgeDistribution() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Heading level={3}>People by age group</Heading>
      <div aria-hidden="true" style={{width: '100%', minWidth: 0}}>
        <ResponsiveContainer width="100%" height={40}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{top: 0, right: 0, bottom: 0, left: 0}}
            accessibilityLayer={false}>
            <XAxis type="number" domain={[0, 100]} hide />
            <YAxis type="category" dataKey="group" hide />
            {ageGroups.map(({range, color}, index) => {
              const first = index === 0;
              const last = index === ageGroups.length - 1;
              return (
                <Bar
                  key={range}
                  dataKey={range}
                  stackId="ages"
                  fill={color}
                  barSize={40}
                  isAnimationActive={false}
                  shape={({x = 0, y = 0, width = 0, height = 0}) => (
                    <Rectangle
                      x={x + (first ? 0 : 1)}
                      y={y}
                      width={Math.max(0, width - (first || last ? 1 : 2))}
                      height={height}
                      fill={color}
                      radius={first ? [6, 0, 0, 6] : last ? [0, 6, 6, 0] : 0}
                    />
                  )}
                />
              );
            })}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul
        aria-label="Approximate percentages by age group"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 16px',
          listStyle: 'none',
          margin: 0,
          padding: 0,
        }}>
        {ageGroups.map(({range, percent, color}) => (
          <li key={range}>
            <HStack gap={1} vAlign="center">
              <span
                aria-hidden="true"
                style={{width: 12, height: 12, backgroundColor: color}}
              />
              <Text type="supporting">
                {range} · {percent}%
              </Text>
            </HStack>
          </li>
        ))}
      </ul>
    </VStack>
  );
}

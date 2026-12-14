// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {ChartLegend} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';

const data = [
  {department: 'Sales', variance: -15_000},
  {department: 'Marketing', variance: 12_000},
  {department: 'R&D', variance: -8_000},
  {department: 'Operations', variance: 25_000},
  {department: 'HR', variance: 5_000},
];

const under = dataVars['--color-data-shamrock-4'];
const over = dataVars['--color-data-red-4'];
const neutral = dataVars['--color-data-neutral'];
const ticks = [-30_000, -15_000, 0, 15_000, 30_000];

function formatVariance(value: number) {
  if (value === 0) {
    return '$0';
  }
  const sign = value < 0 ? '−' : '+';
  return `${sign}$${Math.abs(value) / 1_000}k`;
}

export default function BudgetVariance() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Heading level={3}>Q3 budget variance by department</Heading>
      <div
        role="img"
        aria-label={`Q3 budget variance by department. $0 means on budget. ${data
          .map(
            ({department, variance}) =>
              `${department}: ${formatVariance(variance)}`,
          )
          .join('; ')}.`}
        style={{width: '100%', minWidth: 0}}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{top: 28, right: 14, bottom: 0, left: 0}}
            accessibilityLayer={false}>
            <XAxis
              type="number"
              domain={[-30_000, 30_000]}
              ticks={ticks}
              interval={0}
              tickFormatter={formatVariance}
              tick={{fill: colorVars['--color-text-secondary'], fontSize: 11}}
              tickLine={false}
              axisLine={{stroke: colorVars['--color-border-emphasized']}}
            />
            <YAxis
              type="category"
              dataKey="department"
              width={78}
              tick={{fill: colorVars['--color-text-secondary'], fontSize: 11}}
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine
              x={0}
              stroke={neutral}
              label={{
                value: '$0 variance',
                position: 'top',
                fill: colorVars['--color-text-secondary'],
                fontSize: 11,
              }}
            />
            <Bar
              dataKey="variance"
              barSize={22}
              isAnimationActive={false}
              radius={4}>
              {data.map(({department, variance}) => (
                <Cell key={department} fill={variance < 0 ? under : over} />
              ))}
              <LabelList
                dataKey="variance"
                position="right"
                formatter={value => formatVariance(Number(value))}
                fill={colorVars['--color-text-primary']}
                fontSize={11}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartLegend
        items={[
          {label: 'Under budget', color: under, type: 'bar'},
          {label: 'Over budget', color: over, type: 'bar'},
        ]}
      />
    </VStack>
  );
}

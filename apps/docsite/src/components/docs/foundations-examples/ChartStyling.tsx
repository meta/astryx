// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {
  Chart,
  ChartAxis,
  ChartGrid,
  line,
  referenceLine,
} from '@astryxdesign/charts';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {
  colorVars,
  radiusVars,
  shadowVars,
} from '@astryxdesign/core/theme/tokens.stylex';

const styles = stylex.create({
  tooltip: {
    backgroundColor: colorVars['--color-background-surface'],
    borderWidth: 'var(--border-width)',
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    borderRadius: radiusVars['--radius-container'],
    boxShadow: shadowVars['--shadow-med'],
  },
});

// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.
const data = [
  {quarter: 'Q1', share: 11.7},
  {quarter: 'Q2', share: 16},
  {quarter: 'Q3', share: 14.5},
  {quarter: 'Q4', share: 14.7},
];
const target = 12;

export default function ChartStyling() {
  return (
    <VStack width="min(560px, calc(100vw - 72px))">
      <Card padding={4}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={3}>U.S. retail sales: percent sold online</Heading>
            <Text color="secondary">
              2020 · Percentage of total retail sales
            </Text>
          </VStack>
          <Chart
            data={data}
            xKey="quarter"
            yDomain={[0, 20]}
            height={235}
            margin={{left: 56}}
            grid={<ChartGrid horizontal />}
            axes={
              <>
                <ChartAxis position="bottom" />
                <ChartAxis position="left" formatTick={value => `${value}%`} />
              </>
            }
            legend
            tooltip={{
              render: (quarter, values) => (
                <Card padding={3} xstyle={styles.tooltip}>
                  <VStack gap={2}>
                    <Text weight="semibold">{String(quarter)} 2020</Text>
                    {values.map(({label, formattedValue}) => (
                      <HStack key={label} gap={3} justify="between">
                        <Text color="secondary">{label}</Text>
                        <Text weight="semibold">{formattedValue}</Text>
                      </HStack>
                    ))}
                  </VStack>
                </Card>
              ),
            }}
            series={[
              line('share', {
                label: 'Percent sold online',
                color: dataVars['--color-data-categorical-blue'],
                dots: true,
                formatValue: value => `${Number(value).toFixed(1)}%`,
              }),
              referenceLine({
                y: target,
                label: 'Example target: 12%',
                color: dataVars['--color-data-purple-3'],
                strokeDasharray: '6 3',
              }),
            ]}
          />
        </VStack>
      </Card>
    </VStack>
  );
}

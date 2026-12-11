// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.
const data = [
  {quarter: '2019 Q1', share: 9.9},
  {quarter: '2019 Q2', share: 10.1},
  {quarter: '2019 Q3', share: 10.6},
  {quarter: '2019 Q4', share: 10.9},
  {quarter: '2020 Q1', share: 11.7},
  {quarter: '2020 Q2', share: 16.0},
  {quarter: '2020 Q3', share: 14.5},
  {quarter: '2020 Q4', share: 14.7},
];

const ranges = [
  {upper: 10, label: 'Under 10%', color: dataVars['--color-data-blue-2']},
  {upper: 12, label: '10% to <12%', color: dataVars['--color-data-blue-3']},
  {upper: 15, label: '12% to <15%', color: dataVars['--color-data-blue-4']},
  {
    upper: Infinity,
    label: '15% or more',
    color: dataVars['--color-data-blue-5'],
  },
];

export default function OnlineRetailShare() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Chart
        aria-label="Online share of U.S. retail sales by quarter, 2019–2020"
        data={data}
        xKey="quarter"
        yDomain={[0, 20]}
        height={240}
        margin={{left: 64}}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="bottom" />
            <ChartAxis position="left" formatTick={value => `${value}%`} />
          </>
        }
        tooltip
        series={[
          bar('share', {
            label: 'Share of retail sales online',
            formatValue: value => `${Number(value).toFixed(1)}%`,
            color: row =>
              ranges.find(range => Number(row.share) < range.upper)?.color ??
              ranges[0].color,
          }),
        ]}
      />
      <div
        style={{display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 8}}>
        {ranges.map(({label, color}) => (
          <HStack key={label} gap={1} vAlign="center">
            <span
              aria-hidden="true"
              style={{width: 12, height: 12, backgroundColor: color}}
            />
            <Text type="supporting">{label}</Text>
          </HStack>
        ))}
      </div>
    </VStack>
  );
}

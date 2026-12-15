// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  ChartSwatch,
  bar,
  useChartColors,
} from '@astryxdesign/charts';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import * as stylex from '@stylexjs/stylex';

const styles = stylex.create({
  swatch: {
    position: 'relative',
    '::after': {
      content: '""',
      position: 'absolute',
      insetBlock: 0,
      insetInline: 1,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: 'var(--color-text-primary)',
      borderRadius: 2,
    },
  },
});

const data = [
  {
    product: 'Sneakers',
    previous: 73,
    current: 94,
  },
  {
    product: 'Jackets',
    previous: 73,
    current: 81,
  },
  {
    product: 'Bags',
    previous: 55,
    current: 63,
  },
];

// A theme text-color outline keeps the bar edges and stack divisions visible
// without replacing the fill colors used to identify each series.
function outlinedBar(...args: Parameters<typeof bar>) {
  const mark = bar(...args);
  const renderBar = mark.render;
  mark.render = (points, context) => (
    <g stroke="var(--color-text-primary)" strokeWidth={1.5}>
      {renderBar(points, context)}
    </g>
  );
  return mark;
}

export default function GroupedBarChart() {
  const blues = useChartColors().sequential.blue(5);
  const items = [
    {key: 'previous', label: 'Last year', color: blues[3]},
    {key: 'current', label: 'This year', color: blues[1]},
  ];
  return (
    <VStack gap={4} width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders this year and last year"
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
        series={items.map(({key, ...item}) =>
          outlinedBar(key, {...item, group: 'years'}),
        )}
      />
      <HStack
        gap={4}
        vAlign="center"
        wrap="wrap"
        role="list"
        aria-label="Chart legend">
        {items.map(({key, label, color}) => (
          <HStack key={key} gap={2} vAlign="center" role="listitem">
            <div {...stylex.props(styles.swatch)}>
              <ChartSwatch color={color} />
            </div>
            <Text type="supporting">{label}</Text>
          </HStack>
        ))}
      </HStack>
    </VStack>
  );
}

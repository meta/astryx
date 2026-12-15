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
    online: 64,
    store: 30,
  },
  {
    product: 'Jackets',
    online: 47,
    store: 34,
  },
  {
    product: 'Bags',
    online: 36,
    store: 27,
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

export default function StackedBarChart() {
  const blues = useChartColors().sequential.blue(5);
  const items = [
    {key: 'online', label: 'Online', color: blues[1]},
    {key: 'store', label: 'In store', color: blues[3]},
  ];
  return (
    <VStack gap={4} width="min(540px, calc(100vw - 88px))">
      <Chart
        title="Orders by product and channel"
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
          outlinedBar(key, {...item, stack: 'orders'}),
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

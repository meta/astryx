// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Pairs the numbered anatomy key with a real chart and its details.
 * @input Illustrative weekly orders and a reference target.
 * @output A chart with anchored callouts and an accessible detail trigger.
 * @position Live example in the Data visualization anatomy guide.
 */

import * as stylex from '@stylexjs/stylex';
import {
  Chart,
  ChartAxis,
  ChartGrid,
  ChartLegend,
  bar,
  line,
  referenceLine,
  useChart,
  useChartColors,
} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {colorVars} from '@astryxdesign/core/theme/tokens.stylex';

const title = 'Weekly orders by sales channel';
const subtitle = 'June 1–28 · Weekly target: 80 orders per channel';
const data = [
  {week: 'Jun 1', online: 35, store: 23},
  {week: 'Jun 8', online: 47, store: 39},
  {week: 'Jun 15', online: 66, store: 45},
  {week: 'Jun 22', online: 71, store: 59},
];
const detailIndex = 2;
const target = 80;
const styles = stylex.create({
  overlay: {pointerEvents: 'none'},
  leader: {stroke: colorVars['--color-text-accent'], strokeWidth: 1},
  pin: {fill: colorVars['--color-text-accent']},
  badge: {
    fill: colorVars['--color-background-surface'],
    stroke: colorVars['--color-text-accent'],
    strokeWidth: 1.5,
  },
  digit: {
    fill: colorVars['--color-text-accent'],
    fontSize: 12,
    fontWeight: 600,
    textAnchor: 'middle',
  },
});

function NumberMark({number}: {number: number}) {
  return (
    <>
      <circle r={10} {...stylex.props(styles.badge)} />
      <text y={4} {...stylex.props(styles.digit)}>
        {number}
      </text>
    </>
  );
}

function LabelMark({number}: {number: number}) {
  return (
    <svg aria-hidden="true" width={24} height={24} viewBox="-12 -12 24 24">
      <NumberMark number={number} />
    </svg>
  );
}

function PlotCallouts() {
  const {width, height, xScale, yScale} = useChart();
  if (width < 100 || !('bandwidth' in xScale)) {
    return null;
  }
  const center = (week: string) => (xScale(week) ?? 0) + xScale.bandwidth() / 2;
  const detail = {
    px: center(data[detailIndex].week),
    py: yScale(data[detailIndex].store),
  };
  const mark = {px: center(data[1].week), py: yScale(data[1].online)};
  const gridX = Math.max(10, width * 0.1);
  const targetX = Math.max(36, width * 0.32);
  const callouts = [
    {number: 3, x: 19, y: height - 20, px: 0, py: height},
    {number: 4, x: gridX, y: yScale(60) - 23, px: gridX, py: yScale(60)},
    {
      number: 6,
      x: detail.px + 24,
      y: detail.py + 23,
      px: detail.px,
      py: detail.py,
    },
    {
      number: 7,
      x: targetX,
      y: yScale(target) - 23,
      px: targetX,
      py: yScale(target),
    },
    {number: 8, x: mark.px - 19, y: mark.py + 27, px: mark.px, py: mark.py + 8},
  ];
  return (
    <g aria-hidden="true" {...stylex.props(styles.overlay)}>
      {callouts.map(({number, x, y, px, py}) => (
        <g key={number}>
          <line
            x1={x}
            y1={y}
            x2={px}
            y2={py}
            {...stylex.props(styles.leader)}
          />
          <circle cx={px} cy={py} r={2} {...stylex.props(styles.pin)} />
          <g transform={`translate(${x},${y})`}>
            <NumberMark number={number} />
          </g>
        </g>
      ))}
    </g>
  );
}

export default function ChartAnatomy() {
  const colors = useChartColors();
  const [onlineColor, storeColor] = colors.categorical(2);
  const detail = data[detailIndex];

  return (
    <VStack gap={3} width="min(540px, calc(100vw - 88px))">
      <VStack gap={1}>
        <HStack gap={2} vAlign="center">
          <LabelMark number={1} />
          <Text type="body" weight="semibold">
            {title}
          </Text>
        </HStack>
        <HStack gap={2} vAlign="center">
          <LabelMark number={2} />
          <Text type="supporting">{subtitle}</Text>
        </HStack>
      </VStack>
      <Chart
        aria-label={`${title}. ${subtitle}`}
        data={data}
        xKey="week"
        height={220}
        yDomain={[0, 100]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" tickCount={5} />
            <ChartAxis position="bottom" />
          </>
        }
        series={[
          bar('online', {label: 'Online', color: onlineColor}),
          line('store', {label: 'In-store', color: storeColor, dots: true}),
          referenceLine({
            y: target,
            label: 'Target: 80 orders',
            color: colors.semantic.neutral,
            strokeDasharray: '4 4',
          }),
        ]}>
        <PlotCallouts />
      </Chart>
      <HStack gap={3} wrap="wrap" vAlign="center" justify="between">
        <HStack gap={2} vAlign="center">
          <LabelMark number={5} />
          <ChartLegend
            items={[
              {label: 'Online', color: onlineColor, type: 'bar'},
              {label: 'In-store', color: storeColor, type: 'line'},
            ]}
          />
        </HStack>
        <HoverCard
          touchTrigger="tap"
          content={
            <VStack gap={1}>
              <HStack gap={2} vAlign="center">
                <LabelMark number={6} />
                <Text weight="semibold">Week of June 15</Text>
              </HStack>
              <Text>Online: {detail.online} orders</Text>
              <Text>In-store: {detail.store} orders</Text>
            </VStack>
          }>
          <Button label="June 15 details" size="sm" variant="ghost" />
        </HoverCard>
      </HStack>
    </VStack>
  );
}

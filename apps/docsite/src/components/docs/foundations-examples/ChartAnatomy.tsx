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
  ChartSwatch,
  line,
  referenceLine,
  useChart,
  useChartColors,
} from '@astryxdesign/charts';
import {useState} from 'react';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {colorVars, focusVars} from '@astryxdesign/core/theme/tokens.stylex';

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
const plotHeight = 238;
const margin = {left: 64, right: 42, top: 20, bottom: 32};
const leaderGap = 6;
const styles = stylex.create({
  plot: {position: 'relative', width: '100%'},
  hitTargets: {
    position: 'absolute',
    left: margin.left,
    right: margin.right,
    top: margin.top,
    bottom: margin.bottom,
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    direction: 'ltr',
  },
  week: {
    appearance: 'none',
    position: 'relative',
    cursor: 'crosshair',
    borderWidth: 0,
    backgroundColor: 'transparent',
    padding: 0,
    outlineOffset: -2,
    outlineColor: focusVars['--focus-outline-color'],
    outlineStyle: {
      default: 'none',
      ':focus-visible': focusVars['--focus-outline-style'],
    },
    outlineWidth: {
      default: 0,
      ':focus-visible': focusVars['--focus-outline-width'],
    },
  },
  cursor: {stroke: colorVars['--color-text-secondary'], strokeWidth: 1},
  overlay: {pointerEvents: 'none'},
  leader: {stroke: colorVars['--color-error'], strokeWidth: 2},
  badge: {fill: colorVars['--color-error']},
  digit: {
    fill: colorVars['--color-on-error'],
    fontSize: 12,
    fontWeight: 600,
    textAnchor: 'middle',
  },
});

function NumberMark({number}: {number: number}) {
  return (
    <>
      <circle r={11} {...stylex.props(styles.badge)} />
      <text y={4} {...stylex.props(styles.digit)}>
        {number}
      </text>
    </>
  );
}

function LabelMark({number}: {number: number}) {
  return (
    <svg aria-hidden="true" width={36} height={24} viewBox="-12 -12 36 24">
      <line x1={0} x2={24} y1={0} y2={0} {...stylex.props(styles.leader)} />
      <NumberMark number={number} />
    </svg>
  );
}

function PlotCallouts({activeWeek}: {activeWeek: string | null}) {
  const {width, height, xScale, yScale} = useChart();
  if (width < 100 || !('bandwidth' in xScale)) {
    return null;
  }
  const center = (week: string) => (xScale(week) ?? 0) + xScale.bandwidth() / 2;
  const detail = {
    px: center(data[detailIndex].week),
    py: yScale(data[detailIndex].store),
  };
  const activeX = activeWeek === null ? null : center(activeWeek);
  const markX = center(data[0].week);
  const markY = yScale(data[0].online);
  const right = width + 22;
  const callouts = [
    {number: 3, x: right, y: height, targetX: width, gap: leaderGap},
    {number: 4, x: right, y: yScale(60), targetX: width, gap: leaderGap},
    {number: 6, x: right, y: detail.py, targetX: detail.px, gap: leaderGap + 3},
    {number: 7, x: right, y: yScale(target), targetX: width, gap: leaderGap},
    {number: 8, x: -47, y: markY, targetX: markX, gap: leaderGap},
  ];
  return (
    <g aria-hidden="true" {...stylex.props(styles.overlay)}>
      {activeX !== null && (
        <line
          x1={activeX}
          x2={activeX}
          y1={0}
          y2={height}
          strokeDasharray="3 3"
          {...stylex.props(styles.cursor)}
        />
      )}
      {callouts.map(({number, x, y, targetX, gap}) => (
        <g key={number}>
          <line
            x1={x}
            y1={y}
            x2={targetX + Math.sign(x - targetX) * gap}
            y2={y}
            {...stylex.props(styles.leader)}
          />
          <g transform={`translate(${x},${y})`}>
            <NumberMark number={number} />
          </g>
        </g>
      ))}
    </g>
  );
}

function WeekDetails({
  row,
  onlineColor,
  storeColor,
  onOpenChange,
}: {
  row: (typeof data)[number];
  onlineColor: string;
  storeColor: string;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <HoverCard
      touchTrigger="tap"
      placement="above"
      delay={0}
      onOpenChange={onOpenChange}
      content={
        <VStack gap={2}>
          <HStack gap={2} vAlign="center">
            <LabelMark number={6} />
            <Text weight="semibold">Week of {row.week}</Text>
          </HStack>
          <HStack gap={2} vAlign="center">
            <ChartSwatch color={onlineColor} variant="line" />
            <Text>Online: {row.online} orders</Text>
          </HStack>
          <HStack gap={2} vAlign="center">
            <ChartSwatch color={storeColor} variant="line" />
            <Text>In-store: {row.store} orders</Text>
          </HStack>
        </VStack>
      }>
      <button
        type="button"
        aria-label={`Week of ${row.week} order details`}
        {...stylex.props(styles.week)}
      />
    </HoverCard>
  );
}

export default function ChartAnatomy() {
  const [activeWeek, setActiveWeek] = useState<string | null>(null);
  const colors = useChartColors();
  const [onlineColor, storeColor] = colors.categorical(2);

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
      <div {...stylex.props(styles.plot)}>
        <Chart
          aria-label={`${title}. ${subtitle}`}
          data={data}
          xKey="week"
          height={plotHeight}
          margin={margin}
          yDomain={[0, 100]}
          grid={<ChartGrid horizontal />}
          axes={
            <>
              <ChartAxis position="left" tickCount={5} />
              <ChartAxis position="bottom" />
            </>
          }
          series={[
            line('online', {label: 'Online', color: onlineColor}),
            line('store', {label: 'In-store', color: storeColor, dots: true}),
            referenceLine({
              y: target,
              label: 'Target: 80 orders',
              color: colors.semantic.neutral,
              strokeDasharray: '4 4',
            }),
          ]}>
          <PlotCallouts activeWeek={activeWeek} />
        </Chart>
        <div {...stylex.props(styles.hitTargets)}>
          {data.map(row => (
            <WeekDetails
              key={row.week}
              row={row}
              onlineColor={onlineColor}
              storeColor={storeColor}
              onOpenChange={open =>
                setActiveWeek(current =>
                  open ? row.week : current === row.week ? null : current,
                )
              }
            />
          ))}
        </div>
      </div>
      <HStack gap={2} vAlign="center">
        <LabelMark number={5} />
        <ChartLegend
          items={[
            {label: 'Online', color: onlineColor, type: 'line'},
            {label: 'In-store', color: storeColor, type: 'line'},
          ]}
        />
      </HStack>
    </VStack>
  );
}

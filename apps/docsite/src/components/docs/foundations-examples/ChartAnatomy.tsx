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
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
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
const calloutOutset = 12;
const margin = {
  left: 64 + calloutOutset,
  right: 42 + calloutOutset,
  top: 20,
  bottom: 32,
};
const leaderGap = 6;
const styles = stylex.create({
  plot: {
    position: 'relative',
    width: `calc(100% + ${2 * calloutOutset}px)`,
    marginInline: -calloutOutset,
  },
  hitTargets: {
    position: 'absolute',
    left: margin.left,
    right: margin.right,
    top: margin.top,
    bottom: 0,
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
  detailSpace: {minBlockSize: '100px'},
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
  const activeX = activeWeek === null ? null : center(activeWeek);
  const markX = center(data[0].week);
  const markY = yScale(data[0].online);
  const left = -47 - calloutOutset;
  const right = width + 22 + calloutOutset;
  const callouts = [
    {number: 3, x: right, y: height, targetX: width, gap: leaderGap},
    {number: 4, x: right, y: yScale(60), targetX: width, gap: leaderGap},
    // Point at the top of the crosshair to keep the leader out of the plot.
    ...(activeX === null
      ? []
      : [{number: 6, x: right, y: -8, targetX: activeX, gap: 0}]),
    {number: 7, x: right, y: yScale(target), targetX: width, gap: leaderGap},
    {number: 8, x: left, y: markY, targetX: markX, gap: leaderGap + 3},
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
  active,
  onActivate,
  onDismiss,
}: {
  row: (typeof data)[number];
  onlineColor: string;
  storeColor: string;
  active: boolean;
  onActivate: () => void;
  onDismiss: () => void;
}) {
  return (
    <HoverCard
      touchTrigger="none"
      focusTrigger="never"
      placement="below"
      isOpen={active}
      onOpenChange={open => {
        if (active && !open) {
          onDismiss();
        }
      }}
      content={
        <VStack gap={2}>
          <Text weight="semibold">Week of {row.week}</Text>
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
        onMouseEnter={onActivate}
        onFocus={onActivate}
        onClick={onActivate}
        aria-label={`Week of ${row.week} order details`}
        {...stylex.props(styles.week)}
      />
    </HoverCard>
  );
}

export default function ChartAnatomy() {
  const [activeWeek, setActiveWeek] = useState<string | null>(
    data[detailIndex].week,
  );
  const [onlineColor, storeColor] = useChartColors().categorical(2);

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
            line('online', {label: 'Online', color: onlineColor, dots: true}),
            line('store', {label: 'In-store', color: storeColor, dots: true}),
            referenceLine({
              y: target,
              label: 'Target: 80 orders',
              color: dataVars['--color-data-neutral'],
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
              active={activeWeek === row.week}
              onActivate={() => setActiveWeek(row.week)}
              onDismiss={() =>
                setActiveWeek(current =>
                  current === row.week ? null : current,
                )
              }
            />
          ))}
        </div>
      </div>
      <div aria-hidden="true" {...stylex.props(styles.detailSpace)} />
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

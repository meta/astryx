// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import * as stylex from '@stylexjs/stylex';
import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartLegend,
  ChartSwatch,
  useChartColors,
} from '@astryxdesign/charts';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {focusVars} from '@astryxdesign/core/theme/tokens.stylex';

const data = [
  {day: 'Mon', name: 'Monday', online: 42, store: 30},
  {day: 'Tue', name: 'Tuesday', online: 58, store: 34},
  {day: 'Wed', name: 'Wednesday', online: 64, store: 41},
];

const height = 200;
const margin = {top: 24, right: 24, bottom: 32, left: 48};

const styles = stylex.create({
  plotContainer: {position: 'relative', width: '100%'},
  dayBands: {
    position: 'absolute',
    left: margin.left,
    right: margin.right,
    bottom: margin.bottom,
    height: height - margin.top - margin.bottom,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    // Chart draws its x-axis from left to right, including on RTL pages.
    direction: 'ltr',
  },
  day: {
    appearance: 'none',
    borderWidth: 0,
    padding: 0,
    minWidth: 0,
    backgroundColor: {
      default: 'transparent',
      ':hover': 'color-mix(in srgb, currentColor 8%, transparent)',
    },
    outlineWidth: {
      default: 0,
      ':focus-visible': focusVars['--focus-outline-width'],
    },
    outlineStyle: {
      default: 'none',
      ':focus-visible': focusVars['--focus-outline-style'],
    },
    outlineColor: focusVars['--focus-outline-color'],
    outlineOffset: -2,
  },
});

export default function InspectOrders() {
  const [onlineColor, storeColor] = useChartColors().categorical(2);

  return (
    <VStack gap={3} width="min(540px, calc(100vw - 80px))">
      <div {...stylex.props(styles.plotContainer)}>
        <Chart
          title="Orders by sales channel"
          subtitle="Sample order counts"
          data={data}
          xKey="day"
          height={height}
          margin={margin}
          yDomain={[0, 80]}
          grid={<ChartGrid horizontal />}
          axes={
            <>
              <ChartAxis position="left" />
              <ChartAxis position="bottom" />
            </>
          }
          series={[
            bar('online', {
              group: 'channels',
              label: 'Online',
              color: onlineColor,
            }),
            bar('store', {
              group: 'channels',
              label: 'In-store',
              color: storeColor,
            }),
          ]}
        />
        <div {...stylex.props(styles.dayBands)}>
          {data.map(row => (
            <HoverCard
              key={row.day}
              placement="above"
              touchTrigger="tap"
              content={
                <VStack gap={2}>
                  <Text weight="semibold">{row.name} · Orders</Text>
                  <HStack gap={2} vAlign="center">
                    <ChartSwatch color={onlineColor} />
                    <Text>Online: {row.online}</Text>
                  </HStack>
                  <HStack gap={2} vAlign="center">
                    <ChartSwatch color={storeColor} />
                    <Text>In-store: {row.store}</Text>
                  </HStack>
                </VStack>
              }>
              <button
                type="button"
                aria-label={`${row.name} orders`}
                {...stylex.props(styles.day)}
              />
            </HoverCard>
          ))}
        </div>
      </div>
      <ChartLegend
        items={[
          {label: 'Online', color: onlineColor, type: 'bar'},
          {label: 'In-store', color: storeColor, type: 'bar'},
        ]}
      />
    </VStack>
  );
}

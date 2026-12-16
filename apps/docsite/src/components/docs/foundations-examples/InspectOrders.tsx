// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

const data = [
  {day: 'Mon', name: 'Monday', online: 42, store: 30},
  {day: 'Tue', name: 'Tuesday', online: 58, store: 34},
  {day: 'Wed', name: 'Wednesday', online: 64, store: 41},
];

const series = [
  bar('online', {label: 'Online', group: 'channels'}),
  bar('store', {label: 'In-store', group: 'channels'}),
];

export default function InspectOrders() {
  return (
    <VStack gap={3}>
      <Chart
        title="Orders by sales channel"
        subtitle="Sample order counts"
        data={data}
        xKey="day"
        height={200}
        yDomain={[0, 80]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={series}
        legend
        tooltip
      />
      <HStack gap={2} wrap="wrap" role="group" aria-label="Daily order details">
        {data.map(({day, name, online, store}) => (
          <HoverCard
            key={day}
            touchTrigger="tap"
            content={
              <VStack gap={1}>
                <Text weight="semibold">{name} · Orders</Text>
                <Text>Online: {online}</Text>
                <Text>In-store: {store}</Text>
              </VStack>
            }>
            <Button label={name} size="sm" variant="ghost" />
          </HoverCard>
        ))}
      </HStack>
    </VStack>
  );
}

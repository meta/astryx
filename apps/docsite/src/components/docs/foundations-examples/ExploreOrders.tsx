// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartSwatch,
  useChartColors,
  type SeriesDef,
} from '@astryxdesign/charts';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';

// Shared chart

type OrderRow = {period: string; online: number; store: number};

function OrdersChart({
  data,
  title = 'Weekly orders',
  subtitle,
  max = 200,
  series = [
    bar('online', {label: 'Online', group: 'channels'}),
    bar('store', {label: 'In-store', group: 'channels'}),
  ],
  legend = true,
}: {
  data: OrderRow[];
  title?: string;
  subtitle?: string;
  max?: number;
  series?: SeriesDef[];
  legend?: boolean;
}) {
  return (
    <Chart
      title={title}
      subtitle={subtitle}
      data={data}
      xKey="period"
      height={175}
      yDomain={[0, max]}
      grid={<ChartGrid horizontal />}
      axes={
        <>
          <ChartAxis position="left" />
          <ChartAxis position="bottom" />
        </>
      }
      series={series}
      legend={legend}
      tooltip
    />
  );
}

// Weekly sample data

const west = [
  {period: 'Jun 1–7', online: 148, store: 98},
  {period: 'Jun 8–14', online: 164, store: 107},
  {period: 'Jun 15–21', online: 189, store: 123},
];

// Selection

function SelectOrders() {
  const [week, setWeek] = useState('none');
  const selected = west.find(row => row.period === week);

  return (
    <VStack gap={3}>
      <Selector
        label="Week"
        options={[
          {value: 'none', label: 'No week selected'},
          ...west.map(({period}) => ({value: period, label: period})),
        ]}
        value={week}
        onChange={value => setWeek(value ?? 'none')}
      />
      <OrdersChart data={west} subtitle="West · Sample order counts" />
      <Text as="div" role="status" type="supporting">
        {selected &&
          `${selected.period}: ${selected.online + selected.store} orders.`}
      </Text>
    </VStack>
  );
}

// Filtering

const east = [
  {period: 'Jun 1–7', online: 106, store: 68},
  {period: 'Jun 8–14', online: 119, store: 77},
  {period: 'Jun 15–21', online: 142, store: 92},
];

function FilterOrders() {
  const [region, setRegion] = useState('West');

  return (
    <VStack gap={3}>
      <Selector
        label="Region"
        options={['West', 'East']}
        value={region}
        onChange={value => setRegion(value === 'East' ? 'East' : 'West')}
      />
      <OrdersChart
        data={region === 'West' ? west : east}
        subtitle={`${region} · Sample order counts`}
      />
    </VStack>
  );
}

// Drill-down

const dailyCounts = [
  [15, 21, 17, 24, 23, 27, 21],
  [22, 18, 26, 20, 25, 29, 24],
  [26, 28, 30, 22, 24, 31, 28],
];

function DrillIntoOrders() {
  const [week, setWeek] = useState('');
  const [daily, setDaily] = useState(false);
  const index = west.findIndex(row => row.period === week);
  const showDays = daily && index >= 0;
  const data = showDays
    ? dailyCounts[index].map((online, day) => ({
        period: `Jun ${index * 7 + day + 1}`,
        online,
        store: Math.round(online * 0.65),
      }))
    : west;

  return (
    <VStack gap={3}>
      <HStack gap={3} wrap="wrap">
        <Selector
          label="Week"
          placeholder="Select week"
          options={west.map(row => row.period)}
          value={week || undefined}
          onChange={value => setWeek(value ?? '')}
        />
        <Selector
          label="Time breakdown"
          options={[
            {value: 'weekly', label: 'Weekly'},
            {value: 'daily', label: 'Daily', disabled: index < 0},
          ]}
          value={showDays ? 'daily' : 'weekly'}
          onChange={value => setDaily(value === 'daily')}
        />
      </HStack>
      <OrdersChart
        title={showDays ? 'Daily orders' : 'Weekly orders'}
        subtitle={showDays ? `West · ${week}` : 'West · Sample order counts'}
        data={data}
        max={showDays ? 40 : 200}
      />
    </VStack>
  );
}

// Legend toggle

function ToggleOrderSeries() {
  const [online, setOnline] = useState(true);
  const [store, setStore] = useState(true);
  const [blue, orange] = useChartColors().categorical(2);
  const channels = [
    {
      key: 'online',
      label: 'Online',
      color: blue,
      shown: online,
      setShown: setOnline,
    },
    {
      key: 'store',
      label: 'In-store',
      color: orange,
      shown: store,
      setShown: setStore,
    },
  ];
  const series = channels
    .filter(channel => channel.shown)
    .map(({key, label, color}) => bar(key, {label, color, group: 'channels'}));

  return (
    <VStack gap={3}>
      <OrdersChart
        data={west}
        subtitle="West · Sample order counts"
        series={series}
        legend={false}
      />
      <HStack gap={3} wrap="wrap" role="group" aria-label="Sales channels">
        {channels.map(({key, label, color, shown, setShown}) => (
          <CheckboxInput
            key={key}
            label={label}
            labelIcon={<ChartSwatch color={color} />}
            size="sm"
            value={shown}
            onChange={setShown}
          />
        ))}
      </HStack>
      <Text as="div" role="status" type="supporting">
        {series.length === 0 ? 'No sales channels are shown.' : ''}
      </Text>
    </VStack>
  );
}

// Preview entry

export type ExploreOrdersLesson = 'selection' | 'filter' | 'drill' | 'legend';

const examples = {
  selection: SelectOrders,
  filter: FilterOrders,
  drill: DrillIntoOrders,
  legend: ToggleOrderSeries,
};

export default function ExploreOrders({
  lesson = 'selection',
}: {lesson?: ExploreOrdersLesson} = {}) {
  const Example = examples[lesson];
  return <Example />;
}

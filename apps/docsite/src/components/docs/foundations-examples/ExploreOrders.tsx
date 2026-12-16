// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState, type ReactNode} from 'react';
import {SlidersHorizontal} from 'lucide-react';
import {create} from '@stylexjs/stylex';
import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartSwatch,
  useChartColors,
  type SeriesDef,
} from '@astryxdesign/charts';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';

// Shared chart

type OrderRow = {period: string; online: number; store: number};

function OrdersChart({
  data,
  title,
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

// Filter header

function OrderFilters({
  title = 'Weekly orders',
  description,
  children,
}: {
  title?: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <VStack gap={1}>
      <HStack gap={3} wrap="wrap" justify="between" vAlign="center">
        <Text type="body" weight="semibold">
          {title}
        </Text>
        <Popover
          label="Chart filters"
          alignment="end"
          presentation="adaptive"
          width={240}
          content={<VStack gap={3}>{children}</VStack>}>
          <IconButton
            label="Filters"
            variant="ghost"
            size="sm"
            icon={<Icon icon={SlidersHorizontal} />}
          />
        </Popover>
      </HStack>
      <Text as="div" role="status" type="supporting">
        {description}
      </Text>
    </VStack>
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

  const description = selected
    ? `${selected.period}: ${selected.online + selected.store} orders. The chart still shows all three weeks.`
    : 'Choose a week to see its total for the West region without changing the chart.';

  return (
    <VStack gap={3}>
      <OrderFilters description={description}>
        <Selector
          label="Week"
          options={[
            {value: 'none', label: 'No week selected'},
            ...west.map(({period}) => ({value: period, label: period})),
          ]}
          value={week}
          onChange={value => setWeek(value ?? 'none')}
        />
      </OrderFilters>
      <OrdersChart data={west} />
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
      <OrderFilters description={`${region} · Sample order counts`}>
        <Selector
          label="Region"
          options={['West', 'East']}
          value={region}
          onChange={value => setRegion(value === 'East' ? 'East' : 'West')}
        />
      </OrderFilters>
      <OrdersChart data={region === 'West' ? west : east} />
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
      <OrderFilters
        title={showDays ? 'Daily orders' : 'Weekly orders'}
        description={
          showDays ? `West · ${week}` : 'West · Sample order counts'
        }>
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
      </OrderFilters>
      <OrdersChart data={data} max={showDays ? 40 : 200} />
    </VStack>
  );
}

// Legend toggle

const styles = create({
  legendButton: {gap: 0, paddingInline: spacingVars['--spacing-1']},
});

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
        title="Weekly orders"
        data={west}
        subtitle="West · Sample order counts"
        series={series}
        legend={false}
      />
      <HStack
        gap={1}
        wrap="wrap"
        vAlign="center"
        role="group"
        aria-label="Sales channels">
        {channels.map(({key, label, color, shown, setShown}) => (
          <ToggleButton
            key={key}
            label={label}
            icon={<ChartSwatch color={color} />}
            size="sm"
            isPressed={shown}
            onPressedChange={setShown}
            xstyle={styles.legendButton}>
            <Text type="supporting">{shown ? label : <s>{label}</s>}</Text>
          </ToggleButton>
        ))}
      </HStack>
      <VisuallyHidden role="status">
        {series.length === 0 ? 'No sales channels are shown.' : ''}
      </VisuallyHidden>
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

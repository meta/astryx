// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Demonstrates selection, filtering, drill-down, and series visibility.
 * @input Sample orders by week, day, region, and sales channel.
 * @output A chart and details for its active view.
 * @position Live example in the Layout & interactions guide.
 */

import {useId, useState} from 'react';
import {SlidersHorizontal} from 'lucide-react';
import * as stylex from '@stylexjs/stylex';
import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartSwatch,
  useChartColors,
} from '@astryxdesign/charts';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Popover} from '@astryxdesign/core/Popover';
import {Selector} from '@astryxdesign/core/Selector';
import {Table} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';

const weeks = ['Jun 1–7', 'Jun 8–14', 'Jun 15–21'];
const regions = {
  West: [
    [15, 21, 17, 24, 23, 27, 21],
    [22, 18, 26, 20, 25, 29, 24],
    [26, 28, 30, 22, 24, 31, 28],
  ],
  East: [
    [11, 14, 13, 17, 16, 20, 15],
    [15, 17, 14, 18, 16, 22, 17],
    [18, 21, 19, 17, 22, 25, 20],
  ],
};
type Region = keyof typeof regions;

const countColumns = [
  {key: 'period', header: 'Period'},
  {key: 'online', header: 'Online'},
  {key: 'store', header: 'In-store'},
];

const styles = stylex.create({
  legendButton: {gap: 0, paddingInline: spacingVars['--spacing-1']},
});

function LegendToggle({
  label,
  color,
  shown,
  onToggle,
}: {
  label: string;
  color: string;
  shown: boolean;
  onToggle: (shown: boolean) => void;
}) {
  return (
    <ToggleButton
      label={label}
      isPressed={shown}
      onPressedChange={onToggle}
      size="sm"
      icon={<ChartSwatch color={color} />}
      xstyle={styles.legendButton}>
      <Text type="supporting" color={shown ? 'inherit' : 'disabled'}>
        {label}
      </Text>
    </ToggleButton>
  );
}

function sum(
  rows: {online: number; store: number}[],
  showOnline: boolean,
  showStore: boolean,
) {
  return rows.reduce(
    (total, row) =>
      total + (showOnline ? row.online : 0) + (showStore ? row.store : 0),
    0,
  );
}

type Lesson = 'selection' | 'filter' | 'drill' | 'legend';

export default function ExploreOrders({
  lesson = 'selection',
}: {lesson?: Lesson} = {}) {
  const titleId = useId();
  const [onlineColor, storeColor] = useChartColors().categorical(2);
  const [region, setRegion] = useState<Region>('West');
  const [week, setWeek] = useState<number | null>(null);
  const [daily, setDaily] = useState(false);
  const [showOnline, setShowOnline] = useState(true);
  const [showStore, setShowStore] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  const dailyRows = regions[region].map((counts, index) =>
    counts.map((online, day) => ({
      period: `Jun ${1 + index * 7 + day}`,
      online,
      store: Math.round(online * 0.65),
    })),
  );
  const weeklyRows = dailyRows.map((rows, index) => ({
    period: weeks[index],
    online: rows.reduce((total, row) => total + row.online, 0),
    store: rows.reduce((total, row) => total + row.store, 0),
  }));
  const selectedWeek = week === null ? null : weeklyRows[week];
  const isDaily = daily && week !== null;
  const rows = daily && week !== null ? dailyRows[week] : weeklyRows;
  const context =
    isDaily && selectedWeek ? `${region} · ${selectedWeek.period}` : region;
  const title = isDaily ? 'Daily orders' : 'Weekly orders';
  const subtitle = `${context} · Sample order counts`;
  const isDrill = lesson === 'drill';
  const hasFilters = lesson !== 'legend';
  return (
    <VStack
      gap={3}
      width="min(520px, calc(100vw - 88px))"
      role={hasFilters ? 'group' : undefined}
      aria-labelledby={hasFilters ? titleId : undefined}>
      {hasFilters && (
        <VStack gap={1}>
          <HStack gap={3} wrap="wrap" justify="between" vAlign="center">
            <Text id={titleId} type="body" weight="semibold" role="status">
              {title}
            </Text>
            <Popover
              label="Chart filters"
              alignment="end"
              presentation="adaptive"
              width={240}
              content={
                <VStack gap={3}>
                  {lesson === 'filter' ? (
                    <Selector
                      label="Region"
                      options={['West', 'East']}
                      value={region}
                      onChange={value =>
                        setRegion(value === 'East' ? 'East' : 'West')
                      }
                    />
                  ) : (
                    <Selector
                      label="Week"
                      placeholder="Select week"
                      options={[
                        ...(lesson === 'selection'
                          ? [{label: 'No week selected', value: 'none'}]
                          : []),
                        ...weeks.map((label, index) => ({
                          label,
                          value: String(index),
                        })),
                      ]}
                      value={
                        week === null
                          ? lesson === 'selection'
                            ? 'none'
                            : undefined
                          : String(week)
                      }
                      onChange={value => {
                        const index = value === 'none' ? null : Number(value);
                        setWeek(index);
                        if (lesson === 'selection') {
                          const choice =
                            index === null ? null : weeklyRows[index];
                          setAnnouncement(
                            choice
                              ? `${choice.period.replace('Jun ', 'June ')} had ${sum([choice], showOnline, showStore)} orders in the ${region} region. The chart still shows all three weeks.`
                              : 'No week selected.',
                          );
                        }
                      }}
                    />
                  )}
                  {isDrill && (
                    <Selector
                      label="Time breakdown"
                      options={[
                        {value: 'weekly', label: 'Weekly'},
                        {
                          value: 'daily',
                          label: 'Daily',
                          disabled: week === null,
                        },
                      ]}
                      value={isDaily ? 'daily' : 'weekly'}
                      onChange={value => setDaily(value === 'daily')}
                    />
                  )}
                </VStack>
              }>
              <IconButton
                label="Filters"
                variant="ghost"
                size="sm"
                icon={<Icon icon={SlidersHorizontal} />}
              />
            </Popover>
          </HStack>
          {lesson === 'selection' ? (
            <Text as="div" type="supporting">
              {selectedWeek
                ? `${selectedWeek.period.replace('Jun ', 'June ')} had ${sum([selectedWeek], showOnline, showStore)} orders in the ${region} region. The chart still shows all three weeks.`
                : `Choose a week to see its total for the ${region} region without changing the chart.`}
            </Text>
          ) : (
            <Text type="supporting">{subtitle}</Text>
          )}
        </VStack>
      )}
      {lesson === 'selection' && (
        <VisuallyHidden role="status">{announcement}</VisuallyHidden>
      )}
      <Chart
        title={hasFilters ? undefined : title}
        subtitle={hasFilters ? undefined : subtitle}
        data={rows}
        xKey="period"
        height={175}
        margin={{left: 35, right: 12}}
        yDomain={isDaily ? [0, 40] : [0, 200]}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" tickCount={4} />
            <ChartAxis position="bottom" />
          </>
        }
        series={[
          ...(showOnline
            ? [
                bar('online', {
                  label: 'Online',
                  color: onlineColor,
                  group: lesson === 'legend' ? 'channels' : undefined,
                }),
              ]
            : []),
          ...(showStore
            ? [
                bar('store', {
                  label: 'In-store',
                  color: storeColor,
                  group: lesson === 'legend' ? 'channels' : undefined,
                }),
              ]
            : []),
        ]}
        legend={lesson !== 'legend'}
        tooltip
      />
      {lesson === 'legend' && (
        <HStack
          gap={1}
          wrap="wrap"
          vAlign="center"
          role="group"
          aria-label="Sales channels">
          <LegendToggle
            label="Online"
            color={onlineColor}
            shown={showOnline}
            onToggle={setShowOnline}
          />
          <LegendToggle
            label="In-store"
            color={storeColor}
            shown={showStore}
            onToggle={setShowStore}
          />
        </HStack>
      )}
      {lesson !== 'selection' && (
        <Text
          as="div"
          type="supporting"
          role={lesson === 'legend' ? 'status' : undefined}>
          {showOnline || showStore
            ? `${context} · ${sum(rows, showOnline, showStore)} orders across shown channels`
            : 'No sales channels are shown.'}
        </Text>
      )}
      {(showOnline || showStore) && (
        <Collapsible defaultIsOpen={false} trigger="View order counts">
          <Table
            aria-label={`Order counts · ${context}`}
            columns={countColumns.filter(
              ({key}) =>
                key === 'period' || (key === 'online' ? showOnline : showStore),
            )}
            data={rows}
            density="compact"
            idKey="period"
          />
        </Collapsible>
      )}
    </VStack>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Demonstrates selection, filtering, drill-down, and series visibility.
 * @input Sample orders by week, day, region, and sales channel.
 * @output A chart, selection details, and a matching data table.
 * @position Live example in the Layout & interactions guide.
 */

import {useState} from 'react';
import {
  bar,
  Chart,
  ChartAxis,
  ChartGrid,
  ChartSwatch,
} from '@astryxdesign/charts';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Table} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {Toolbar} from '@astryxdesign/core/Toolbar';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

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
const onlineColor = dataVars['--color-data-categorical-blue'];
const storeColor = dataVars['--color-data-categorical-orange'];

function sum(rows: {online: number; store: number}[], showStore: boolean) {
  return rows.reduce(
    (total, row) => total + row.online + (showStore ? row.store : 0),
    0,
  );
}

type Lesson = 'selection' | 'filter' | 'drill' | 'legend';

export default function ExploreOrders({
  lesson = 'selection',
}: {lesson?: Lesson} = {}) {
  const [region, setRegion] = useState<Region>('West');
  const [week, setWeek] = useState<number | null>(null);
  const [daily, setDaily] = useState(false);
  const [showStore, setShowStore] = useState(true);
  // The status region mounts empty, so a screen reader announces each change.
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
  const columns = [
    {key: 'period', header: isDaily ? 'Day' : 'Week'},
    {key: 'online', header: 'Online', align: 'end' as const},
    ...(showStore
      ? [{key: 'store', header: 'In-store', align: 'end' as const}]
      : []),
  ];

  return (
    <VStack gap={3} width="min(520px, calc(100vw - 88px))">
      {lesson !== 'legend' && (
        <Toolbar
          label="Chart controls"
          size="sm"
          gap={2}
          dividers={['bottom']}
          startContent={
            lesson === 'filter' ? (
              <Selector
                label="Region"
                isLabelHidden
                options={[
                  {value: 'West', label: 'Region: West'},
                  {value: 'East', label: 'Region: East'},
                ]}
                value={region}
                onChange={value =>
                  setRegion(value === 'East' ? 'East' : 'West')
                }
              />
            ) : (
              <Selector
                label="Week"
                isLabelHidden
                placeholder="Select week"
                options={weeks.map((label, index) => ({
                  label,
                  value: String(index),
                }))}
                value={week === null ? undefined : String(week)}
                onChange={value => {
                  const index = Number(value);
                  setWeek(index);
                  setDaily(false);
                  setAnnouncement(
                    `Selected: ${weeklyRows[index].period} · ${sum([weeklyRows[index]], showStore)} orders`,
                  );
                }}
              />
            )
          }
          endContent={
            lesson === 'drill' ? (
              <Button
                label={isDaily ? 'Back to weeks' : 'View daily'}
                variant="secondary"
                aria-disabled={week === null}
                onClick={() => {
                  if (week !== null) {
                    setDaily(!daily);
                  }
                }}
              />
            ) : lesson === 'selection' ? (
              <Button
                label="Clear selection"
                variant="ghost"
                aria-disabled={week === null}
                onClick={() => {
                  setWeek(null);
                  setAnnouncement('No week selected.');
                }}
              />
            ) : undefined
          }
        />
      )}
      {lesson === 'selection' && (
        <Text as="div" type="supporting">
          {selectedWeek
            ? `Selected: ${selectedWeek.period} · ${sum([selectedWeek], showStore)} orders`
            : 'No week selected.'}
        </Text>
      )}
      <VisuallyHidden role="status">{announcement}</VisuallyHidden>
      <Chart
        title={isDaily ? 'Daily orders' : 'Weekly orders'}
        subtitle={`${context} · Sample order counts`}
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
          bar('online', {label: 'Online', color: onlineColor}),
          ...(showStore
            ? [bar('store', {label: 'In-store', color: storeColor})]
            : []),
        ]}
        legend={lesson !== 'legend'}
        tooltip
      />
      {lesson === 'legend' && (
        <HStack
          gap={4}
          wrap="wrap"
          vAlign="center"
          role="group"
          aria-label="Sales channels">
          <HStack gap={2} vAlign="center">
            <ChartSwatch color={onlineColor} />
            <Text type="supporting">Online</Text>
          </HStack>
          <HStack gap={2} vAlign="center">
            <ChartSwatch color={storeColor} />
            <label>
              <input
                type="checkbox"
                checked={showStore}
                onChange={event => setShowStore(event.target.checked)}
              />{' '}
              Show in-store orders
            </label>
          </HStack>
        </HStack>
      )}
      <Text as="div" type="supporting">
        {context} · {sum(rows, showStore)} orders across shown channels
      </Text>
      <details>
        <summary>View order counts</summary>
        <Table
          aria-label={`Order counts · ${context}`}
          density="compact"
          dividers="rows"
          columns={columns}
          data={rows}
        />
      </details>
    </VStack>
  );
}

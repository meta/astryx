// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {ChartLegend} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {useTheme} from '@astryxdesign/core/theme';
import {VegaChart, type VegaLiteSpec} from '@astryxdesign/vega';

// U.S. Atlas republishes Census Bureau cartographic boundaries.
const boundaries =
  'https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json';

// Illustrative average weekly sales per store, keyed by state FIPS code.
const weeklySales = {
  '01': 12_500,
  '02': 12_000,
  '04': 20_000,
  '05': 11_500,
  '06': 28_400,
  '08': 22_500,
  '09': 21_100,
  '10': 15_500,
  '12': 23_100,
  '13': 20_400,
  '15': 17_300,
  '16': 8_400,
  '17': 19_900,
  '18': 14_400,
  '19': 9_800,
  '20': 13_800,
  '21': 12_400,
  '22': 13_000,
  '24': 18_600,
  '25': 26_100,
  '26': 21_000,
  '27': 17_800,
  '28': 8_900,
  '29': 15_800,
  '30': 8_500,
  '31': 10_200,
  '32': 24_600,
  '33': 12_700,
  '34': 26_400,
  '35': 9_600,
  '36': 27_600,
  '37': 22_200,
  '39': 18_700,
  '40': 14_400,
  '41': 18_800,
  '42': 21_800,
  '44': 16_700,
  '45': 16_700,
  '47': 19_000,
  '48': 27_200,
  '49': 16_000,
  '51': 24_700,
  '53': 26_000,
  '54': 9_400,
  '55': 18_100,
};

const ranges = [
  {upper: 10_000, label: 'Under $10k', token: '--color-data-yellow-1'},
  {upper: 15_000, label: '$10k to <$15k', token: '--color-data-shamrock-2'},
  {upper: 20_000, label: '$15k to <$20k', token: '--color-data-teal-3'},
  {upper: 25_000, label: '$20k to <$25k', token: '--color-data-blue-3'},
  {upper: Infinity, label: '$25k or more', token: '--color-data-blue-4'},
] as const;
const noData = 'No data';
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const sales = Object.entries(weeklySales).map(([id, value]) => ({
  id,
  band: ranges.find(({upper}) => value < upper)?.label,
  amount: dollars.format(value),
}));

export default function StoreSalesMap() {
  const {token} = useTheme();
  const [failed, setFailed] = useState(false);
  const legend = [
    ...ranges.map(range => ({label: range.label, color: token(range.token)})),
    {label: noData, color: token('--color-data-neutral')},
  ];
  const spec = {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    width: 'container',
    height: 320,
    projection: {type: 'albersUsa'},
    data: {url: boundaries, format: {type: 'topojson', feature: 'states'}},
    transform: [
      {
        lookup: 'id',
        from: {data: {values: sales}, key: 'id', fields: ['band', 'amount']},
      },
      {calculate: "isValid(datum.band) ? datum.band : 'No data'", as: 'range'},
      {
        calculate: "isValid(datum.amount) ? datum.amount : 'No data'",
        as: 'displaySales',
      },
      {
        calculate: "datum.properties.name + ': ' + datum.displaySales",
        as: 'stateLabel',
      },
    ],
    mark: {
      type: 'geoshape',
      stroke: token('--color-text-secondary'),
      strokeWidth: 0.65,
    },
    encoding: {
      color: {
        field: 'range',
        type: 'nominal',
        scale: {
          domain: legend.map(item => item.label),
          range: legend.map(item => item.color),
        },
        legend: null,
      },
      description: {field: 'stateLabel', type: 'nominal'},
      tooltip: [
        {field: 'properties.name', type: 'nominal', title: 'State'},
        {
          field: 'displaySales',
          type: 'nominal',
          title: 'Average weekly sales per store',
        },
      ],
    },
  } satisfies VegaLiteSpec & {$schema: string};

  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Heading level={3}>Average weekly sales per store by state</Heading>
      {failed ? (
        <Text color="secondary">
          The map could not load its state boundaries.
        </Text>
      ) : (
        <VegaChart
          aria-label="Map of fictional average weekly sales per store by U.S. state"
          spec={spec}
          style={{width: '100%', minWidth: 0}}
          onError={() => setFailed(true)}
        />
      )}
      <ChartLegend items={legend.map(item => ({...item, type: 'bar'}))} />
    </VStack>
  );
}

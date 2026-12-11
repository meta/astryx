// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Table, proportional} from '@astryxdesign/core/Table';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const colors = [
  dataVars['--color-data-yellow-1'],
  dataVars['--color-data-yellow-2'],
  dataVars['--color-data-orange-2'],
  dataVars['--color-data-orange-3'],
  dataVars['--color-data-categorical-orange'],
  dataVars['--color-data-orange-4'],
  dataVars['--color-data-red-4'],
  dataVars['--color-data-red-5'],
];
const boundaries = [10, 20, 30, 40, 50, 60, 70];
const ranges = [
  '0–10',
  '10–20',
  '20–30',
  '30–40',
  '40–50',
  '50–60',
  '60–70',
  '70+',
];
const data = [
  {
    name: 'North',
    '08:00': 8,
    '09:00': 14,
    '10:00': 28,
    '11:00': 36,
    '12:00': 44,
    '13:00': 55,
    '14:00': 64,
    '15:00': 74,
  },
  {
    name: 'South',
    '08:00': 6,
    '09:00': 12,
    '10:00': 23,
    '11:00': 39,
    '12:00': 48,
    '13:00': 54,
    '14:00': 61,
    '15:00': 68,
  },
];
const measures = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
] as const;

export default function Example() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Table
        aria-label="Hourly electricity use by building"
        data={data}
        columns={[
          {
            key: 'name',
            header: 'Building',
            width: proportional(1),
            renderCell: row => row.name,
          },
          ...measures.map(key => ({
            key,
            header: key,
            width: proportional(1),
            renderCell: (row: (typeof data)[number]) => {
              const value = row[key];
              const bin = boundaries.findIndex(boundary => value < boundary);
              return (
                <HStack gap={2} vAlign="center">
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      flexShrink: 0,
                      width: 14,
                      height: 14,
                      backgroundColor:
                        colors[bin < 0 ? colors.length - 1 : bin],
                    }}
                  />
                  <Text>{value} kWh</Text>
                </HStack>
              );
            },
          })),
        ]}
      />
      <div
        aria-label="Color ranges in kWh"
        style={{display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem'}}>
        {ranges.map((range, i) => (
          <HStack key={range} gap={1} vAlign="center">
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: 14,
                height: 14,
                backgroundColor: colors[i],
              }}
            />
            <Text type="supporting">{range}</Text>
          </HStack>
        ))}
      </div>
    </VStack>
  );
}

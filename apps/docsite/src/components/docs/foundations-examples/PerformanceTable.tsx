// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Table, proportional} from '@astryxdesign/core/Table';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const colors = [
  dataVars['--color-data-blue-1'],
  dataVars['--color-data-blue-2'],
  dataVars['--color-data-blue-3'],
  dataVars['--color-data-blue-4'],
  dataVars['--color-data-blue-5'],
];
const boundaries = [500, 1000, 1500, 2000];
const ranges = ['0–500', '500–1000', '1000–1500', '1500–2000', '2000+'];
const data = [
  {
    name: 'Homepage',
    p75: 320,
  },
  {
    name: 'Search',
    p75: 1100,
  },
  {
    name: 'Details',
    p75: 1850,
  },
  {
    name: 'Checkout',
    p75: 2400,
  },
];
const measures = ['p75'] as const;

export default function Example() {
  return (
    <VStack gap={3} width="min(640px, calc(100vw - 72px))">
      <Table
        aria-label="Performance table"
        data={data}
        columns={[
          {
            key: 'name',
            header: 'Page',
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
                  <Text>{value} ms</Text>
                </HStack>
              );
            },
          })),
        ]}
      />
      <div
        aria-label="Color ranges in ms"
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

// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {
    month: 'Apr',
    sneakers: 420,
    jackets: 360,
    bags: 260,
    hats: 36,
    socks: 45,
    belts: 24,
    gloves: 36,
    scarves: 29,
    wallets: 32,
    sunglasses: 26,
  },
  {
    month: 'May',
    sneakers: 390,
    jackets: 330,
    bags: 300,
    hats: 46,
    socks: 32,
    belts: 39,
    gloves: 25,
    scarves: 37,
    wallets: 26,
    sunglasses: 33,
  },
  {
    month: 'Jun',
    sneakers: 510,
    jackets: 370,
    bags: 310,
    hats: 34,
    socks: 32,
    belts: 31,
    gloves: 30,
    scarves: 29,
    wallets: 28,
    sunglasses: 26,
  },
].map(row => ({
  ...row,
  other:
    row.hats +
    row.socks +
    row.belts +
    row.gloves +
    row.scarves +
    row.wallets +
    row.sunglasses,
}));

const products = [
  {
    key: 'sneakers',
    label: 'Sneakers',
    color: dataVars['--color-data-categorical-blue'],
  },
  {
    key: 'jackets',
    label: 'Jackets',
    color: dataVars['--color-data-categorical-orange'],
  },
  {
    key: 'bags',
    label: 'Bags',
    color: dataVars['--color-data-categorical-purple'],
  },
  {
    key: 'hats',
    label: 'Hats',
    color: dataVars['--color-data-categorical-green'],
  },
  {
    key: 'socks',
    label: 'Socks',
    color: dataVars['--color-data-categorical-pink'],
  },
  {
    key: 'belts',
    label: 'Belts',
    color: dataVars['--color-data-categorical-cyan'],
  },
  {
    key: 'gloves',
    label: 'Gloves',
    color: dataVars['--color-data-categorical-red'],
  },
  {
    key: 'scarves',
    label: 'Scarves',
    color: dataVars['--color-data-categorical-teal'],
  },
  {
    key: 'wallets',
    label: 'Wallets',
    color: dataVars['--color-data-categorical-brown'],
  },
  {
    key: 'sunglasses',
    label: 'Sunglasses',
    color: dataVars['--color-data-categorical-indigo'],
  },
] as const;
const other = {
  key: 'other',
  label: 'Other (7 products)',
  color: dataVars['--color-data-neutral'],
} as const;

export default function ProductSeries({
  groupTail = false,
}: {groupTail?: boolean} = {}) {
  const visible = groupTail ? [...products.slice(0, 3), other] : products;

  return (
    <VStack gap={3} width="min(560px, calc(100vw - 88px))">
      <Chart
        title="Monthly product sales"
        subtitle="Sample units sold · Sorted by June sales, with Other last"
        data={data}
        xKey="month"
        yDomain={[0, 600]}
        height={220}
        grid={<ChartGrid horizontal />}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        legend
        tooltip
        series={visible.map(product =>
          line(product.key, {
            label: product.label,
            color: product.color,
          }),
        )}
      />
      {groupTail && (
        <Text type="supporting">
          Other combines hats, socks, belts, gloves, scarves, wallets, and
          sunglasses.
        </Text>
      )}
      <details>
        <summary>View exact sales counts</summary>
        <div style={{overflowX: 'auto'}}>
          <table style={{borderSpacing: '12px 4px'}}>
            <thead>
              <tr>
                <th scope="col" style={{textAlign: 'start'}}>
                  Month
                </th>
                {visible.map(({key, label}) => (
                  <th key={key} scope="col" style={{textAlign: 'end'}}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(row => (
                <tr key={row.month}>
                  <th scope="row" style={{textAlign: 'start'}}>
                    {row.month}
                  </th>
                  {visible.map(({key}) => (
                    <td key={key} style={{textAlign: 'end'}}>
                      {row[key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </VStack>
  );
}

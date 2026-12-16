// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  Chart,
  ChartAxis,
  ChartGrid,
  ChartLegend,
  ChartSwatch,
  line,
  useChart,
} from '@astryxdesign/charts';
import {useTranslator} from '@astryxdesign/core';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {useState} from 'react';
import {createPortal} from 'react-dom';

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
];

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
const leadingProducts = products.slice(0, 3);
const otherProducts = products
  .slice(3)
  .sort((a, b) => a.label.localeCompare(b.label));
const chartData = data.map(row => ({
  ...row,
  other: otherProducts.reduce((total, {key}) => total + row[key], 0),
}));
const other = {
  key: 'other',
  label: `Other (${otherProducts.length} products)`,
  color: dataVars['--color-data-neutral'],
} as const;

const chartHeight = 220;
type VisibleProduct = (typeof products)[number] | typeof other;
const monthNames: Record<string, string> = {
  Apr: 'April',
  May: 'May',
  Jun: 'June',
};

function MonthlySalesCards({
  host,
  visible,
}: {
  host: HTMLDivElement | null;
  visible: readonly VisibleProduct[];
}) {
  const {resolved, width, height, margin} = useChart();
  const points = [...(resolved.values().next().value ?? [])].sort(
    (a, b) => a.px - b.px,
  );
  if (!host || height <= 0 || width <= 0) {
    return null;
  }

  return createPortal(
    points.map(({dataIndex, px}, index) => {
      const row = chartData[dataIndex];
      if (!row) {
        return null;
      }
      const month = monthNames[row.month] ?? row.month;
      const start = index === 0 ? 0 : (points[index - 1].px + px) / 2;
      const end =
        index === points.length - 1 ? width : (px + points[index + 1].px) / 2;
      const breakdown = otherProducts.toSorted(
        (a, b) => row[b.key] - row[a.key],
      );
      return (
        <HoverCard
          key={row.month}
          placement="above"
          touchTrigger="tap"
          style={{pointerEvents: 'auto'}}
          content={
            <VStack gap={2}>
              <Text weight="semibold">{month} · Units sold</Text>
              {visible.map(({key, label, color}) => (
                <VStack key={key} gap={1}>
                  <HStack gap={3} justify="between">
                    <HStack gap={2} vAlign="center">
                      <ChartSwatch color={color} variant="line" />
                      <Text type="supporting">{label}</Text>
                    </HStack>
                    <Text type="supporting" color="primary" weight="semibold">
                      {row[key]}
                    </Text>
                  </HStack>
                  {key === other.key && (
                    <ul
                      style={{
                        listStyle: 'none',
                        paddingInlineStart: 16,
                        margin: 0,
                      }}>
                      {breakdown.map(({key: id, label: name}) => (
                        <li key={id}>
                          <HStack gap={3} justify="between">
                            <Text type="supporting">{name}</Text>
                            <Text type="supporting" color="primary">
                              {row[id]}
                            </Text>
                          </HStack>
                        </li>
                      ))}
                    </ul>
                  )}
                </VStack>
              ))}
            </VStack>
          }>
          <button
            type="button"
            aria-label={`${month} sales details`}
            style={{
              position: 'absolute',
              top: margin.top,
              left: margin.left + start,
              width: end - start,
              height,
              border: 0,
              background: 'transparent',
              cursor: 'default',
              pointerEvents: 'auto',
            }}
          />
        </HoverCard>
      );
    }),
    host,
  );
}

export default function ProductSeries({
  groupTail = false,
}: {groupTail?: boolean} = {}) {
  const t = useTranslator();
  const visible = groupTail ? [...leadingProducts, other] : products;
  const [cardHost, setCardHost] = useState<HTMLDivElement | null>(null);

  return (
    <VStack gap={3} width="min(560px, calc(100vw - 88px))">
      <div style={{position: 'relative', width: '100%'}}>
        <Chart
          title="Monthly product sales"
          subtitle="Sample units sold · Sorted by June sales, with Other last"
          data={chartData}
          xKey="month"
          yDomain={[0, 600]}
          height={chartHeight}
          style={{lineHeight: 0}}
          grid={<ChartGrid horizontal />}
          axes={
            <>
              <ChartAxis position="left" />
              <ChartAxis position="bottom" />
            </>
          }
          series={visible.map(product =>
            line(product.key, {
              label: product.label,
              color: product.color,
            }),
          )}>
          <MonthlySalesCards host={cardHost} visible={visible} />
        </Chart>
        <div
          ref={setCardHost}
          style={{
            position: 'absolute',
            insetInline: 0,
            bottom: 0,
            height: chartHeight,
            pointerEvents: 'none',
          }}
        />
      </div>
      {groupTail ? (
        <HStack
          gap={4}
          vAlign="center"
          wrap="wrap"
          role="list"
          aria-label={t('@astryx.chartLegend.label')}>
          {leadingProducts.map(({key, label, color}) => (
            <HStack key={key} gap={2} vAlign="center" role="listitem">
              <ChartSwatch color={color} variant="line" />
              <Text type="supporting">{label}</Text>
            </HStack>
          ))}
          <div role="listitem">
            <HoverCard
              touchTrigger="tap"
              content={
                <VStack gap={2}>
                  <Text weight="semibold">{other.label}</Text>
                  <ul style={{listStyle: 'none', padding: 0, margin: 0}}>
                    {otherProducts.map(({key, label}) => (
                      <li key={key}>
                        <Text type="supporting">{label}</Text>
                      </li>
                    ))}
                  </ul>
                </VStack>
              }>
              <HStack gap={2} vAlign="center" tabIndex={0}>
                <ChartSwatch color={other.color} variant="line" />
                <Text type="supporting">{other.label}</Text>
              </HStack>
            </HoverCard>
          </div>
        </HStack>
      ) : (
        <ChartLegend
          items={products.map(({label, color}) => ({
            label,
            color,
            type: 'line',
          }))}
        />
      )}
    </VStack>
  );
}

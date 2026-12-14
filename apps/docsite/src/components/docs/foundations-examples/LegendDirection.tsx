// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, ChartLegend, line} from '@astryxdesign/charts';
import {VStack} from '@astryxdesign/core/Layout';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const data = [
  {week: 'Jun 1', online: 42, store: 31},
  {week: 'Jun 8', online: 55, store: 36},
  {week: 'Jun 15', online: 69, store: 50},
];
const blue = dataVars['--color-data-categorical-blue'];
const orange = dataVars['--color-data-categorical-orange'];

export default function LegendDirection({
  rtl = false,
  end = false,
}: {rtl?: boolean; end?: boolean} = {}) {
  const position = end ? 'end' : 'start';
  const items = [
    {label: rtl ? 'عبر الإنترنت' : 'Online', color: blue, type: 'line'},
    {label: rtl ? 'في المتجر' : 'In-store', color: orange, type: 'line'},
  ];
  return (
    <VStack gap={3} width="min(540px, calc(100vw - 80px))">
      <div dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'}>
        <p>
          {rtl
            ? 'الطلبات الأسبوعية حسب قناة البيع'
            : 'Weekly orders by sales channel'}
        </p>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: end
              ? 'minmax(0, 1fr) auto'
              : 'auto minmax(0, 1fr)',
            gap: 12,
            alignItems: 'center',
          }}>
          {!end && <ChartLegend position={position} items={items} />}
          <div dir="ltr" style={{minWidth: 0}}>
            <Chart
              title={rtl ? 'الطلبات الأسبوعية' : 'Weekly orders'}
              data={data}
              xKey="week"
              height={180}
              yDomain={[0, 80]}
              margin={{left: 32, right: 10}}
              axes={
                <>
                  <ChartAxis position="left" tickCount={3} />
                  <ChartAxis position="bottom" />
                </>
              }
              series={[
                line('online', {label: items[0].label, color: blue}),
                line('store', {label: items[1].label, color: orange}),
              ]}
            />
          </div>
          {end && <ChartLegend position={position} items={items} />}
        </div>
      </div>
    </VStack>
  );
}

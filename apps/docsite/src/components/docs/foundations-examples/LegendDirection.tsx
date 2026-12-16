// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, line} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 42, store: 31},
  {week: 'Jun 8', online: 55, store: 36},
  {week: 'Jun 15', online: 69, store: 50},
];

export default function LegendDirection({
  rtl = false,
  end = false,
}: {rtl?: boolean; end?: boolean} = {}) {
  const series = [
    line('online', {label: rtl ? 'عبر الإنترنت' : 'Online'}),
    line('store', {label: rtl ? 'في المتجر' : 'In-store'}),
  ];

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'}>
      <Chart
        title={
          rtl
            ? 'الطلبات الأسبوعية حسب قناة البيع'
            : 'Weekly orders by sales channel'
        }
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
        series={series}
        legend={{position: end ? 'end' : 'start'}}
      />
    </div>
  );
}

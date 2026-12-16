// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {Chart, ChartAxis, line} from '@astryxdesign/charts';

const data = [
  {week: 'Jun 1', online: 42, store: 31},
  {week: 'Jun 8', online: 55, store: 36},
  {week: 'Jun 15', online: 69, store: 50},
  {week: 'Jun 22', online: 64, store: 42},
  {week: 'Jun 29', online: 63, store: 48},
  {week: 'Jul 6', online: 51, store: 47},
  {week: 'Jul 13', online: 71, store: 38},
  {week: 'Jul 20', online: 76, store: 43},
  {week: 'Jul 27', online: 67, store: 53},
  {week: 'Aug 3', online: 72, store: 46},
];

export default function LegendDirection({
  rtl = false,
  end = false,
}: {rtl?: boolean; end?: boolean} = {}) {
  const series = [
    line('online', {label: 'Online'}),
    line('store', {label: 'In-store'}),
  ];

  return (
    <div dir={rtl ? 'rtl' : 'ltr'}>
      <Chart
        title="Weekly orders by sales channel"
        data={data}
        xKey="week"
        height={180}
        yDomain={[0, 80]}
        axes={
          <>
            <ChartAxis position="left" />
            <ChartAxis position="bottom" />
          </>
        }
        series={series}
        legend={{position: 'top', alignment: end ? 'end' : 'start'}}
      />
    </div>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartBar',
  displayName: 'Chart Bar',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'One bar per data point for a data key. Bars need a band x scale, so give the Chart string x values; with numeric x values ChartBar draws nothing.',
  },
  props: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Data key of the bar values.',
      required: true,
    },
    {
      name: 'color',
      type: 'string',
      description: 'Bar fill color: a CSS color or variable.',
      required: true,
    },
    {
      name: 'radius',
      type: 'number',
      description:
        'Corner radius of the bars, in pixels. All four corners round, the base included.',
      default: '4',
    },
  ],
  examples: [
    {
      label: 'Bar chart',
      code: `<Chart
  data={[
    {month: 'Jan', revenue: 120},
    {month: 'Feb', revenue: 180},
    {month: 'Mar', revenue: 150},
  ]}
  xKey="month"
  yKeys={['revenue']}>
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartBar dataKey="revenue" color="var(--color-accent)" />
</Chart>`,
    },
  ],
};

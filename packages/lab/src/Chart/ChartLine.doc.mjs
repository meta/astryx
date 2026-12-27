// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartLine',
  displayName: 'Chart Line',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A line through the data points of one data key, with optional dots at the points. Render one ChartLine per series.',
  },
  props: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Data key of the line values.',
      required: true,
    },
    {
      name: 'color',
      type: 'string',
      description: 'Line color: a CSS color or variable.',
      required: true,
    },
    {
      name: 'strokeWidth',
      type: 'number',
      description: 'Line width in pixels.',
      default: '2',
    },
    {
      name: 'dots',
      type: 'boolean',
      description: 'Draws a dot at each data point.',
      default: 'false',
    },
    {
      name: 'dotRadius',
      type: 'number',
      description: 'Dot radius in pixels when `dots` is set.',
      default: '3',
    },
  ],
  examples: [
    {
      label: 'Two lines',
      code: `<Chart
  data={[
    {month: 'Jan', revenue: 120, cost: 90},
    {month: 'Feb', revenue: 180, cost: 110},
    {month: 'Mar', revenue: 150, cost: 100},
  ]}
  xKey="month"
  yKeys={['revenue', 'cost']}>
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartLine dataKey="revenue" color="var(--color-accent)" dots />
  <ChartLine dataKey="cost" color="var(--color-text-secondary)" />
</Chart>`,
    },
  ],
};

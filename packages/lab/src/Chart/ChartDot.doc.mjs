// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartDot',
  displayName: 'Chart Dot',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'An SVG dot at each data point for a data key, for scatter plots and small datasets. For thousands of points, use ChartDotGL.',
  },
  props: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Data key of the y values.',
      required: true,
    },
    {
      name: 'color',
      type: 'string',
      description: 'Dot fill color: a CSS color or variable.',
      required: true,
    },
    {
      name: 'radius',
      type: 'number',
      description: 'Dot radius in pixels.',
      default: '4',
    },
  ],
  examples: [
    {
      label: 'Scatter plot',
      code: `<Chart
  data={[
    {x: 1, y: 4},
    {x: 2, y: 7},
    {x: 3, y: 5},
  ]}
  xKey="x"
  yKeys={['y']}>
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartDot dataKey="y" color="var(--color-accent)" />
</Chart>`,
    },
  ],
};

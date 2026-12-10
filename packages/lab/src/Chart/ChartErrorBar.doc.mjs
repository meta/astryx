// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartErrorBar',
  displayName: 'Chart Error Bar',
  group: 'Charts',
  category: 'Data Visualization',

  usage: {
    description:
      'A vertical whisker with caps from a lower to an upper value at each x position, for confidence intervals or ranges on top of another mark.',
  },
  props: [
    {
      name: 'yUpper',
      type: 'string',
      description: 'Data key of the upper bound.',
      required: true,
    },
    {
      name: 'yLower',
      type: 'string',
      description: 'Data key of the lower bound.',
      required: true,
    },
    {
      name: 'color',
      type: 'string',
      description: 'Stroke color.',
      default: "'var(--color-text-primary)'",
    },
    {
      name: 'strokeWidth',
      type: 'number',
      description: 'Stroke width in pixels.',
      default: '1.5',
    },
    {
      name: 'capWidth',
      type: 'number',
      description: 'Width of the caps in pixels.',
      default: '8',
    },
  ],
  examples: [
    {
      label: 'Error bars on bars',
      code: `<Chart
  data={[
    {group: 'A', mean: 12, low: 9, high: 15},
    {group: 'B', mean: 18, low: 14, high: 21},
  ]}
  xKey="group"
  yKeys={['mean', 'low', 'high']}>
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartBar dataKey="mean" color="var(--color-accent)" />
  <ChartErrorBar yUpper="high" yLower="low" />
</Chart>`,
    },
  ],
};

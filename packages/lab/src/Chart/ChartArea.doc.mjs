// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartArea',
  displayName: 'Chart Area',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A filled band between two data keys at each x position, such as a confidence band or a min–max range. Each edge falls back to `baseline`; when an edge has neither its own key nor `baseline`, nothing is drawn. A missing or non-numeric value counts as 0. Render it inside a Chart and list its keys in the Chart’s yKeys.',
  },
  props: [
    {
      name: 'color',
      type: 'string',
      description: 'Fill color: a CSS color or variable.',
      required: true,
    },
    {
      name: 'yUpper',
      type: 'string',
      description: 'Data key of the upper edge. Falls back to `baseline`.',
    },
    {
      name: 'yLower',
      type: 'string',
      description: 'Data key of the lower edge. Falls back to `baseline`.',
    },
    {
      name: 'baseline',
      type: 'string',
      description: 'Data key used for whichever edge is not given.',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Fill opacity.',
      default: '0.2',
    },
    {
      name: 'stroke',
      type: 'boolean',
      description:
        'Outlines the band: both edges and the short segments that close it at the first and last points.',
      default: 'false',
    },
    {
      name: 'strokeWidth',
      type: 'number',
      description: 'Width of the edge lines when `stroke` is set.',
      default: '1',
    },
  ],
  examples: [
    {
      label: 'Range band with a line',
      code: `<Chart
  data={[
    {day: 1, low: 8, mean: 10, high: 13},
    {day: 2, low: 9, mean: 12, high: 15},
    {day: 3, low: 7, mean: 11, high: 14},
  ]}
  xKey="day"
  yKeys={['low', 'mean', 'high']}>
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartArea yLower="low" yUpper="high" color="var(--color-accent)" />
  <ChartLine dataKey="mean" color="var(--color-accent)" />
</Chart>`,
    },
  ],
};

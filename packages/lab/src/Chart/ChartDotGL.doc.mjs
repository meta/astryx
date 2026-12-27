// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartDotGL',
  displayName: 'Chart Dot GL',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A WebGL scatter mark for large datasets: every point of a data key is drawn in one draw call on a canvas laid over the plot area. It has no hover; use ChartDotGLInteractive for a tooltip.',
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
      description: 'Point color as a hex string.',
      required: true,
    },
    {
      name: 'size',
      type: 'number',
      description: 'Point size in pixels.',
      default: '6',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Point opacity, from 0 to 1.',
      default: '0.8',
    },
  ],
  examples: [
    {
      label: 'WebGL scatter',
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
  <ChartDotGL dataKey="y" color="#0171E3" />
</Chart>`,
    },
  ],
};

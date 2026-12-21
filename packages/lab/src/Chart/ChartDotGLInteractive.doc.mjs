// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartDotGLInteractive',
  displayName: 'Chart Dot GL Interactive',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A WebGL scatter mark with hover: it finds the point under the pointer from an offscreen picking buffer, so hover stays fast for very large datasets, and shows a tooltip for that point.',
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
    {
      name: 'renderTooltip',
      type: '(datum: Record<string, unknown>, index: number) => ReactNode',
      description:
        'Renders the tooltip for the hovered point. Without it, a default tooltip lists the point’s values.',
    },
  ],
  examples: [
    {
      label: 'Scatter with hover',
      code: `<Chart
  data={[
    {x: 1, y: 4},
    {x: 2, y: 7},
    {x: 3, y: 5},
  ]}
  xKey="x"
  yKeys={['y']}
  interactive>
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartDotGLInteractive dataKey="y" color="#0171E3" />
</Chart>`,
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDScatter',
  displayName: '3D Scatter',
  group: '3D',
  category: 'Data Visualization',
  usage: {
    description:
      'An SVG dot for each data row of a ThreeDChart, drawn far to near. For thousands of points, use ThreeDScatterGL.',
  },
  props: [
    {
      name: 'color',
      type: 'string',
      description: 'Dot color: a CSS color or variable.',
      required: true,
    },
    {
      name: 'radius',
      type: 'number',
      description: 'Dot radius in pixels.',
      default: '4',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Dot opacity, from 0 to 1.',
      default: '0.85',
    },
  ],
  examples: [
    {
      label: '3D scatter',
      code: `<ThreeDChart
  data={[
    {x: 1, y: 3, z: 1},
    {x: 2, y: 5, z: 2},
    {x: 3, y: 2, z: 3},
  ]}
  xKey="x"
  yKey="y"
  zKey="z">
  <ThreeDGrid />
  <ThreeDAxis />
  <ThreeDScatter color="#0171E3" />
</ThreeDChart>`,
    },
  ],
};

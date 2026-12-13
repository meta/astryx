// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDScatterGL',
  displayName: '3D Scatter GL',
  group: '3D',
  category: 'Data Visualization',
  usage: {
    description:
      'A WebGL scatter mark for large datasets in a ThreeDChart: every row is drawn as a point on a canvas over the plot.',
  },
  props: [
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
      default: '4',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Point opacity, from 0 to 1.',
      default: '0.85',
    },
  ],
  examples: [
    {
      label: 'WebGL 3D scatter',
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
  <ThreeDScatterGL color="#0171E3" />
</ThreeDChart>`,
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDBar',
  displayName: '3D Bar',
  group: '3D',
  category: 'Data Visualization',
  usage: {
    description:
      'A shaded 3D bar for each data row of a ThreeDChart, rising from the floor to the row’s y value at its x and z position.',
  },
  props: [
    {
      name: 'color',
      type: 'string',
      description: 'Bar color: a CSS color.',
      required: true,
    },
    {
      name: 'barWidth',
      type: 'number',
      description: 'Bar width along x, as a fraction of the x axis.',
      default: '0.06',
    },
    {
      name: 'barDepth',
      type: 'number',
      description: 'Bar depth along z, as a fraction of the z axis.',
      default: '0.06',
    },
  ],
  examples: [
    {
      label: '3D bars',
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
  <ThreeDBar color="#0171E3" />
</ThreeDChart>`,
    },
  ],
};

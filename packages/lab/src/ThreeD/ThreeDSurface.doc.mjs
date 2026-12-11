// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDSurface',
  displayName: '3D Surface',
  group: '3D',
  category: 'Data Visualization',
  usage: {
    description:
      'A surface mesh over a grid of data rows in a ThreeDChart: give one row for every combination of the x and z values, with the height in the y key. Each face is colored by its average height along `colorRange`. It draws nothing with fewer than two distinct x or z values.',
  },
  props: [
    {
      name: 'colorRange',
      type: 'string[]',
      description:
        'Hex colors from low to high, such as useChartColors().sequential.blue(5).',
      required: true,
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Face opacity, from 0 to 1.',
      default: '0.8',
    },
    {
      name: 'wireframe',
      type: 'boolean',
      description: 'Draws only the face outlines.',
      default: 'false',
    },
  ],
  examples: [
    {
      label: 'Surface',
      code: `<ThreeDChart
  data={[
    {x: 0, z: 0, y: 1},
    {x: 1, z: 0, y: 2},
    {x: 0, z: 1, y: 2},
    {x: 1, z: 1, y: 4},
  ]}
  xKey="x"
  yKey="y"
  zKey="z">
  <ThreeDAxis />
  <ThreeDSurface colorRange={['#E8F1FD', '#0171E3']} />
</ThreeDChart>`,
    },
  ],
};

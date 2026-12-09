// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDBar',
  displayName: '3D Bar',
  group: 'ThreeD',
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
};

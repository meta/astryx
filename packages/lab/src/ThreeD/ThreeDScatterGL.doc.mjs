// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDScatterGL',
  displayName: '3D Scatter GL',
  group: 'ThreeD',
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
};

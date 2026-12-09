// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDScatter',
  displayName: '3D Scatter',
  group: 'ThreeD',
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
};

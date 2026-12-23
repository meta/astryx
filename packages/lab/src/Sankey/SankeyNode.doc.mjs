// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SankeyNode',
  subComponentOf: 'SankeyChart',
  displayName: 'Sankey Node',
  description:
    'The node bars, colored by each node’s color or by the chart’s nodeColor.',
  props: [
    {
      name: 'glow',
      type: 'boolean',
      description: 'Draws a soft glow behind each bar.',
      default: 'true',
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SankeyLink',
  subComponentOf: 'SankeyChart',
  displayName: 'Sankey Link',
  description: 'The flow bands between nodes.',
  props: [
    {
      name: 'color',
      type: 'SankeyLinkColor',
      description:
        "How links are colored: 'gradient' blends from the source color to the target color, {gradient: n} moves the blend midpoint (0.2 leans to the source, 0.8 to the target), 'source' or 'target' uses one end’s color, and any other string is a flat CSS color.",
      default: "'gradient'",
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Opacity of the link fills.',
      default: '0.7',
    },
    {
      name: 'tension',
      type: 'number',
      description: 'Curve of the bands, from 0 (straight) to 1 (most curved).',
      default: '0.5',
    },
  ],
};

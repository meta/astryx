// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartGrid',
  displayName: 'Chart Grid',
  group: 'Charts',
  category: 'Data Visualization',

  usage: {
    description:
      'Grid lines across the plot area at the ticks of the Chart’s scales.',
  },
  props: [
    {
      name: 'horizontal',
      type: 'boolean',
      description: 'Draws a horizontal line at each y tick.',
      default: 'true',
    },
    {
      name: 'vertical',
      type: 'boolean',
      description: 'Draws a vertical line at each x tick.',
      default: 'false',
    },
  ],
};

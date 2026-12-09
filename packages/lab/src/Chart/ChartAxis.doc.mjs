// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartAxis',
  displayName: 'Chart Axis',
  group: 'Charts',
  category: 'Data Visualization',

  usage: {
    description:
      'An axis with tick marks and labels on one edge of the plot area, drawn from the Chart’s x scale (top or bottom) or y scale (left or right).',
  },
  props: [
    {
      name: 'position',
      type: "'top' | 'right' | 'bottom' | 'left'",
      description: 'The edge of the plot area the axis is drawn on.',
      required: true,
    },
    {
      name: 'tickCount',
      type: 'number',
      description:
        'Approximate number of ticks; the scale picks the final count.',
      default: '5',
    },
    {
      name: 'maxTicks',
      type: 'number',
      description:
        'Maximum number of tick labels. When the scale gives more, labels are skipped at an even step.',
    },
    {
      name: 'tickFormat',
      type: '(value: unknown) => string',
      description:
        'Formats each tick label, for example with compactNumber or shortDate.',
    },
    {
      name: 'truncate',
      type: 'number',
      description:
        'Cuts labels longer than this many characters and adds an ellipsis.',
    },
    {
      name: 'animated',
      type: 'boolean',
      description:
        'Moves ticks with a transition when the domain changes, as in a streaming chart.',
      default: 'true',
    },
  ],
};

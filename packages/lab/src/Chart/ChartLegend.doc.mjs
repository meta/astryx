// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartLegend',
  displayName: 'Chart Legend',
  group: 'Charts',
  category: 'Data Visualization',

  usage: {
    description:
      'A legend drawn at the top of the plot area: color swatches with labels for `items`, or a continuous color bar with tick labels for `gradient` and `domain`. Render it inside a Chart.',
  },
  props: [
    {
      name: 'items',
      type: 'ChartLegendItem[]',
      description: 'Discrete legend entries, each {label, color}.',
    },
    {
      name: 'gradient',
      type: 'string[]',
      description:
        'Colors of a continuous color bar, from low to high, such as useChartColors().sequential.blue(5). Needs `domain`.',
    },
    {
      name: 'domain',
      type: '[number, number]',
      description:
        'The [min, max] values of the gradient. Required with `gradient`.',
    },
    {
      name: 'label',
      type: 'string',
      description: 'Title shown with the gradient bar.',
    },
    {
      name: 'ticks',
      type: 'number',
      description: 'Number of tick labels under the gradient bar.',
      default: '3',
    },
    {
      name: 'tickFormat',
      type: '(value: number) => string',
      description: 'Formats the gradient tick labels.',
      default: 'String',
    },
  ],
};

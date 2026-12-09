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
  components: [
    {
      name: 'useChartColors',
      displayName: 'useChartColors',
      description:
        'Returns the data visualization palette of the current theme, resolved for light or dark mode; pass its ramps to `gradient`. Outside React, getChartColors(theme, mode) returns the same palette from a defined theme, and getChartColorsFromResolver(resolve) from a function that maps a token name to its value.',
      returns: [
        {
          name: 'categorical',
          type: '(n: number) => string[]',
          description: 'n distinct colors for categories.',
        },
        {
          name: 'sequential',
          type: 'Record<SequentialHue, (n: number) => string[]>',
          description:
            'n steps from light to dark for one hue: blue, shamrock, orange, pink, purple, red, teal, yellow or gray.',
        },
        {
          name: 'diverging',
          type: '{positiveNegative, coldHot, custom}',
          description:
            'Ramps with a neutral middle: positiveNegative(n), coldHot(n), or custom(negativeHue, positiveHue, n, midpoint?).',
        },
        {
          name: 'semantic / structural',
          type: 'object',
          description:
            'Single colors: semantic positive, negative, warning and neutral; structural axis, grid, tick and label.',
        },
        {
          name: 'alpha',
          type: '(hex: string, opacity: number) => string',
          description: 'The color with the given opacity.',
        },
      ],
      relatedComponents: [
        'ChartLegend',
        'ChartHeatmapGL',
        'RadialSlice',
        'ThreeDSurface',
      ],
    },
  ],
};

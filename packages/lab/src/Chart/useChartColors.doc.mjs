// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useChartColors',
  displayName: 'useChartColors',
  group: 'Charts',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['ChartLegend', 'ChartHeatmapGL', 'RadialSlice'],
  params: [],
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
  usage: {
    description:
      'Returns the data visualization palette of the current theme, resolved for light or dark mode. Outside React, getChartColors(theme, mode) returns the same palette from a defined theme, and getChartColorsFromResolver(resolve) from a function that maps a token name to its value.',
  },
};

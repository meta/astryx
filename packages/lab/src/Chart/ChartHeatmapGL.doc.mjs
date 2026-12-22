// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartHeatmapGL',
  displayName: 'Chart Heatmap GL',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A WebGL heatmap: one colored cell per data row whose value is a finite number, placed by an x category and a y category, colored by a value along `colorRange`. A row with a missing or non-finite value draws no cell, so the plot shows through. The cell under the pointer, filled or missing, gets a faint tint. Add a ChartTooltip to name the hovered cell: it shows the cell’s data row, or its column, its row and “No data” for a missing value, and draws no crosshair or dot. It needs a band x scale (string x values in the Chart’s xKey) and builds its own band scale for the rows from the `yKey` values.',
  },
  props: [
    {
      name: 'xKey',
      type: 'string',
      description:
        'Data key of the column category. Use the same key as the Chart’s xKey.',
      required: true,
    },
    {
      name: 'yKey',
      type: 'string',
      description: 'Data key of the row category.',
      required: true,
    },
    {
      name: 'valueKey',
      type: 'string',
      description: 'Data key of the numeric value that sets the cell color.',
      required: true,
    },
    {
      name: 'colorRange',
      type: 'string[]',
      description:
        'Hex colors from low to high values, such as useChartColors().sequential.blue(5).',
      required: true,
    },
    {
      name: 'domain',
      type: '[number, number]',
      description:
        'The values mapped to the first and last colors. Defaults to the min and max of the finite values of `valueKey`.',
    },
    {
      name: 'cellGap',
      type: 'number',
      description: 'Gap between cells in pixels.',
      default: '1',
    },
  ],
  examples: [
    {
      label: 'Heatmap',
      code: `<Chart
  data={[
    {day: 'Mon', hour: 'AM', visits: 12},
    {day: 'Mon', hour: 'PM', visits: 30},
    {day: 'Tue', hour: 'AM', visits: 18},
    {day: 'Tue', hour: 'PM', visits: 24},
  ]}
  xKey="day"
  yKeys={['visits']}>
  <ChartHeatmapGL
    xKey="day"
    yKey="hour"
    valueKey="visits"
    colorRange={['#E8F1FD', '#0171E3']}
  />
</Chart>`,
    },
  ],
  components: [
    {
      name: 'useChartColors',
      displayName: 'useChartColors',
      description:
        'Returns the data visualization palette of the current theme, resolved for light or dark mode; pass a sequential ramp to `colorRange`. Outside React, getChartColors(theme, mode) returns the same palette from a defined theme, and getChartColorsFromResolver(resolve) from a function that maps a token name to its value.',
      returns: [
        {
          name: 'categorical',
          type: '(n: number) => string[]',
          description:
            'Up to n distinct category colors; the palette has 10, so a larger n still returns 10.',
        },
        {
          name: 'sequential',
          type: 'Record<SequentialHue, (n: number) => string[]>',
          description:
            'Up to n steps of one hue (blue, shamrock, orange, pink, purple, red, teal, yellow or gray), from dark to light; each hue has 5 steps, so a larger n still returns 5.',
        },
        {
          name: 'diverging',
          type: '{positiveNegative, coldHot, custom}',
          description:
            'Two-hue ramps: positiveNegative(n) from shamrock to red, coldHot(n) from blue to red, and custom(negativeHue, positiveHue, n, midpoint?). An odd n puts the neutral midpoint in the middle; an even n has no middle color.',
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
      relatedComponents: ['ChartHeatmapGL', 'RadialSlice', 'ThreeDSurface'],
    },
  ],
};

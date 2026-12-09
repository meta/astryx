// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartHeatmapGL',
  displayName: 'Chart Heatmap GL',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A WebGL heatmap: one colored cell per data row, placed by an x category and a y category, colored by a value along `colorRange`. It needs a band x scale (string x values in the Chart’s xKey) and builds its own band scale for the rows from the `yKey` values.',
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
        'The values mapped to the first and last colors. Defaults to the min and max of `valueKey`.',
    },
    {
      name: 'cellGap',
      type: 'number',
      description: 'Gap between cells in pixels.',
      default: '1',
    },
  ],
};

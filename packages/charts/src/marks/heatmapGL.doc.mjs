// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'heatmapGL',
  displayName: 'heatmapGL()',
  importPath: '@astryxdesign/charts',
  signature: 'heatmapGL(options: HeatmapGLOptions): SeriesDef',
  description:
    'Creates a heatmap drawn with WebGL: a grid of cells, one per row, colored by a value. Columns use the chart\'s x categories and rows use the yKey categories, so a left ChartAxis labels the rows. A row whose value is missing or not a finite number draws no cell, so the plot shows through; 0 is a value and keeps its color. On a category x axis, its values reach screen readers in a hidden table of their own, a row per column category and a column per row category, while the grid has at most 100 cells, and in a summary above that. In the table, a pair with no finite value reads as "No data". The table\'s caption and the summary name the heatmap by its label; without one, a chart\'s only heatmap reads "Heatmap", and each of several reads "Heatmap 1", "Heatmap 2" by its place among them, in the provider\'s language, or in English where it has no translation.',
  params: [
    {
      name: 'options',
      type: 'HeatmapGLOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.xKey',
      type: 'string',
      description: 'Field read for the column category.',
      required: true,
    },
    {
      name: 'options.yKey',
      type: 'string',
      description: 'Field read for the row category.',
      required: true,
    },
    {
      name: 'options.valueKey',
      type: 'string',
      description: 'Field read for the value that sets the cell color.',
      required: true,
    },
    {
      name: 'options.colorRange',
      type: 'string[]',
      description:
        'Hex colors of the color ramp, from the low end of the domain to the high end.',
      required: true,
    },
    {
      name: 'options.domain',
      type: '[number, number]',
      description: 'Value range that the color ramp covers.',
      default: 'the extent of the finite values',
    },
    {
      name: 'options.cellGap',
      type: 'number',
      description: 'Gap between cells in CSS pixels.',
      default: '1',
    },
  ],
  returns: [
    {
      name: 'value',
      type: 'SeriesDef',
      description:
        'A mark definition for the series array of one Chart. Build a fresh one for each Chart.',
    },
  ],
  relatedComponents: ['Chart'],
  examples: [
    {
      code: "import {heatmapGL} from '@astryxdesign/charts';\n\nheatmapGL({xKey: 'hour', yKey: 'day', valueKey: 'count', colorRange: ['#f0f9ff', '#1e40af']})",
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'trendLine',
  displayName: 'trendLine()',
  importPath: '@astryxdesign/charts',
  signature:
    'trendLine(dataKey: string, options?: TrendLineOptions): SeriesDef',
  description:
    'Creates a dashed line that joins the value of each row, with an optional annotation label at its last visible point. Use it for a target or a computed trend beside the data series.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'options',
      type: 'TrendLineOptions',
      description: 'Settings for the mark; its fields follow.',
    },
    {
      name: 'options.color',
      type: 'string',
      description:
        'Stroke color. It does not color the annotation label, which stays secondary text.',
      default: 'the secondary text color',
    },
    {
      name: 'options.curve',
      type: "'linear' | 'monotone' | 'natural' | 'step'",
      description: 'How points join, as on line().',
      default: "'linear'",
    },
    {
      name: 'options.strokeWidth',
      type: 'number',
      description: 'Stroke width in CSS pixels.',
      default: '1.5',
    },
    {
      name: 'options.strokeDasharray',
      type: 'string',
      description: 'Dash pattern.',
      default: "'6 3'",
    },
    {
      name: 'options.label',
      type: 'string',
      description:
        'Text of an annotation label at the last visible point, in secondary supporting text, on a surface-colored backing where it covers a bar, a dot or a line of a data series. The label is left out when the plot is too small for it.',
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
      code: "import {trendLine} from '@astryxdesign/charts';\n\ntrendLine('movingAverage', {label: '7-day average'})",
    },
  ],
};

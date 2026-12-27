// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'line',
  displayName: 'line()',
  importPath: '@astryxdesign/charts',
  signature: 'line(dataKey: string, options?: LineOptions): SeriesDef',
  description: 'Creates a line series that joins the value of each row.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'options',
      type: 'LineOptions',
      description: 'Settings for the mark; its fields follow.',
    },
    {
      name: 'options.color',
      type: 'string',
      description: 'Stroke color.',
      default: 'the next palette color',
    },
    {
      name: 'options.curve',
      type: "'linear' | 'monotone' | 'natural' | 'step'",
      description:
        "How points join. 'linear' draws straight segments, so each value reads as a point; 'monotone' and 'natural' draw smoothed values between the points.",
      default: "'linear'",
    },
    {
      name: 'options.strokeWidth',
      type: 'number',
      description: 'Stroke width in CSS pixels.',
      default: '2',
    },
    {
      name: 'options.dots',
      type: 'boolean',
      description: 'Draw a dot at each point.',
      default: 'false',
    },
    {
      name: 'options.label',
      type: 'string',
      description:
        'Series name in the legend and the tooltip. Chart also builds its default accessible name from the series labels.',
      default: 'the dataKey',
    },
    {
      name: 'options.formatValue',
      type: 'ChartValueFormat',
      description:
        'How the values read in the tooltip and the hidden data table. It receives each value, empty values included, with the provider locale and calendar. A null or undefined result reads "No data".',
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
      code: "import {line} from '@astryxdesign/charts';\n\nline('trend', {label: 'Trend'})",
    },
  ],
};

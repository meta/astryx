// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'referenceLine',
  displayName: 'referenceLine()',
  importPath: '@astryxdesign/charts',
  signature: 'referenceLine(options: ReferenceLineOptions): SeriesDef',
  description:
    'Creates a fixed annotation: a horizontal line at a y value, or a vertical line at an x value. Set y2 or x2 for a shaded band between the two values.',
  params: [
    {
      name: 'options',
      type: 'ReferenceLineOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.y',
      type: 'number',
      description:
        'Draws a horizontal line at this y value. Do not set it with x.',
    },
    {
      name: 'options.y2',
      type: 'number',
      description: 'Second y value. Shades a band between y and y2.',
    },
    {
      name: 'options.x',
      type: 'number | string',
      description:
        'Draws a vertical line at this x: a number on a numeric x axis, or a category name on a categorical x axis. Do not set it with y.',
    },
    {
      name: 'options.x2',
      type: 'number | string',
      description:
        'Second x value. Shades a band between x and x2; on a categorical x axis the band covers both categories whole.',
    },
    {
      name: 'options.color',
      type: 'string',
      description:
        'Line, edge and band color. It does not color the annotation label.',
      default: "'var(--color-data-neutral)'",
    },
    {
      name: 'options.strokeWidth',
      type: 'number',
      description: 'Line width in CSS pixels.',
      default: '1',
    },
    {
      name: 'options.strokeDasharray',
      type: 'string',
      description: 'Dash pattern of the line.',
      default: "'6 3'",
    },
    {
      name: 'options.label',
      type: 'string',
      description:
        'Text of an annotation label on the line, in secondary supporting text. Where it covers a bar, a dot or a line of a data series, it draws on a surface-colored backing.',
    },
    {
      name: 'options.labelPosition',
      type: "'start' | 'end'",
      description:
        'Where the label sits: along a horizontal line, or at the bottom (start) or top (end) of the plot for a vertical one.',
      default: "'end'",
    },
    {
      name: 'options.bandOpacity',
      type: 'number',
      description: 'Fill opacity of the band when y2 or x2 is set.',
      default: '0.1',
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
      code: "import {referenceLine} from '@astryxdesign/charts';\n\nreferenceLine({y: 100, label: 'Target'})",
    },
  ],
};

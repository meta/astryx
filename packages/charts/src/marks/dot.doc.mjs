// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'dot',
  displayName: 'dot()',
  importPath: '@astryxdesign/charts',
  signature: 'dot(dataKey: string, options?: DotOptions): SeriesDef',
  description:
    'Creates a dot (scatter) series: one circle per row. Rows with a missing or non-finite value are skipped.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'options',
      type: 'DotOptions',
      description: 'Settings for the mark; its fields follow.',
    },
    {
      name: 'options.color',
      type: 'string | ((datum: Record<string, unknown>, index: number) => string)',
      description: 'Dot fill, or a function that picks the fill for each row.',
      default: 'the next palette color',
    },
    {
      name: 'options.radius',
      type: 'number',
      description: 'Dot radius in CSS pixels.',
      default: '4',
    },
    {
      name: 'options.opacity',
      type: 'number',
      description: 'Fill opacity from 0 to 1.',
      default: '0.8',
    },
    {
      name: 'options.dodge',
      type: 'boolean',
      description:
        'Spread dots that share a position horizontally, so each one shows.',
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
      code: "import {dot} from '@astryxdesign/charts';\n\ndot('score', {label: 'Score', dodge: true})",
    },
  ],
};

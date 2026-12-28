// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'bar',
  displayName: 'bar()',
  importPath: '@astryxdesign/charts',
  signature: 'bar(dataKey: string, options?: BarOptions): SeriesDef',
  description:
    'Creates a bar series: on a categorical x axis, one bar per row, from the baseline to the value. On a numeric x axis it draws nothing. Bars with the same stack name stack; bars with the same group name sit side by side.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'options',
      type: 'BarOptions',
      description: 'Settings for the mark; its fields follow.',
    },
    {
      name: 'options.color',
      type: 'string | ((datum: Record<string, unknown>, index: number) => string)',
      description: 'Bar fill, or a function that picks the fill for each row.',
      default: 'the next palette color',
    },
    {
      name: 'options.opacity',
      type: 'number',
      description: 'Fill opacity from 0 to 1.',
      default: '1',
    },
    {
      name: 'options.radius',
      type: 'number',
      description:
        "Corner radius in CSS pixels of the bar's end away from the baseline: the top of a positive bar, the bottom of a negative one. It is capped at half the bar's width and height. In a stack, only the outer segment rounds, and no segment rounds where the stack's values mix signs.",
      default:
        "the theme's --radius-inner, capped and rounded down to a whole pixel",
    },
    {
      name: 'options.stack',
      type: 'string',
      description:
        'Stack name. Bars with the same name stack on each other. When a group holds two or more stacks, the tooltip card heads each stack’s rows with this name as written, so use readable, translated text.',
    },
    {
      name: 'options.group',
      type: 'string',
      description:
        'Group name. Bars, or stacks, with the same group sit side by side in each category.',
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
      code: "import {bar, currency} from '@astryxdesign/charts';\n\nbar('revenue', {label: 'Revenue', formatValue: currency('$')})",
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'area',
  displayName: 'area()',
  importPath: '@astryxdesign/charts',
  signature: 'area(dataKey: string, options?: AreaOptions): SeriesDef',
  description:
    'Creates an area series: the region between the baseline and the value of each row. In an unstacked area, a missing or null value leaves a gap; in a stack, null counts as 0 and a missing value leaves a gap.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'color',
      type: 'string',
      description: 'Fill and stroke color.',
      default: 'the next palette color',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Fill opacity from 0 to 1.',
      default: '0.3',
    },
    {
      name: 'curve',
      type: "'linear' | 'monotone' | 'natural' | 'step'",
      description:
        "How points join. 'linear' draws straight segments, so each value reads as a point; 'monotone' and 'natural' draw smoothed values between the points.",
      default: "'linear'",
    },
    {
      name: 'stack',
      type: 'string',
      description: 'Stack name. Areas with the same name stack on each other.',
    },
    {
      name: 'gradient',
      type: 'boolean',
      description: 'Fill with a vertical gradient instead of a flat color.',
      default: 'false',
    },
    {
      name: 'stroke',
      type: 'boolean',
      description: 'Draw the line along the top of the area.',
      default: 'true',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Series name in the legend and the tooltip. Chart also builds its default accessible name from the series labels.',
      default: 'the dataKey',
    },
    {
      name: 'formatValue',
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
      code: "import {area} from '@astryxdesign/charts';\n\narea('visits', {label: 'Visits', stack: 'traffic'})",
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'dotGLInteractive',
  displayName: 'dotGLInteractive()',
  importPath: '@astryxdesign/charts',
  signature:
    'dotGLInteractive(dataKey: string, options: DotGLInteractiveOptions): SeriesDef',
  description:
    'Creates a WebGL scatter series like dotGL() whose dots the chart tooltip can pick. It draws no hover of its own: with Chart’s tooltip on, on a chart whose primary series are all dot marks, a mouse or a hovering pen gets the card of the eligible dot nearest the pointer, within its radius plus 8 px. A dot drawn for a missing value is never picked. Like dotGL(), it draws a missing, null or non-numeric value at y = 0.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'options',
      type: 'DotGLInteractiveOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.color',
      type: 'string',
      description:
        'Dot color as a hex string, such as #2563eb. A #RGB or #RRGGBB color is also the series color the legend and tooltip show; any other string, such as a hex color without #, keeps a palette color there.',
      required: true,
    },
    {
      name: 'options.size',
      type: 'number',
      description: 'Dot diameter in CSS pixels.',
      default: '6',
    },
    {
      name: 'options.opacity',
      type: 'number',
      description: 'Opacity from 0 to 1.',
      default: '0.8',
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
      code: "import {Chart, dotGLInteractive} from '@astryxdesign/charts';\n\n<Chart\n  data={rows}\n  xKey=\"time\"\n  series={[dotGLInteractive('latency', {color: '#2563eb'})]}\n  tooltip={{render: (x, values) => `${values[0]?.value} ms`}}\n/>;",
    },
  ],
};

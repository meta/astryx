// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'dotGL',
  displayName: 'dotGL()',
  importPath: '@astryxdesign/charts',
  signature: 'dotGL(dataKey: string, options: DotGLOptions): SeriesDef',
  description:
    'Creates a scatter series drawn with WebGL in one draw call, for datasets too large for SVG dots. Like dot(), it draws no dot for a row whose value is not a finite number.',
  params: [
    {
      name: 'dataKey',
      type: 'string',
      description: 'Field read from each data row for the y value.',
      required: true,
    },
    {
      name: 'options',
      type: 'DotGLOptions',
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
      code: "import {dotGL} from '@astryxdesign/charts';\n\ndotGL('latency', {color: '#2563eb'})",
    },
  ],
};

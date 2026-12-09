// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'dotGL',
  displayName: 'dotGL()',
  importPath: '@astryxdesign/charts',
  signature: 'dotGL(dataKey: string, options: DotGLOptions): SeriesDef',
  description:
    'Creates a scatter series drawn with WebGL in one draw call, for datasets too large for SVG dots. A missing, null or non-numeric value is drawn at y = 0, unlike dot().',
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
      description: 'Dot color as a hex string, such as #2563eb.',
      required: true,
    },
    {
      name: 'size',
      type: 'number',
      description: 'Dot diameter in CSS pixels.',
      default: '6',
    },
    {
      name: 'opacity',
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

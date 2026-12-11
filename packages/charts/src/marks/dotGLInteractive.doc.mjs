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
    'Creates a WebGL scatter series like dotGL() that also finds the dot under the pointer and shows a tooltip for it. Like dotGL(), it draws a missing, null or non-numeric value at y = 0.',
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
      description: 'Dot color as a hex string, such as #2563eb.',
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
    {
      name: 'options.renderTooltip',
      type: '(datum: Record<string, unknown>, index: number) => ReactNode',
      description: 'Renders the tooltip content for the hovered row.',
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
      code: "import {dotGLInteractive} from '@astryxdesign/charts';\n\ndotGLInteractive('latency', {\n  color: '#2563eb',\n  renderTooltip: datum => `${datum.latency} ms`,\n})",
    },
  ],
};

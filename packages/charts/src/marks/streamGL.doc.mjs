// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'streamGL',
  displayName: 'streamGL()',
  importPath: '@astryxdesign/charts',
  signature: 'streamGL(options: StreamGLOptions): SeriesDef',
  description:
    "Creates a streaming line drawn with WebGL. You push points through a handle instead of the chart's data, and the line keeps the most recent points. The line maps each pushed point through the chart's scales, and a push does not change them: set xDomain and yDomain on the Chart, and move xDomain to scroll the window. Without them, and with empty data, the line draws nothing.",
  params: [
    {
      name: 'options',
      type: 'StreamGLOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.color',
      type: 'string',
      description:
        'Line color as a hex string, such as #2563eb. A #RGB or #RRGGBB color is also the series color the derived legend shows; streamGL adds no tooltip row or hover ring. Any other string, such as a hex color without #, keeps a palette color in the legend.',
      required: true,
    },
    {
      name: 'options.bufferSize',
      type: 'number',
      description:
        'How many of the most recent points the line keeps. A change resets the stream.',
      default: '500',
    },
    {
      name: 'options.lineWidth',
      type: 'number',
      description:
        'Line width passed to WebGL, in drawing-buffer pixels. Most browsers draw only width 1.',
      default: '2',
    },
    {
      name: 'options.opacity',
      type: 'number',
      description: 'Opacity from 0 to 1.',
      default: '1',
    },
    {
      name: 'options.handleRef',
      type: 'Ref<StreamGLHandle>',
      description:
        'Receives the handle: push(x, y) adds a point and clear() removes all points. Takes an object ref or a callback ref.',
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
      code: "import {useRef} from 'react';\nimport {streamGL, type StreamGLHandle} from '@astryxdesign/charts';\n\n// Inside a component:\nconst stream = useRef<StreamGLHandle>(null);\n// Later: stream.current?.push(Date.now(), value);\nconst series = [streamGL({color: '#2563eb', handleRef: stream})];",
    },
  ],
};

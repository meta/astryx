// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'streamGL',
  displayName: 'streamGL()',
  importPath: '@astryxdesign/charts',
  signature: 'streamGL(options: StreamGLOptions): SeriesDef',
  description:
    "Creates a streaming line drawn with WebGL. You push points through a handle instead of the chart's data, and the line keeps the most recent points. Set xDomain and yDomain on the Chart so the window does not move with each push.",
  params: [
    {
      name: 'color',
      type: 'string',
      description: 'Line color as a hex string, such as #2563eb.',
      required: true,
    },
    {
      name: 'bufferSize',
      type: 'number',
      description:
        'How many of the most recent points the line keeps. A change resets the stream.',
      default: '500',
    },
    {
      name: 'lineWidth',
      type: 'number',
      description: 'Line width in CSS pixels.',
      default: '2',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Opacity from 0 to 1.',
      default: '1',
    },
    {
      name: 'handleRef',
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

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useChartRange',
  displayName: 'useChartRange',
  group: 'Charts',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['ChartStreamGL'],
  params: [
    {
      name: 'options.xWindow',
      type: 'number',
      description:
        'Width of the visible x window, in x units. The x domain is [x - xWindow, x] for the latest x once x reaches xWindow, and starts at 0 before that.',
      required: true,
    },
    {
      name: 'options.yDomain',
      type: '[number, number]',
      description: 'Fixed y domain. When set, the y range is not tracked.',
    },
    {
      name: 'options.yPadding',
      type: 'number',
      description:
        'Padding added above the maximum and below the minimum of a tracked y range, as a fraction of the range.',
      default: '0.1',
    },
    {
      name: 'options.yCenter',
      type: 'boolean',
      description: 'Keeps a tracked y domain symmetric around 0.',
      default: 'false',
    },
  ],
  returns: [
    {
      name: 'xDomain / yDomain',
      type: '[number, number]',
      description:
        'The current domains; pass them to the Chart’s xDomain and yDomain.',
    },
    {
      name: 'push',
      type: '(x: number, y: number, streamRef?: RefObject<ChartStreamGLHandle | null>) => void',
      description:
        'Adds a point and updates the domains at once, and also pushes the point to a ChartStreamGL handle when one is given.',
    },
    {
      name: 'reset',
      type: '() => void',
      description: 'Clears the tracked range.',
    },
  ],
  usage: {
    description:
      'Tracks a sliding x window and the y range of streamed points, and returns the domains for a streaming Chart from @astryxdesign/lab. Each push updates the domains in the same update, so the drawn line never runs outside the axes.',
  },
};

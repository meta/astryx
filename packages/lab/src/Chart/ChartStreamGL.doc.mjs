// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartStreamGL',
  displayName: 'Chart Stream GL',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'A WebGL line for live data. Points do not come from the Chart’s data: push them through the `handleRef` handle (push(x, y), clear()). The line keeps the last `bufferSize` points in a ring buffer and maps them with the Chart’s scales, so update the Chart’s xDomain and yDomain as points arrive; useChartRange tracks them for you.',
  },
  props: [
    {
      name: 'color',
      type: 'string',
      description: 'Line color as a hex string.',
      required: true,
    },
    {
      name: 'handleRef',
      type: 'Ref<ChartStreamGLHandle>',
      description:
        'Receives the handle that streams the data: push(x, y) adds a point and clear() removes all points.',
    },
    {
      name: 'bufferSize',
      type: 'number',
      description: 'Number of most recent points kept and drawn.',
      default: '500',
    },
    {
      name: 'lineWidth',
      type: 'number',
      description: 'Line width in pixels.',
      default: '2',
    },
    {
      name: 'opacity',
      type: 'number',
      description: 'Line opacity, from 0 to 1.',
      default: '1',
    },
    {
      name: 'ref',
      type: 'Ref<SVGGElement>',
      description: 'Ref to the svg group the canvas is positioned from.',
    },
  ],
  examples: [
    {
      label: 'Streaming line',
      kind: 'setup',
      code: `import type {ChartStreamGLHandle} from '@astryxdesign/lab';

const streamRef = useRef<ChartStreamGLHandle>(null);
const {xDomain, yDomain, push} = useChartRange({xWindow: 300});
// For each new sample: push(t, value, streamRef);

<Chart data={[]} xKey="t" yKeys={[]} xDomain={xDomain} yDomain={yDomain}>
  <ChartAxis position="left" />
  <ChartStreamGL handleRef={streamRef} color="#0171E3" />
</Chart>`,
    },
  ],
  components: [
    {
      name: 'useChartRange',
      displayName: 'useChartRange',
      description:
        'Tracks a sliding x window and the y range of streamed points, and returns the domains for the Chart. Each push updates the domains in the same update, so the line never runs outside the axes.',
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
            'Adds a point, updates the domains, and also pushes the point to a ChartStreamGL handle when one is given.',
        },
        {
          name: 'reset',
          type: '() => void',
          description: 'Clears the tracked range.',
        },
      ],
      relatedComponents: ['ChartStreamGL'],
    },
  ],
};

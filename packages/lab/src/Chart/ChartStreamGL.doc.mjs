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
      code: `const streamRef = useRef<ChartStreamGLHandle>(null);
const {xDomain, yDomain, push} = useChartRange({xWindow: 300});
// For each new sample: push(t, value, streamRef);

<Chart data={[]} xKey="t" yKeys={[]} xDomain={xDomain} yDomain={yDomain}>
  <ChartAxis position="left" />
  <ChartStreamGL handleRef={streamRef} color="#0171E3" />
</Chart>`,
    },
  ],
};

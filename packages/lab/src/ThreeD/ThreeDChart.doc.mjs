// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDChart',
  displayName: '3D Chart',
  group: 'ThreeD',
  category: 'Data Visualization',
  keywords: ['3d', 'three', 'scatter', 'surface', 'chart'],
  usage: {
    description:
      'A 3D chart container that projects three numeric data keys into a perspective view drawn in SVG (or WebGL for ThreeDScatterGL). The y key is the vertical axis and the z key the depth. Compose the chart from ThreeDGrid, ThreeDAxis and a mark (ThreeDScatter, ThreeDScatterGL, ThreeDBar or ThreeDSurface), which read the projection from the chart and work only inside it. With `interactive`, dragging or the arrow keys rotate the camera. The width follows the container.',
    accessibility: [
      {
        name: 'Accessible name',
        description:
          'The svg has role="img" and is named by `label`, or by an English default built from the keys.',
      },
      {
        name: 'Keyboard',
        description:
          'With `interactive` or `autoRotate`, the chart is a Tab stop. The arrow keys rotate an interactive chart; focus pauses the automatic rotation.',
      },
    ],
  },
  props: [
    {
      name: 'data',
      type: 'Record<string, unknown>[]',
      description:
        'The dataset: objects with numeric values for the three keys.',
      required: true,
    },
    {
      name: 'xKey',
      type: 'string',
      description: 'Data key of the horizontal x value.',
      required: true,
    },
    {
      name: 'yKey',
      type: 'string',
      description: 'Data key of the vertical y value.',
      required: true,
    },
    {
      name: 'zKey',
      type: 'string',
      description: 'Data key of the depth z value.',
      required: true,
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: 'The chart content: ThreeDGrid, ThreeDAxis and the marks.',
      required: true,
    },
    {
      name: 'xDomain',
      type: '[number, number]',
      description: 'Explicit x domain. Defaults to the data extent.',
    },
    {
      name: 'yDomain',
      type: '[number, number]',
      description: 'Explicit y domain. Defaults to the data extent.',
    },
    {
      name: 'zDomain',
      type: '[number, number]',
      description: 'Explicit z domain. Defaults to the data extent.',
    },
    {
      name: 'height',
      type: 'number',
      description: 'Height in pixels. The width fills the container.',
      default: '400',
    },
    {
      name: 'azimuth',
      type: 'number',
      description:
        'Initial camera rotation around the vertical axis, in degrees.',
      default: '35',
    },
    {
      name: 'elevation',
      type: 'number',
      description:
        'Initial camera angle above the horizontal plane, in degrees.',
      default: '25',
    },
    {
      name: 'interactive',
      type: 'boolean',
      description:
        'Lets people rotate the camera by dragging, or with the arrow keys (10° a press) when the chart has focus. It also sets touch-action: none.',
      default: 'false',
    },
    {
      name: 'autoRotate',
      type: 'number',
      description:
        'Automatic rotation speed in degrees per frame; 0 turns it off. Rotation pauses while the chart is hovered or focused and is off when the user prefers reduced motion.',
      default: '0',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Accessible name of the chart. Defaults to an English name built from the keys, such as "3D chart of sales by month and region".',
    },
  ],
  examples: [
    {
      label: '3D scatter',
      code: `<ThreeDChart
  data={[
    {x: 1, y: 3, z: 2},
    {x: 2, y: 5, z: 1},
    {x: 3, y: 2, z: 3},
  ]}
  xKey="x"
  yKey="y"
  zKey="z"
  label="Samples"
  interactive>
  <ThreeDGrid />
  <ThreeDAxis />
  <ThreeDScatter color="#0171E3" />
</ThreeDChart>`,
    },
  ],
  components: [
    {
      name: 'ThreeDGrid',
    },
    {
      name: 'ThreeDAxis',
    },
    {
      name: 'use3D',
      displayName: 'use3D',
      description:
        'Reads the nearest ThreeDChart’s projection, for a custom mark inside a ThreeDChart. Throws when called outside a ThreeDChart.',
      returns: [
        {
          name: 'project',
          type: '(x: number, y: number, z: number) => ProjectedPoint',
          description:
            'Projects a point with each coordinate normalized to 0–1 to {px, py, depth}; sort by depth to draw far shapes first.',
        },
        {
          name: 'normalize',
          type: '(value: number, domain: [number, number]) => number',
          description: 'Maps a data value into 0–1 within a domain.',
        },
        {
          name: 'xDomain / yDomain / zDomain',
          type: '[number, number]',
          description: 'The domains of the three keys.',
        },
        {
          name: 'data / xKey / yKey / zKey',
          type: 'Record<string, unknown>[] / string',
          description: 'The dataset and keys given to the chart.',
        },
        {
          name: 'width / height',
          type: 'number',
          description: 'Plot size in pixels.',
        },
        {
          name: 'camera',
          type: 'Camera',
          description: 'The current azimuth and elevation in degrees.',
        },
      ],
      relatedComponents: ['ThreeDChart'],
    },
  ],
};

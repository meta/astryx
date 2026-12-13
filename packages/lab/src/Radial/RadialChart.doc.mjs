// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RadialChart',
  displayName: 'Radial Chart',
  group: 'Radial',
  category: 'Data Visualization',
  keywords: ['radar', 'spider', 'pie', 'donut', 'chart'],
  usage: {
    description:
      'A circular chart container with two modes. Spider (radar) mode: pass `axes`, the numeric keys to compare; each data row is one series, drawn with RadialArea, and each axis is scaled from 0 (or its minimum, if lower) to its maximum. Pie mode: pass `valueKey` (and `labelKey`) without `axes`; each row is one slice, drawn with RadialSlice, and `innerRadius` above 0 makes a donut. Children read the layout from the chart, so RadialGrid, RadialAxis, RadialArea, RadialSlice and RadialTooltip work only inside it. The width follows the container.',
    accessibility: [
      {
        name: 'Accessible name',
        description:
          'The svg has role="img" and is named by `label`, or by an English default built from the mode and keys.',
      },
      {
        name: 'Data table',
        description:
          'For up to 100 values (rows times axes in spider mode, slices in pie mode), the chart also renders a visually hidden table of the values.',
      },
    ],
  },
  props: [
    {
      name: 'data',
      type: 'Record<string, unknown>[]',
      description:
        'The dataset. In spider mode each row is a series; in pie mode each row is a slice.',
      required: true,
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'The chart content: RadialGrid, RadialAxis, RadialArea, RadialSlice and RadialTooltip.',
      required: true,
    },
    {
      name: 'axes',
      type: 'string[]',
      description:
        'Spider mode: the numeric keys, one axis each. Setting it selects spider mode.',
    },
    {
      name: 'valueKey',
      type: 'string',
      description: 'Pie mode: data key of each slice’s numeric value.',
    },
    {
      name: 'labelKey',
      type: 'string',
      description: 'Pie mode: data key of each slice’s label.',
    },
    {
      name: 'height',
      type: 'number',
      description: 'Height in pixels. The width fills the container.',
      default: '400',
    },
    {
      name: 'innerRadius',
      type: 'number',
      description:
        'Inner radius as a fraction of the outer radius, from 0 to 1. 0 draws a full pie or spider; about 0.6 draws a donut.',
      default: '0',
    },
    {
      name: 'padAngle',
      type: 'number',
      description: 'Gap between pie slices, in radians.',
      default: '0.02',
    },
    {
      name: 'interactive',
      type: 'boolean',
      description:
        'Sets touch-action: none, so touch gestures go to the chart (for RadialTooltip) instead of scrolling the page.',
      default: 'false',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Accessible name of the chart. Defaults to an English name built from the mode and keys, such as "Radar chart of speed, handling" or "Pie chart of revenue".',
    },
  ],
  examples: [
    {
      label: 'Donut chart',
      code: `<RadialChart
  data={[
    {region: 'North', revenue: 40},
    {region: 'South', revenue: 25},
    {region: 'West', revenue: 35},
  ]}
  valueKey="revenue"
  labelKey="region"
  innerRadius={0.6}
  label="Revenue by region"
  interactive>
  <RadialSlice colors={['#0171E3', '#0FA37F', '#F5A524']} />
  <RadialTooltip />
</RadialChart>`,
    },
    {
      label: 'Spider chart',
      code: `<RadialChart
  data={[
    {model: 'A', speed: 8, handling: 6, comfort: 7},
    {model: 'B', speed: 6, handling: 8, comfort: 5},
  ]}
  axes={['speed', 'handling', 'comfort']}>
  <RadialGrid />
  <RadialAxis />
  <RadialArea dataKey="A" color="#0171E3" dots />
  <RadialArea dataKey="B" color="#0FA37F" />
</RadialChart>`,
    },
  ],
  components: [
    {
      name: 'RadialGrid',
    },
    {
      name: 'RadialAxis',
    },
    {
      name: 'RadialArea',
    },
    {
      name: 'RadialSlice',
    },
    {
      name: 'RadialTooltip',
    },
    {
      name: 'useRadial',
      displayName: 'useRadial',
      description:
        'Reads the nearest RadialChart’s layout, for a custom mark inside a RadialChart. Throws when called outside a RadialChart.',
      returns: [
        {
          name: 'cx / cy / radius / innerRadius',
          type: 'number',
          description: 'Center and radii in pixels.',
        },
        {
          name: 'data / mode',
          type: "Record<string, unknown>[] / 'spider' | 'pie'",
          description: 'The dataset and the chart mode.',
        },
        {
          name: 'axes / angleByAxis / radiusScale / axisDomains',
          type: 'spider mode only',
          description:
            'The axis keys, each axis angle in radians, a function from a 0–1 value to a distance from the center, and each axis domain.',
        },
        {
          name: 'slices',
          type: 'Array<{key, value, startAngle, endAngle, percentage}>',
          description: 'Pie mode only: the computed slices.',
        },
      ],
      relatedComponents: ['RadialChart'],
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RadialSlice',
  subComponentOf: 'RadialChart',
  displayName: 'Radial Slice',
  description: 'The slices of a pie or donut chart, with percentage labels.',
  props: [
    {
      name: 'colors',
      type: 'string[]',
      description:
        'Slice colors, used in order and repeated when there are more slices, such as useChartColors().categorical(n).',
      required: true,
    },
    {
      name: 'cornerRadius',
      type: 'number',
      description: 'Corner radius of the slices, in pixels.',
      default: '0',
    },
    {
      name: 'labels',
      type: 'boolean',
      description: 'Shows each slice’s percentage.',
      default: 'true',
    },
    {
      name: 'labelThreshold',
      type: 'number',
      description: 'Smallest percentage that gets a label.',
      default: '5',
    },
  ],
};

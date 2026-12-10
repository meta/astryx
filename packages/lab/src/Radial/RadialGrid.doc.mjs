// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RadialGrid',
  subComponentOf: 'RadialChart',
  displayName: 'Radial Grid',
  description: 'Concentric polygon rings along the axes of a spider chart.',
  props: [
    {
      name: 'rings',
      type: 'number',
      description: 'Number of rings.',
      default: '5',
    },
  ],
};

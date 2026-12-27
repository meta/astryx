// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'RadialAxis',
  subComponentOf: 'RadialChart',
  displayName: 'Radial Axis',
  description: 'Spoke lines and axis-key labels for a spider chart.',
  props: [
    {
      name: 'labelOffset',
      type: 'number',
      description: 'Distance of the labels outside the outer ring, in pixels.',
      default: '16',
    },
  ],
};

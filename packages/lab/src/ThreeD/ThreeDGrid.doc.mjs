// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDGrid',
  subComponentOf: 'ThreeDChart',
  displayName: '3D Grid',
  description: 'A grid on the floor plane of a ThreeDChart.',
  props: [
    {
      name: 'divisions',
      type: 'number',
      description: 'Number of grid divisions along each axis.',
      default: '5',
    },
  ],
};

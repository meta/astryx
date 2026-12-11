// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ThreeDAxis',
  subComponentOf: 'ThreeDChart',
  displayName: '3D Axis',
  description:
    'The three axis lines of a ThreeDChart, each labeled with its key and domain, such as "price [0-100]".',
  props: [
    {
      name: 'labels',
      type: 'boolean',
      description: 'Shows the key and domain label at the end of each axis.',
      default: 'true',
    },
  ],
};

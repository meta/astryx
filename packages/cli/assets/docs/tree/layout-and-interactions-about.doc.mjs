// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/layout-and-interactions/layout-and-interactions-about`: what the page will
 * cover, and where published docs cover related ground until its guides are
 * written.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'layout-and-interactions-about',
  title: 'About this page',
  placement: {
    parent: 'namespace:layout-and-interactions',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description: 'About the Layout & interactions page.',
  sections: [
    {
      id: 'layout-and-interactions-about',
      title: 'About this page',
      content: [
        {
          type: 'prose',
          text: 'This page will cover how charts respond to the size of their container, to the amount of data, and to pointer, touch and keyboard input. Meanwhile, the [Chart component docs](https://github.com/meta/astryx/blob/main/packages/charts/src/Chart.doc.mjs) describe the tooltip and interaction props. For page layout across screen widths, see {@link generic:responsive}.',
        },
      ],
    },
  ],
};

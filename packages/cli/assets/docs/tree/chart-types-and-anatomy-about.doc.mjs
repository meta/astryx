// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types-and-anatomy/chart-types-and-anatomy-about`: what the page will
 * cover, and where published docs cover related ground until its guides are
 * written.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-types-and-anatomy-about',
  title: 'About this page',
  placement: {
    parent: 'namespace:chart-types-and-anatomy',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description: 'About the Chart types & anatomy page.',
  sections: [
    {
      id: 'chart-types-and-anatomy-about',
      title: 'About this page',
      content: [
        {
          type: 'prose',
          text: 'This page will cover when to use a chart, how to pick a chart type, and what each part of a chart does. Until it is written, the [Chart component docs](https://github.com/meta/astryx/blob/main/packages/charts/src/Chart.doc.mjs) show the parts a chart renders and every prop.',
        },
      ],
    },
  ],
};

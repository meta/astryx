// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/accessibility-about`: what the page will
 * cover, and where published docs cover related ground until its guides are
 * written.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'accessibility-about',
  title: 'About this page',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description: 'About the Accessibility page.',
  sections: [
    {
      id: 'accessibility-about',
      title: 'About this page',
      content: [
        {
          type: 'prose',
          text: "This page will cover how to make charts work with screen readers, keyboards and other assistive technology. For now, the accessibility notes in the [Chart component docs](https://github.com/meta/astryx/blob/main/packages/charts/src/Chart.doc.mjs) explain the chart's accessible name and its hidden data table for small datasets.",
        },
      ],
    },
  ],
};

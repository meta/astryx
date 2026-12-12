// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/references-about`: what the page will
 * cover, and where published docs cover related ground until its guides are
 * written.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'references-about',
  title: 'About this page',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description: 'About the References page.',
  sections: [
    {
      id: 'references-about',
      title: 'About this page',
      content: [
        {
          type: 'prose',
          text: 'This page will collect the token and API reference for charts in one place. For now, {@link generic:tokens-data} lists the data visualization tokens, and the [Chart component docs](https://github.com/meta/astryx/blob/main/packages/charts/src/Chart.doc.mjs) list the chart props.',
        },
      ],
    },
  ],
};

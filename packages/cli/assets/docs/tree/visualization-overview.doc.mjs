// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/visualization-overview`: the Data
 * visualization overview, which names its five sub-pages.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'visualization-overview',
  title: 'Overview',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 0},
  category: 'guide',
  description:
    'The Data visualization pages: chart types and anatomy, foundations, layout and interactions, accessibility, and token reference.',
  sections: [
    {
      id: 'overview',
      title: 'Overview',
      content: [
        {
          type: 'prose',
          text: 'These guides help you build charts that are accurate, readable, and accessible, whether you’re building them yourself or working with an agent. The guidance applies to [Astryx Charts](https://github.com/meta/astryx/tree/main/packages/charts) and to charts built with other libraries.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Chart types & anatomy: {@link namespace:chart-types-and-anatomy}',
            'Colors & styling: {@link namespace:foundations}',
            'Layout & interactions: {@link namespace:layout-and-interactions}',
            'Accessibility: {@link namespace:accessibility}',
            'Token reference: {@link namespace:references}',
          ],
        },
      ],
    },
  ],
};

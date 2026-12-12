// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-reference-colors`: the data color for neutral comparison.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-reference-colors',
  title: 'Reference',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 30,
  },
  category: 'guide',
  description: 'The data color token for a neutral comparison.',
  keywords: ['reference color', 'neutral data color'],
  sections: [
    {
      id: 'reference',
      title: 'Reference',
      content: [
        {
          type: 'table',
          headers: ['Token', 'Role', 'Core default (light)', 'Core default (dark)'],
          rows: [
            [
              '`--color-data-neutral`',
              'Neutral comparison',
              '{@swatch --color-data-neutral light}',
              '{@swatch --color-data-neutral dark}',
            ],
          ],
        },
      ],
    },
  ],
};

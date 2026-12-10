// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-categorical-colors`: the categorical data colors, one per series.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-categorical-colors',
  title: 'Categorical',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description: 'The categorical data color tokens, one per series.',
  keywords: ['categorical colors', 'series colors', 'chart palette'],
  sections: [
    {
      id: 'categorical',
      title: 'Categorical',
      content: [
        {
          type: 'prose',
          text: 'Each token’s light and dark value is in {@link generic:tokens-data}.',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-categorical-blue`'],
            ['`--color-data-categorical-orange`'],
            ['`--color-data-categorical-purple`'],
            ['`--color-data-categorical-green`'],
            ['`--color-data-categorical-pink`'],
            ['`--color-data-categorical-cyan`'],
            ['`--color-data-categorical-red`'],
            ['`--color-data-categorical-teal`'],
            ['`--color-data-categorical-brown`'],
            ['`--color-data-categorical-indigo`'],
          ],
        },
      ],
    },
  ],
};

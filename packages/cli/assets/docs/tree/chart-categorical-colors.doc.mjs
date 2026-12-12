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
          headers: ['Token', 'Core default (light)', 'Core default (dark)'],
          rows: [
            [
              '`--color-data-categorical-blue`',
              '{@swatch --color-data-categorical-blue light}',
              '{@swatch --color-data-categorical-blue dark}',
            ],
            [
              '`--color-data-categorical-orange`',
              '{@swatch --color-data-categorical-orange light}',
              '{@swatch --color-data-categorical-orange dark}',
            ],
            [
              '`--color-data-categorical-purple`',
              '{@swatch --color-data-categorical-purple light}',
              '{@swatch --color-data-categorical-purple dark}',
            ],
            [
              '`--color-data-categorical-green`',
              '{@swatch --color-data-categorical-green light}',
              '{@swatch --color-data-categorical-green dark}',
            ],
            [
              '`--color-data-categorical-pink`',
              '{@swatch --color-data-categorical-pink light}',
              '{@swatch --color-data-categorical-pink dark}',
            ],
            [
              '`--color-data-categorical-cyan`',
              '{@swatch --color-data-categorical-cyan light}',
              '{@swatch --color-data-categorical-cyan dark}',
            ],
            [
              '`--color-data-categorical-red`',
              '{@swatch --color-data-categorical-red light}',
              '{@swatch --color-data-categorical-red dark}',
            ],
            [
              '`--color-data-categorical-teal`',
              '{@swatch --color-data-categorical-teal light}',
              '{@swatch --color-data-categorical-teal dark}',
            ],
            [
              '`--color-data-categorical-brown`',
              '{@swatch --color-data-categorical-brown light}',
              '{@swatch --color-data-categorical-brown dark}',
            ],
            [
              '`--color-data-categorical-indigo`',
              '{@swatch --color-data-categorical-indigo light}',
              '{@swatch --color-data-categorical-indigo dark}',
            ],
          ],
        },
      ],
    },
  ],
};

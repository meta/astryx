// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-diverging-colors`: diverging scales built from the data color ramps.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-diverging-colors',
  title: 'Diverging',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 50,
  },
  category: 'guide',
  description:
    'Diverging scales built from the data color ramps: cold to warm, and negative to positive.',
  keywords: [
    'diverging colors',
    'diverging scale',
    'cold to warm',
    'gains and losses',
  ],
  sections: [
    {
      id: 'diverging',
      title: 'Diverging',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Cold / Warm',
        },
        {
          type: 'prose',
          text: 'Blue is colder than normal, the light neutral is normal, and red is warmer than normal.',
        },
        {
          type: 'table',
          headers: ['Token', 'Core default (light)', 'Core default (dark)'],
          rows: [
            [
              '`--color-data-blue-5`',
              '{@swatch --color-data-blue-5 light}',
              '{@swatch --color-data-blue-5 dark}',
            ],
            [
              '`--color-data-blue-4`',
              '{@swatch --color-data-blue-4 light}',
              '{@swatch --color-data-blue-4 dark}',
            ],
            [
              '`--color-data-blue-3`',
              '{@swatch --color-data-blue-3 light}',
              '{@swatch --color-data-blue-3 dark}',
            ],
            [
              '`--color-data-blue-2`',
              '{@swatch --color-data-blue-2 light}',
              '{@swatch --color-data-blue-2 dark}',
            ],
            [
              '`--color-data-blue-1`',
              '{@swatch --color-data-blue-1 light}',
              '{@swatch --color-data-blue-1 dark}',
            ],
            [
              '`--color-data-gray-1`',
              '{@swatch --color-data-gray-1 light}',
              '{@swatch --color-data-gray-1 dark}',
            ],
            [
              '`--color-data-red-1`',
              '{@swatch --color-data-red-1 light}',
              '{@swatch --color-data-red-1 dark}',
            ],
            [
              '`--color-data-red-2`',
              '{@swatch --color-data-red-2 light}',
              '{@swatch --color-data-red-2 dark}',
            ],
            [
              '`--color-data-red-3`',
              '{@swatch --color-data-red-3 light}',
              '{@swatch --color-data-red-3 dark}',
            ],
            [
              '`--color-data-red-4`',
              '{@swatch --color-data-red-4 light}',
              '{@swatch --color-data-red-4 dark}',
            ],
            [
              '`--color-data-red-5`',
              '{@swatch --color-data-red-5 light}',
              '{@swatch --color-data-red-5 dark}',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Negative / Positive',
        },
        {
          type: 'prose',
          text: 'Red shows losses, the light neutral shows no change, and shamrock shows gains.',
        },
        {
          type: 'table',
          headers: ['Token', 'Core default (light)', 'Core default (dark)'],
          rows: [
            [
              '`--color-data-red-5`',
              '{@swatch --color-data-red-5 light}',
              '{@swatch --color-data-red-5 dark}',
            ],
            [
              '`--color-data-red-4`',
              '{@swatch --color-data-red-4 light}',
              '{@swatch --color-data-red-4 dark}',
            ],
            [
              '`--color-data-red-3`',
              '{@swatch --color-data-red-3 light}',
              '{@swatch --color-data-red-3 dark}',
            ],
            [
              '`--color-data-red-2`',
              '{@swatch --color-data-red-2 light}',
              '{@swatch --color-data-red-2 dark}',
            ],
            [
              '`--color-data-red-1`',
              '{@swatch --color-data-red-1 light}',
              '{@swatch --color-data-red-1 dark}',
            ],
            [
              '`--color-data-gray-1`',
              '{@swatch --color-data-gray-1 light}',
              '{@swatch --color-data-gray-1 dark}',
            ],
            [
              '`--color-data-shamrock-1`',
              '{@swatch --color-data-shamrock-1 light}',
              '{@swatch --color-data-shamrock-1 dark}',
            ],
            [
              '`--color-data-shamrock-2`',
              '{@swatch --color-data-shamrock-2 light}',
              '{@swatch --color-data-shamrock-2 dark}',
            ],
            [
              '`--color-data-shamrock-3`',
              '{@swatch --color-data-shamrock-3 light}',
              '{@swatch --color-data-shamrock-3 dark}',
            ],
            [
              '`--color-data-shamrock-4`',
              '{@swatch --color-data-shamrock-4 light}',
              '{@swatch --color-data-shamrock-4 dark}',
            ],
            [
              '`--color-data-shamrock-5`',
              '{@swatch --color-data-shamrock-5 light}',
              '{@swatch --color-data-shamrock-5 dark}',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Use red and green when the chart shows the sign without color, such as bars on either side of zero with + and − labels. For a heatmap, where color does more of the work, consider blue and orange: they are easier to tell apart in red–green color-blindness simulations, although their palest shades are still close.',
        },
      ],
    },
  ],
};

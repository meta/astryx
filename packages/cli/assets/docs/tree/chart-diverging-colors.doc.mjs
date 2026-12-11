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
    'Diverging scales built from the data color ramps: cold to warm, and positive to negative.',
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
          headers: ['Token'],
          rows: [
            ['`--color-data-blue-5`'],
            ['`--color-data-blue-4`'],
            ['`--color-data-blue-3`'],
            ['`--color-data-blue-2`'],
            ['`--color-data-blue-1`'],
            ['`--color-data-gray-1`'],
            ['`--color-data-red-1`'],
            ['`--color-data-red-2`'],
            ['`--color-data-red-3`'],
            ['`--color-data-red-4`'],
            ['`--color-data-red-5`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Positive / Negative',
        },
        {
          type: 'prose',
          text: 'Shamrock shows gains, the light neutral shows no change, and red shows losses.',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-shamrock-5`'],
            ['`--color-data-shamrock-4`'],
            ['`--color-data-shamrock-3`'],
            ['`--color-data-shamrock-2`'],
            ['`--color-data-shamrock-1`'],
            ['`--color-data-gray-1`'],
            ['`--color-data-red-1`'],
            ['`--color-data-red-2`'],
            ['`--color-data-red-3`'],
            ['`--color-data-red-4`'],
            ['`--color-data-red-5`'],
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

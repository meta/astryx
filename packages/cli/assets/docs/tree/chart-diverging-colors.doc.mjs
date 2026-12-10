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
  description: 'Diverging scales built from the data color ramps.',
  keywords: ['diverging colors', 'diverging scale'],
  sections: [
    {
      id: 'diverging',
      title: 'Diverging',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Warm / Cold',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-orange-5`'],
            ['`--color-data-orange-4`'],
            ['`--color-data-orange-3`'],
            ['`--color-data-orange-2`'],
            ['`--color-data-orange-1`'],
            ['`--color-data-gray-1`'],
            ['`--color-data-blue-1`'],
            ['`--color-data-blue-2`'],
            ['`--color-data-blue-3`'],
            ['`--color-data-blue-4`'],
            ['`--color-data-blue-5`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Negative / Positive',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-pink-5`'],
            ['`--color-data-pink-4`'],
            ['`--color-data-pink-3`'],
            ['`--color-data-pink-2`'],
            ['`--color-data-pink-1`'],
            ['`--color-data-gray-1`'],
            ['`--color-data-shamrock-1`'],
            ['`--color-data-shamrock-2`'],
            ['`--color-data-shamrock-3`'],
            ['`--color-data-shamrock-4`'],
            ['`--color-data-shamrock-5`'],
          ],
        },
      ],
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-spectrum-colors`: multi-hue scales built from the data color tokens.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-spectrum-colors',
  title: 'Spectrum',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 60,
  },
  category: 'guide',
  description: 'Multi-hue scales built from the data color tokens.',
  keywords: ['spectrum colors', 'multi-hue scale'],
  sections: [
    {
      id: 'spectrum',
      title: 'Spectrum',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Yellow–green–blue',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-yellow-1`'],
            ['`--color-data-yellow-2`'],
            ['`--color-data-shamrock-2`'],
            ['`--color-data-teal-2`'],
            ['`--color-data-teal-3`'],
            ['`--color-data-blue-3`'],
            ['`--color-data-categorical-blue`'],
            ['`--color-data-blue-4`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Yellow–orange–red',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-yellow-1`'],
            ['`--color-data-yellow-2`'],
            ['`--color-data-orange-2`'],
            ['`--color-data-orange-3`'],
            ['`--color-data-categorical-orange`'],
            ['`--color-data-orange-4`'],
            ['`--color-data-red-4`'],
            ['`--color-data-red-5`'],
          ],
        },
      ],
    },
  ],
};

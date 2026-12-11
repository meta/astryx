// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-sequential-colors`: the sequential data color ramps.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-sequential-colors',
  title: 'Sequential',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 20,
  },
  category: 'guide',
  description:
    'The sequential data color ramps, from 5 (darkest) to 1 (lightest), and examples of multi-hue ramps built from them.',
  keywords: [
    'sequential colors',
    'color ramps',
    'heatmap colors',
    'multi-hue ramp',
    'spectrum',
  ],
  sections: [
    {
      id: 'sequential',
      title: 'Sequential',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Blue',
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
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Teal',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-teal-5`'],
            ['`--color-data-teal-4`'],
            ['`--color-data-teal-3`'],
            ['`--color-data-teal-2`'],
            ['`--color-data-teal-1`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Purple',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-purple-5`'],
            ['`--color-data-purple-4`'],
            ['`--color-data-purple-3`'],
            ['`--color-data-purple-2`'],
            ['`--color-data-purple-1`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Pink',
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
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Orange',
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
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Green / Shamrock',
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
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Red',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-red-5`'],
            ['`--color-data-red-4`'],
            ['`--color-data-red-3`'],
            ['`--color-data-red-2`'],
            ['`--color-data-red-1`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Yellow',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-yellow-5`'],
            ['`--color-data-yellow-4`'],
            ['`--color-data-yellow-3`'],
            ['`--color-data-yellow-2`'],
            ['`--color-data-yellow-1`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Gray',
        },
        {
          type: 'table',
          headers: ['Token'],
          rows: [
            ['`--color-data-gray-5`'],
            ['`--color-data-gray-4`'],
            ['`--color-data-gray-3`'],
            ['`--color-data-gray-2`'],
            ['`--color-data-gray-1`'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Multi-hue ramps',
        },
        {
          type: 'prose',
          text: 'Astryx has no dedicated spectrum palette. You can build a multi-hue ramp from the existing data colors, as in these two examples.',
        },
        {
          type: 'heading',
          level: 4,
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
          level: 4,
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

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-semantic-colors`: example status colors from the data color tokens.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-semantic-colors',
  title: 'Semantic',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 60,
  },
  category: 'guide',
  description: 'Example status colors built from the data color tokens.',
  keywords: ['status colors', 'positive negative colors'],
  sections: [
    {
      id: 'semantic',
      title: 'Semantic',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Example status colors',
        },
        {
          type: 'table',
          headers: ['Token', 'Role', 'Light', 'Dark'],
          rows: [
            [
              '`--color-data-categorical-green`',
              'Positive',
              '{@swatch --color-data-categorical-green light}',
              '{@swatch --color-data-categorical-green dark}',
            ],
            [
              '`--color-data-yellow-4`',
              'Warning',
              '{@swatch --color-data-yellow-4 light}',
              '{@swatch --color-data-yellow-4 dark}',
            ],
            [
              '`--color-data-categorical-red`',
              'Negative',
              '{@swatch --color-data-categorical-red light}',
              '{@swatch --color-data-categorical-red dark}',
            ],
            [
              '`--color-data-neutral`',
              'Neutral',
              '{@swatch --color-data-neutral light}',
              '{@swatch --color-data-neutral dark}',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Keep a visible Warning label or icon, so color is not the only cue. Label Positive, Negative and Neutral too: they differ by color, not by lightness.',
        },
      ],
    },
  ],
};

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
    order: 40,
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
          headers: ['Token', 'Role'],
          rows: [
            ['`--color-data-categorical-green`', 'Positive'],
            ['`--color-data-yellow-4`', 'Warning'],
            ['`--color-data-categorical-red`', 'Negative'],
            ['`--color-data-neutral`', 'Neutral'],
          ],
        },
        {
          type: 'prose',
          text: 'Keep a visible Warning label or icon, so color is not the only cue.',
        },
      ],
    },
  ],
};

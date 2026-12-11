// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-surface-tokens`: tokens for the surface a chart sits on.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-surface-tokens',
  title: 'Chart surface',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 70,
  },
  category: 'guide',
  description:
    'Tokens for the surface a chart sits on: the card, the title block, and the plot area.',
  keywords: ['chart surface', 'chart card', 'plot area'],
  sections: [
    {
      id: 'chart-surface',
      title: 'Chart surface',
      content: [
        {
          type: 'prose',
          text: 'Each color token’s light and dark value is in {@link generic:tokens-color}.',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Spacing'],
          rows: [
            [
              'Chart card',
              'Use `--color-background-card` and round the card with `--radius-container`.',
              'Use `--spacing-4` for inner padding.',
            ],
            [
              'Chart on an existing surface',
              'Use the surrounding background and corners.',
              'Follow the surrounding layout.',
            ],
            [
              'Plot area',
              'Keep it square-cornered (`--radius-none`) and transparent unless it needs its own background.',
              'Leave room for axis labels.',
            ],
            [
              'Title and description',
              'See {@link generic:chart-typography-tokens} for text styles.',
              'Use `--spacing-1` between the title and description and `--spacing-4` before the plot.',
            ],
          ],
        },
      ],
    },
  ],
};

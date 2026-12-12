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
          headers: [
            'Element',
            'Tokens',
            'Radius or shape',
            'Treatment',
            'Spacing',
            'Neutral theme (light)',
            'Neutral theme (dark)',
          ],
          rows: [
            [
              'Chart in a default `Card`',
              '`--color-background-card`',
              '`--radius-container`',
              'Use the `Card`’s default background. Round the outer card, not the plot area inside it.',
              '`--spacing-4` padding inside the chart container',
              '{@swatch --color-background-card light}',
              '{@swatch --color-background-card dark}',
            ],
            [
              'Title and description block',
              'See {@link generic:chart-typography-tokens}',
              'Not applicable',
              'Keep the title and its description together.',
              '`--spacing-1` from title to description; `--spacing-4` to the plot',
              '—',
              '—',
            ],
            [
              'Chart on an existing surface',
              'The containing surface’s background',
              'Matches containing surface',
              'Match the existing surface. Keep the plot transparent when no separate background is needed.',
              'Use the containing layout’s spacing.',
              'Matches container',
              'Matches container',
            ],
            [
              'Plot area',
              '—',
              '`--radius-none`',
              'Keep the plot rectangular inside its containing surface.',
              'Plot margins depend on the renderer and label space.',
              'Matches container',
              'Matches container',
            ],
          ],
        },
      ],
    },
  ],
};

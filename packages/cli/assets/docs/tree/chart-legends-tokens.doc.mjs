// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-legends-tokens`: tokens for legend labels and keys.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-legends-tokens',
  title: 'Legends',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 110,
  },
  category: 'guide',
  description: 'Tokens for legend labels and legend keys.',
  keywords: ['chart legend', 'legend keys', 'legend spacing'],
  sections: [
    {
      id: 'legends',
      title: 'Legends',
      content: [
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
              'Legend labels',
              '`--color-text-secondary`',
              'Not applicable',
              'Use secondary text for these supporting labels. See {@link generic:chart-typography-tokens} for text style.',
              '`--spacing-3` between items; `--spacing-1` from key to label; `--spacing-4` to the plot',
              '{@swatch --color-text-secondary light}',
              '{@swatch --color-text-secondary dark}',
            ],
            [
              'Filled legend keys',
              'The same data token as the series',
              '`--radius-element`',
              'Match the series color and non-color cue. Apply the shared corner limit (guidance coming in Foundations). An 8×8px key with 4px corners becomes a circle; use a smaller visual cap when the key needs to remain a rounded square.',
              '—',
              'Matches series',
              'Matches series',
            ],
            [
              'Line and point legend keys',
              'Match the plotted mark',
              'Matches plotted mark',
              'Use the same line, dash pattern, or point shape as the plotted mark.',
              '—',
              'Matches series',
              'Matches series',
            ],
          ],
        },
      ],
    },
  ],
};

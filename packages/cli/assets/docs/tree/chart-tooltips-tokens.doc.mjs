// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-tooltips-tokens`: tokens for the tooltip surface, text, and keys.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-tooltips-tokens',
  title: 'Tooltips',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 120,
  },
  category: 'guide',
  description: 'Tokens for the tooltip surface, its text, and its keys.',
  keywords: ['chart tooltip', 'tooltip styling'],
  sections: [
    {
      id: 'tooltips',
      title: 'Tooltips',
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
              'Tooltip background and border',
              '`--color-background-surface` and `--color-border`',
              '`--radius-container`',
              'The tooltip reads as a card above the chart. Render the tooltip in an Astryx `Card` with container radius, like `HoverCard`. `--shadow-med`',
              '`--spacing-3` padding; `--spacing-2` between rows',
              '{@swatch --color-background-surface light} {@swatch --color-border light}',
              '{@swatch --color-background-surface dark} {@swatch --color-border dark}',
            ],
            [
              'Tooltip text',
              'Title and values: `--color-text-primary`. Series labels: `--color-text-secondary`',
              'Not applicable',
              'Show exact values and units. See {@link generic:chart-typography-tokens} for text style.',
              '—',
              '{@swatch --color-text-primary light} {@swatch --color-text-secondary light}',
              '{@swatch --color-text-primary dark} {@swatch --color-text-secondary dark}',
            ],
            [
              'Tooltip keys',
              'The same data token as the series',
              'Matches plotted mark',
              'Repeat its non-color cue too.',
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

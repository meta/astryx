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
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Tooltip card',
              'Use an Astryx `Card` with `--color-background-surface`, `--color-border`, `--radius-container`, and `--shadow-med` for the same surface treatment as `HoverCard`.',
            ],
            [
              'Text',
              'Show exact values and units. Use `--color-text-primary` for the title and values and `--color-text-secondary` for series labels. See {@link generic:chart-typography-tokens}.',
            ],
            [
              'Keys',
              'Match the plotted mark’s shape, series color, and any non-color cue.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Spacing: `--spacing-3` for inner padding and `--spacing-2` between rows.',
        },
      ],
    },
  ],
};

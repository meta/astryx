// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-typography-tokens`: tokens for chart text.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-typography-tokens',
  title: 'Typography',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 80,
  },
  category: 'guide',
  description:
    'Tokens for chart text: titles, values, labels, tooltips, and annotations.',
  keywords: ['chart typography', 'chart labels', 'axis labels'],
  sections: [
    {
      id: 'typography',
      title: 'Typography',
      content: [
        {
          type: 'table',
          headers: ['Text', 'Tokens and style', 'Use'],
          rows: [
            [
              'Font family',
              '`--font-family-body`',
              'Use the active theme’s body font and regular UI text size.',
            ],
            [
              'Title',
              '`--color-text-primary`. Astryx `Heading`; choose a style that fits the page hierarchy',
              'Use primary text for the title.',
            ],
            [
              'Exact values',
              '`--color-text-primary`',
              'Use primary text for exact values.',
            ],
            [
              'Subtitle',
              '`--color-text-secondary`, `--text-body-size`',
              'Use secondary text for these supporting labels.',
            ],
            [
              'Tick labels and axis titles',
              '`--color-text-secondary`, `--text-body-size`',
              'Use secondary text for these supporting labels.',
            ],
            [
              'Legend labels',
              '`--color-text-secondary`, `--text-body-size`',
              'Use the regular UI text size for legend labels.',
            ],
            [
              'Tooltip text',
              'Title and values: `--color-text-primary`. Series labels: `--color-text-secondary`. `--text-body-size`; title and key values in `--font-weight-semibold`',
              'Use semibold for tooltip titles and key values.',
            ],
            [
              'Reference line label',
              '`--color-text-secondary`, `--text-body-size`',
              'Use the regular UI text size for supporting labels.',
            ],
            [
              'Annotation labels',
              '`--color-text-secondary`, `--text-body-size`',
              'Use the regular UI text size for supporting labels.',
            ],
          ],
        },
      ],
    },
  ],
};

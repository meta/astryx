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
          headers: ['Chart text', 'Typography', 'Color'],
          rows: [
            [
              'Chart title',
              'Choose an Astryx `Heading` style that fits the page hierarchy. It uses `--font-family-heading` and the selected style’s size, weight, and line-height tokens.',
              '`--color-text-primary`',
            ],
            [
              'Exact values',
              '`--font-family-body`, `--text-body-size`, `--text-body-weight`, `--text-body-leading`',
              '`--color-text-primary`',
            ],
            [
              'Supporting text: subtitles, axis titles and tick labels, legend labels, reference line labels, and annotations',
              '`--font-family-body`, `--text-body-size`, `--text-body-weight`, `--text-body-leading`',
              '`--color-text-secondary`',
            ],
            [
              'Tooltips',
              '`--font-family-body`, `--text-body-size`, `--text-body-leading`. Use `--font-weight-semibold` for the title and key values, and `--text-body-weight` for other text.',
              'Title and values: `--color-text-primary`. Series labels: `--color-text-secondary`.',
            ],
          ],
        },
      ],
    },
  ],
};

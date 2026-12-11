// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-axes-and-gridlines-tokens`: tokens for axis lines, the zero line, tick labels, and grid lines.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-axes-and-gridlines-tokens',
  title: 'Axes and gridlines',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 90,
  },
  category: 'guide',
  description:
    'Tokens for axis lines, the zero line, tick labels, and grid lines.',
  keywords: ['chart axes', 'gridlines', 'zero line', 'tick labels'],
  sections: [
    {
      id: 'axes-and-gridlines',
      title: 'Axes and gridlines',
      content: [
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Spacing'],
          rows: [
            [
              'Axis line and zero line',
              'Use `--color-border-emphasized` so the axis stands out from the grid. Draw it at the bottom, or at zero when the scale crosses zero. Draw side axes only if they show ticks.',
              'Follow the chart scale.',
            ],
            [
              'Tick labels and axis titles',
              'Use `--color-text-secondary`. See {@link generic:chart-typography-tokens}.',
              '`--spacing-2` between the label and axis.',
            ],
            [
              'Gridlines',
              'Use `--color-border` so the grid stays quieter than the axis.',
              'Follow the data scale.',
            ],
          ],
        },
      ],
    },
  ],
};

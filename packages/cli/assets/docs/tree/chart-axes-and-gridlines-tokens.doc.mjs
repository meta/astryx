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
          headers: [
            'Element',
            'Tokens',
            'Treatment',
            'Spacing',
            'Neutral theme (light)',
            'Neutral theme (dark)',
          ],
          rows: [
            [
              'Axis line and zero line',
              '`--color-border-emphasized`',
              'Draw the line on the bottom axis; side axes show none unless they show ticks. When the domain spans zero, draw it at zero instead of at the bottom edge. Keep it stronger than the grid.',
              'Position follows the chart domain.',
              '{@swatch --color-border-emphasized light}',
              '{@swatch --color-border-emphasized dark}',
            ],
            [
              'Tick labels and axis titles',
              '`--color-text-secondary`',
              'See {@link generic:chart-typography-tokens} for text style.',
              '`--spacing-2` between a label and its axis',
              '{@swatch --color-text-secondary light}',
              '{@swatch --color-text-secondary dark}',
            ],
            [
              'Other grid lines',
              '`--color-border`',
              'Use quieter guides so the axis stays distinct.',
              'Position follows the data scale.',
              '{@swatch --color-border light}',
              '{@swatch --color-border dark}',
            ],
          ],
        },
      ],
    },
  ],
};

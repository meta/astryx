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
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Legend labels',
              'Use `--color-text-secondary`. See {@link generic:chart-typography-tokens}.',
            ],
            [
              'Filled keys',
              'Match the series color and any non-color cue. Use `--radius-element` within the shared corner limit. To keep a square key from becoming a circle, keep the radius below half its width.',
            ],
            [
              'Line and point keys',
              'Match the plotted mark’s color, line, dash pattern, or point shape.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Spacing: `--spacing-1` between a key and its label, `--spacing-3` between legend items, and `--spacing-4` between the legend and plot.',
        },
      ],
    },
  ],
};

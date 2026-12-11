// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-annotations-tokens`: tokens for reference lines, labels, and uncertainty.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-annotations-tokens',
  title: 'Annotations',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 130,
  },
  category: 'guide',
  description:
    'Tokens for target, threshold, and reference lines, their labels, and uncertainty.',
  keywords: [
    'chart annotations',
    'reference line',
    'error bars',
    'confidence band',
  ],
  sections: [
    {
      id: 'annotations',
      title: 'Annotations',
      content: [
        {
          type: 'table',
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Target, threshold, or reference line',
              'Use `--color-data-neutral` and a distinct line style. Label the target or threshold value. See {@link generic:chart-reference-colors}.',
            ],
            [
              'Annotation labels',
              'Use `--color-text-secondary`. Put reference line labels inside the plot at the end of the line. See {@link generic:chart-typography-tokens}.',
            ],
            ['Error bars', 'Use `--color-text-primary`.'],
            ['Confidence band', 'Use the series color at 15% opacity.'],
          ],
        },
      ],
    },
  ],
};

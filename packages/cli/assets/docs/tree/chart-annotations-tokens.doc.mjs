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
          headers: [
            'Element',
            'Tokens and type',
            'Treatment',
            'Neutral theme (light)',
            'Neutral theme (dark)',
          ],
          rows: [
            [
              'Target, threshold, or reference line',
              '`--color-data-neutral`',
              'Label the target or threshold value and use a distinct line treatment. See {@link generic:chart-reference-colors}.',
              '{@swatch --color-data-neutral light}',
              '{@swatch --color-data-neutral dark}',
            ],
            [
              'Reference line label',
              '`--color-text-secondary`',
              'Use secondary text for these supporting labels. Inside the plot, at the end of the line. See {@link generic:chart-typography-tokens} for text style.',
              '{@swatch --color-text-secondary light}',
              '{@swatch --color-text-secondary dark}',
            ],
            [
              'Annotation labels',
              '`--color-text-secondary`',
              'Use secondary text for supporting annotation labels. See {@link generic:chart-typography-tokens} for text style.',
              '{@swatch --color-text-secondary light}',
              '{@swatch --color-text-secondary dark}',
            ],
            [
              'Uncertainty: error bars or a confidence band',
              'Error bars: `--color-text-primary`. Confidence band: series data token.',
              'Error bars in `--color-text-primary`. A band in the series color at 15% opacity. Example: A band around a forecast line shows its range.',
              'Error bars: {@swatch --color-text-primary light} Band matches series',
              'Error bars: {@swatch --color-text-primary dark} Band matches series',
            ],
          ],
        },
      ],
    },
  ],
};

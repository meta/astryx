// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/references/chart-marks-tokens`: tokens for lines, dots, bars, areas, layer order, and hover marks.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-marks-tokens',
  title: 'Chart marks',
  placement: {
    parent: 'namespace:references',
    slot: 'guides',
    order: 100,
  },
  category: 'guide',
  description:
    'Tokens for lines, dots, bars, and areas, the layer order, and the hover marks.',
  keywords: [
    'chart marks',
    'bar radius',
    'line stroke',
    'hover overlay',
    'crosshair',
  ],
  sections: [
    {
      id: 'chart-marks',
      title: 'Chart marks',
      content: [
        {
          type: 'table',
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Line',
              'Draw the stroke in the series color. Show dots only when individual points matter.',
            ],
            [
              'Dots on a line',
              'Use circular dots filled with the series color.',
            ],
            [
              'Hovered point',
              'Fill the dot with `--color-background-surface` and outline it in the series color.',
            ],
            [
              'Bar',
              'Fill with the series color. Use `--radius-element` on the end away from the baseline and apply the shared corner limit. Keep the baseline square and the bar length unchanged.',
            ],
            [
              'Area',
              'Fill with the series color at 30% opacity, or fade from 30% at the top to transparent at the baseline. Outline the top edge only in the series color.',
            ],
            [
              'Hover region on bar charts',
              'Use `--color-overlay-hover` and `--radius-none` to highlight the band without changing the series color.',
            ],
            [
              'Crosshair on line charts',
              'Draw a vertical line using `--color-text-primary` and `--border-width` at the hovered x value.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Layer order, bottom to top: bars, reference ranges, confidence bands, reference and target lines, lines, then error bars.',
        },
      ],
    },
  ],
};

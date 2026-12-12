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
          headers: [
            'Element',
            'Tokens',
            'Radius or shape',
            'Treatment',
            'Neutral theme (light)',
            'Neutral theme (dark)',
          ],
          rows: [
            [
              'Line',
              'Series data token',
              'Not applicable',
              'Series token, 2px stroke. Show dots only when single points matter.',
              'Matches series',
              'Matches series',
            ],
            [
              'Dots on a line',
              'Series data token',
              'Circular; 3px radius',
              'Use the series token fill.',
              'Matches series',
              'Matches series',
            ],
            [
              'Hovered point',
              'Series data token and `--color-background-surface`',
              'Circular; 4px dot',
              'Use a `--color-background-surface` fill and a 2px stroke in the series color.',
              '{@swatch --color-background-surface light} Outline matches series',
              '{@swatch --color-background-surface dark} Outline matches series',
            ],
            [
              'Bar',
              'Series data token',
              '`--radius-element`',
              'Use the series token fill. Round the end away from the baseline and keep the baseline square. Apply the shared corner limit, which Foundations will define; this changes the corners, not the bar’s length.',
              'Matches series',
              'Matches series',
            ],
            [
              'Area',
              'Series data token',
              'Follows the data shape',
              'Series token fill at 30% opacity, or a gradient from 30% at the top to transparent at the baseline. A 2px outline in the series color on the top edge only.',
              'Matches series',
              'Matches series',
            ],
            [
              'Layer order',
              '—',
              'Not applicable',
              'From bottom to top: bars, reference ranges, confidence bands, reference and target lines, lines, then error bars.',
              '—',
              '—',
            ],
            [
              'Hover region on bar charts',
              '`--color-overlay-hover`',
              '`--radius-none`',
              'A translucent overlay on the hovered band. It does not replace a series color. Keep the hover highlight rectangular.',
              '{@swatch --color-overlay-hover light}',
              '{@swatch --color-overlay-hover dark}',
            ],
            [
              'Crosshair on line charts',
              '`--color-text-primary`, `--border-width`',
              'Not applicable',
              'A vertical line at the hovered x.',
              '{@swatch --color-text-primary light}',
              '{@swatch --color-text-primary dark}',
            ],
          ],
        },
      ],
    },
  ],
};

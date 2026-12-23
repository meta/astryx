// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-color-and-contrast`:
 * contrast for focus and state cues and for the graphic parts of a chart,
 * and states that never rely on color alone.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-color-and-contrast',
  title: 'Color and contrast',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 70,
  },
  category: 'guide',
  description:
    'Contrast for focus and state cues and for the graphic parts of a chart, and states that never rely on color alone.',
  keywords: [
    'color contrast',
    'non-text contrast',
    'selected state',
    'color alone',
  ],
  sections: [
    {
      title: 'Color and contrast',
      content: [
        {
          type: 'prose',
          text: 'Ensure color contrast for marks, text, and legends. Focus and state cues need the same care.',
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Give the cues you style to show a control's state, such as a custom focus indicator or a selected marker, a contrast of at least 3:1 against adjacent colors. Do the same for parts of the graphic people need to understand the content, unless a particular presentation is essential to the information.",
            "Don't use color as the only visual way to show a state such as focus, selection, or highlight. Use an outline, a label, or a change in size.",
            'Don\'t use color alone to tell series, groups, statuses, or directions apart. Give each one the cue its chart type uses, as **Non-color cues** (see "Non-color cues" in {@link generic:chart-defaults}) lists: the legend and series order for lines and bars, legend order and separators for stacks, and a visible Up or Down mark on each candlestick. On a chart with several lines, the legend, the tooltip, and the data table identify each series and its values, but only color tells the plotted lines apart.',
          ],
        },
      ],
      id: 'color-and-contrast',
    },
  ],
};

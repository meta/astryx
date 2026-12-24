// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-accessibility-checklist`:
 * the checks to run on a chart before it ships, and how to verify each.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-accessibility-checklist',
  title: 'Check before you ship',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 90,
  },
  category: 'guide',
  description:
    'The checks to run on a chart before it ships, and how to verify each.',
  keywords: [
    'accessibility checklist',
    'accessibility testing',
    'screen-reader pass',
    'keyboard-only pass',
    'NVDA',
    'VoiceOver',
  ],
  sections: [
    {
      title: 'Check before you ship',
      content: [
        {
          type: 'prose',
          text: 'Use this checklist to validate your chart before it ships.',
        },
        {
          type: 'table',
          headers: ['Check', 'Required or Recommended', 'How to verify'],
          rows: [
            [
              'Name and text alternative',
              'Required',
              'The accessibility tree shows a name for the chart. The table or summary serves the same purpose as the plot: the values readers need, and the trends, annotations, and uncertainty that matter to the reading.',
            ],
            [
              'Decorative and meaningful parts',
              'Required',
              "Assistive technology ignores decorative parts. Meaningful axis values, annotations, and states are available in the text alternative or the focused point's name.",
            ],
            [
              'Table structure',
              'Required where the alternative is a table',
              'A screen reader reads each cell with its row and column headers.',
            ],
            [
              'Controls',
              'Required where the chart has controls',
              "Each control exposes its name and role, and its state or value where it has one; people can set what they're meant to set; changes are announced or reported; the visible label is part of the name.",
            ],
            [
              'Keyboard-only pass',
              'Required',
              "Without a mouse, run every action and reach the values needed for the chart's purpose, in the chart or through the table, except path-dependent functions. Focus can leave the chart, with instructions if the exit isn't standard. Focus order keeps meaning, the focus indicator is visible, and author content never entirely hides the focused component. Focusing never changes context. Character-key shortcuts can be turned off or remapped, or work only on focus.",
            ],
            [
              'Status messages',
              'Required where the chart shows them',
              'Loading, error, and result-count messages are exposed so a screen reader presents them while focus stays put.',
            ],
            [
              'Hover and focus content',
              "Required where content appears on hover or focus and isn't an unmodified browser tooltip",
              "It can be dismissed without the pointer or focus moving, unless it reports an input error or neither covers nor replaces other content. Where hover shows it, the pointer can travel onto the same details without them disappearing or changing. It stays until the trigger is removed, it's dismissed, or its information is no longer valid.",
            ],
            [
              'Target size',
              'Required where there are pointer targets',
              'Each target is at least 24 by 24 CSS pixels, or meets the spacing, equivalent, inline, user-agent, or essential exception.',
            ],
            [
              'Gestures, dragging, and cancellation',
              'Required where they exist',
              'Each multipoint or path gesture has a single-pointer, path-free alternative, and each drag a non-drag alternative, unless essential or unmodified user-agent behavior. Each single-pointer action avoids the down-event, completes on the up-event with abort or undo, reverses on the up-event, or needs the down-event.',
            ],
            [
              'Color and contrast',
              'Required',
              'Information and states never rely on color alone. For chart series, the legend lists each series in plot order, and hovering a legend item or giving it keyboard focus highlights that series and dims the others. In a grouped and stacked chart, the legend names each segment only once, while the tooltip and the table name the group with the segment. In print or a screenshot, highlighting and interactive tooltips are unavailable, and only color distinguishes the plotted lines; include a visible table or text alternative when readers need to identify the series without color. Your styled state cues, and graphic parts people need, reach 3:1 unless the presentation is essential.',
            ],
            [
              'Moving and updating content',
              'Required where content starts automatically beside other content',
              'Updates can be paused, stopped, or hidden, or their frequency controlled. Content that moves, blinks, or scrolls for more than five seconds can be paused, stopped, or hidden. Either may be exempt when essential.',
            ],
            [
              'Flashing',
              'Required',
              "Nothing flashes more than three times in any one second, including flashes people trigger themselves and content that isn't beside anything else, unless those flashes are below the general and red flash thresholds.",
            ],
            [
              'Reflow and text',
              'Required',
              'At 320 CSS pixels wide for vertically scrolling content, or 256 CSS pixels tall for horizontally scrolling content, no information or function is lost, and only parts that need a two-dimensional layout scroll both ways. No content or function is lost when text is resized to 200% or when the text spacing values in "Zoom, reflow, and text settings" in {@link generic:chart-motion-and-display-modes} are applied. The chart isn\'t locked to one orientation unless that\'s essential.',
            ],
            [
              'Screen-reader pass',
              'Recommended',
              'With NVDA on Windows and VoiceOver on macOS or iOS: the name and description are read once, moves through points work in reading and focus modes, and the table reads well.',
            ],
            [
              'Keyboard techniques',
              'Recommended',
              'The plot has one Tab stop. Tab and Shift+Tab leave the plot. Key help appears on focus, focus shows on the plot and the point, and nothing is selected on focus alone.',
            ],
            [
              'Table and announcement details',
              'Recommended',
              'The table has a caption and units in its headers, and missing cells say "No data". Announcements lead with what changed and give the position.',
            ],
            [
              'Touch pass',
              'Recommended',
              'On a phone, tap for details, close them, and scroll past the chart; touch targets reach 44 by 44 CSS pixels where the layout allows.',
            ],
            [
              'Motion, flashing, and forced colors',
              'Recommended',
              'With reduced motion on, animations stop or shorten, and nothing flashes. In a forced-colors mode or its emulation, series stay distinguishable, values readable, and focus visible.',
            ],
          ],
        },
      ],
      id: 'check-before-you-ship',
    },
  ],
};

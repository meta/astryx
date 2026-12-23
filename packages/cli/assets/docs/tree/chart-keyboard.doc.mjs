// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-keyboard`: keyboard
 * access to a chart's values and actions, and the key map for moving between
 * points.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-keyboard',
  title: 'Keyboard',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 30,
  },
  category: 'guide',
  description:
    "Keyboard access to a chart's values and actions, focus and shortcuts, and a key map for moving between points.",
  keywords: [
    'keyboard navigation',
    'key map',
    'arrow keys',
    'tab stop',
    'focus indicator',
    'keyboard shortcuts',
    'focus order',
  ],
  sections: [
    {
      title: 'Keyboard',
      content: [
        {
          type: 'prose',
          text: 'A keyboard user should reach the same values and actions as a pointer user, without stepping through hundreds of points.',
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Make all functionality work with the keyboard, except where the underlying function depends on the path of a movement, not just its end points. The data table can stand in for looking up values; it can't stand in for actions with further effects, such as selecting a point that filters other charts, drilling down, toggling a series, or zooming. Those must work with the keyboard.",
            'Let keyboard focus leave the chart. If leaving needs more than Tab, Shift+Tab, the arrow keys, or another standard exit, tell people how.',
            'Where the order of focus affects meaning or operation, place the chart and its controls in an order that keeps them.',
            'Show a visible focus indicator.',
            "Don't let author-created content, such as a tooltip, details panel, or sticky header, entirely hide the focused component.",
            "Don't change context when something receives focus: no navigating, opening a new window, or moving focus elsewhere.",
            'If a shortcut uses only letter, number, punctuation, or symbol characters, including sequences of them, let people turn it off, remap it to include a non-printable key such as Ctrl or Alt, or make it work only while the chart has focus. Otherwise speech input and stray key presses trigger it.',
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Use Tab and Shift+Tab to enter and leave the chart, so leaving works the way people expect.',
            'Give the plot one Tab stop, not one per point. Every extra stop is one more key press to get past the chart.',
            'Show focus on both the plot and the active point, so people see where they are in the chart and in the page.',
            "Don't select or filter just because a point received focus; wait for a documented key. Even when it isn't a change of context, it surprises people who are only reading.",
            'Keep separate controls, such as legend items that highlight a series, legend toggles, "Show data", and Reset zoom, as their own Tab stops outside the plot.',
            "Handle keys only while the plot has focus, don't capture keys meant for page scrolling or neighboring controls, and pass on every key the chart doesn't use.",
            "Show short key help when the plot takes focus, both visibly and as part of its description. People can't use keys they don't know about.",
            'For dense data, let people move by meaningful subsets, or offer the data view, instead of stepping through every point.',
            "When the chart redraws after a resize, theme change, or refresh, keep focus and the active point if it still exists. If it doesn't, move to the nearest point and say so.",
          ],
        },
        {type: 'heading', level: 3, text: 'Key map'},
        {
          type: 'table',
          headers: ['Key', 'Action'],
          rows: [
            [
              'Tab / Shift+Tab',
              'Moves focus onto the plot as one stop, landing on the last active point, or the first point the first time. The next Tab leaves the chart.',
            ],
            [
              'Left / Right',
              'Moves to the previous or next point along x, in the direction the arrow points on screen. Right always moves right. In right-to-left layouts the data stays unmirrored unless its role is directional, so Right still moves to the point on the right.',
            ],
            [
              'Up / Down',
              'Moves to another series at the same x. Does nothing when there is one series. Should follow the legend order rather than the on-screen vertical order since lines on a multi-series chart can cross over each other.',
            ],
            ['Home / End', 'Moves to the first or last point along x.'],
            [
              'PageUp / PageDown (optional)',
              'Jumps by a larger step for large data, such as ten points or one calendar unit.',
            ],
            [
              'Enter / Space',
              'Runs an action the chart documents, such as selecting a point or opening a details panel. With no documented action, does nothing.',
            ],
            [
              'Esc',
              'Closes open details without other side effects; focus stays on the plot. With nothing open, does nothing, so a surrounding dialog can still handle it.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'The same keys adapt to other chart types:',
        },
        {
          type: 'table',
          headers: ['Chart', 'Left / Right', 'Up / Down'],
          rows: [
            [
              'Bar, line, area, candlestick, streaming',
              'Positions along x',
              'Series at that position',
            ],
            [
              'Horizontal bars',
              'Series at that position, or positions',
              'Positions along the vertical category axis, or series',
            ],
            ['Scatter', 'Points in x order', 'Groups'],
            ['Heatmap and other grids', 'Columns', 'Rows'],
            [
              'Pie, donut, and other circular part-to-whole charts',
              'Previous or next slice in data order',
              'Same as Left / Right',
            ],
          ],
        },
      ],
      id: 'keyboard',
    },
  ],
};

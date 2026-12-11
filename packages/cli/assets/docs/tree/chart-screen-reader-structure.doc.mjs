// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-screen-reader-structure`:
 * what assistive technology gets from a static or interactive chart, and what
 * stays hidden.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-screen-reader-structure',
  title: 'Screen-reader structure',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 20,
  },
  category: 'guide',
  description:
    'What assistive technology gets from static and interactive charts, which parts to hide, and the ARIA patterns for focusable points.',
  keywords: [
    'screen reader',
    'ARIA',
    'role img',
    'aria-labelledby',
    'aria-describedby',
    'aria-activedescendant',
    'roving tabindex',
    'decorative',
    'figure caption',
  ],
  sections: [
    {
      title: 'Screen-reader structure',
      content: [
        {
          type: 'prose',
          text: 'Give assistive technology what people need to understand and use the chart. Hide the parts that only repeat other content or only decorate.',
        },
        {
          type: 'table',
          headers: ['Chart', 'Example of what assistive technology gets'],
          rows: [
            [
              'Static, with no interaction',
              "One image, announced with its name and description. Its marks, axes, and labels aren't read one by one; the text alternative carries the values.",
            ],
            [
              'Interactive, with controls only',
              'The image, as above, plus its controls, such as a legend toggle or a "Show data" button, each a separate, named control.',
            ],
            [
              'Interactive, with point inspection',
              "A focusable plot with the chart's name, and the point that currently has focus, with its value, plus the chart's separate controls.",
            ],
          ],
        },
        {
          type: 'prose',
          text: 'A chart drawn as a bitmap exposes nothing to assistive technology on its own, so its name, description, focusable points, and text alternative must live in page elements around or over it.',
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Implement purely decorative parts so assistive technology can ignore them, such as background shapes, hover indicators, and decorative icons.',
            'Don\'t hide anything that carries meaning, unless the same information is available another way. Axis labels, tick values, annotations, and states such as "selected" or "estimate" all carry meaning. In a static chart, the text alternative carries them. In an interactive chart, the focused point\'s name or the data table does.',
            'When a control has a visible text label, include that text in its accessible name. People who use voice control can then say what they see.',
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'When the chart has a visible summary and data view, keep them in one figure with the chart, with the title and subtitle in its caption. People then meet them as one unit.',
            'Use native HTML elements before ARIA. For example, use a button for a toggle and a table for data. Native elements come with the right keyboard behavior and meaning built in.',
            'Place content in reading order: title, subtitle, summary, chart, legend, then the data view.',
            "Don't give a chart an application role just to capture arrow keys. That role can switch off the screen reader's own reading commands for everything inside it. People may then lose the way they normally read the page.",
            "Check in your screen-reader pass that the name isn't read twice, once for the figure caption and once for the chart.",
            'A static chart graphic should use `role="img"`, taking its name from the title with `aria-labelledby` and its description from the subtitle with `aria-describedby`. Everything inside it is hidden.',
            'For an interactive chart, the graphic should use `role="group"` with one Tab stop inside it. It should use a roving `tabindex` or `aria-activedescendant` to manage focus, not both. With a roving `tabindex`, the active point has `tabindex="0"` and the rest have `-1`. Each point has `role="img"` and a name such as "March, Revenue, $152,300". If a redraw removes the point that held keyboard focus, move focus to its replacement instead of leaving it on the page body. With `aria-activedescendant`, have the group take focus and point to the active point using the `aria-activedescendant` property on `group`. The active point must be an exposed element in the page that the group contains or owns.',
            "`img` isn't an action role. A point that runs an action on Enter or Space needs a role that says so, such as `button`.",
            'A heatmap whose cells are themselves interactive can follow the [grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) instead. A heatmap that people only read uses the same pattern as other charts.',
            'Adopt a pattern only after testing it with NVDA and VoiceOver. Check that arrow keys reach the chart while the screen reader is in its reading mode, and that each move is announced once.',
            "Whatever pattern is chosen, always give people a keyboard path to the values and actions that doesn't depend on the chart's arrow keys, such as the data table and separate controls.",
          ],
        },
      ],
      id: 'screen-reader-structure',
    },
  ],
};

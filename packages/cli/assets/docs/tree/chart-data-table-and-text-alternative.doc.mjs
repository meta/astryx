// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-data-table-and-text-alternative`:
 * ways to show a chart's text alternative, and how to mark up its data table.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-data-table-and-text-alternative',
  title: 'Data table and text alternative',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 50,
  },
  category: 'guide',
  description:
    "Ways to show a chart's text alternative, who each one helps, and how to mark up its data table.",
  keywords: [
    'data table',
    'show data',
    'visually hidden table',
    'disclosure',
    'table caption',
  ],
  sections: [
    {
      title: 'Data table and text alternative',
      content: [
        {
          type: 'prose',
          text: 'The text alternative is required. How you show it decides who it helps.',
        },
        {
          type: 'table',
          headers: [
            'Option',
            'Required or Recommended',
            'Who it helps',
            'Use it when',
          ],
          rows: [
            [
              'A visible table below or beside the chart',
              'Recommended',
              'Everyone, including sighted people who compare exact values, people who use magnification, and people who find charts hard to read',
              'Exact values matter to the task.',
            ],
            [
              'A table behind a "Show data" button',
              'Recommended',
              'Everyone, when they ask for it',
              'Space is tight. Make the button a disclosure, a button that says whether the table is shown, as the [Authoring Practices disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) describes.',
            ],
            [
              "A visually hidden table, which screen readers read but the screen doesn't show",
              'Recommended only together with visible exact values',
              'Screen-reader users only',
              "The exact values are also visible on the chart or nearby. On its own, it doesn't help someone who needs to compare values visually.",
            ],
          ],
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'When the text alternative is a table, mark up its structure so assistive technology knows which row and column headers belong to each value.',
            'Make paging, search, sorting, and filter controls work with the keyboard. Give them names and states.',
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Use a real table element with a caption that names the chart, column headers, and a row header for the x value or the record. Screen readers then read the right header with every value.',
            'Put units in the column headers, such as "Revenue ($ thousands)", so each cell holds only its value.',
            'Write "No data", or a more specific reason, in a missing cell; otherwise, a screen reader reads an empty cell as "blank".',
            'Keep filters and selections in step between the chart and the table.',
          ],
        },
      ],
      id: 'data-table-and-text-alternative',
    },
  ],
};

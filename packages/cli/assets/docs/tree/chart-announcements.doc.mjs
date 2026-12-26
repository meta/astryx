// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-announcements`: status
 * messages, control state, and what a screen reader reads on each move
 * through a chart.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-announcements',
  title: 'Announcements',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 40,
  },
  category: 'guide',
  description:
    'Status messages, control state, and what a screen reader reads on each move through a chart.',
  keywords: [
    'screen reader announcements',
    'live region',
    'aria-live',
    'status messages',
    'control state',
  ],
  sections: [
    {
      title: 'Announcements',
      content: [
        {
          type: 'prose',
          text: 'Each move should tell the person what changed and where they are.',
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Expose status messages, such as "Loading", "Couldn\'t load data", "No results", and "Showing 12 results for Region: West", through a role or property, so assistive technology can present them without moving focus.',
            "Expose the state of controls, such as whether a series is shown or a point is selected, on the control itself. That's control state, not a status message.",
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'table',
          headers: ['Move', 'What it reads', 'Example'],
          rows: [
            [
              'Focus enters the plot',
              "The chart's name, its size, and the key help",
              '"Weekly sign-ups, 12 weeks, 3 series. Use arrow keys to move between values."',
            ],
            [
              'Along x',
              'The x value, then the series and its formatted value with unit, then the position',
              '"Week of March 2, Web, 1,204 sign-ups, 4 of 12"',
            ],
            [
              'Between series',
              'The series and its formatted value with unit, then the position',
              '"Mobile, 856 sign-ups, 2 of 3 series"',
            ],
            [
              'A missing value',
              'The position and "No data", never a silent skip or a zero',
              '"Week of March 9, Mobile, no data, 5 of 12"',
            ],
          ],
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Lead with what changed: the x value when moving along x, the series when moving between series.',
            'Format announced values with the same conventions as the chart. Like the tooltip and the table, an announcement can be more precise than the axis ticks; where precision matters, read the full value rather than an abbreviation such as "152K", and check how it sounds in your screen-reader pass.',
            'Include the position, such as "4 of 12" or "2 of 3 series", so people know where they are without counting.',
            "Announce each move through one channel: the focused element's name, or a polite live region. Using both can read every move twice.",
            'Set up the status region in the page before updates arrive; a region added at the moment of the message may not be read.',
            'Use polite announcements. Keep assertive ones for errors that stop the task.',
            "Batch live updates: don't announce every new sample. Summarize meaningful changes at a calm rate, and stop announcing while updates are paused. Don't move focus or the person's reading position when data updates.",
          ],
        },
      ],
      id: 'announcements',
    },
  ],
};

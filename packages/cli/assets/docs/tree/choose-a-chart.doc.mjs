// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types-and-anatomy/choose-a-chart`: decide whether you need a chart, match the data to a chart type, and keep the number of series readable.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'choose-a-chart',
  title: 'Choose a chart',
  placement: {
    parent: 'namespace:chart-types-and-anatomy',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description:
    'Decide whether you need a chart, match the shape of your data to a chart type, and avoid showing more than 8 series on a chart.',
  keywords: [
    'choose a chart',
    'which chart',
    'chart or table',
    'labeled number',
    'how many series',
    'too many series',
  ],
  sections: [
    {
      title: 'Choose a chart',
      content: [
        {
          type: 'prose',
          text: 'Start from the question your reader is asking. Do they want to compare values, see change over time, see how two measures relate, or see how parts make up a whole? Then match the shape of your data to a chart type.',
        },
      ],
      id: 'choose-a-chart',
    },
    {
      title: 'Do you need a chart?',
      content: [
        {
          type: 'prose',
          text: 'Use a chart when the reader needs to see a pattern: a trend, a comparison, a distribution, or a relationship.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            "When the reader looks up exact values, use a table. A table makes each value easy to find and compare, which a chart doesn't.",
            'When the reader needs only one current value, show it as a labeled number. A chart with a single value adds parts without adding meaning.',
          ],
        },
      ],
      id: 'do-you-need-a-chart',
    },
    {
      title: 'Match the data to a chart type',
      content: [
        {
          type: 'table',
          headers: ['What you want to show', 'Use'],
          rows: [
            ['Compare values across a few categories', 'Bar chart'],
            [
              'A part-to-whole split across categories',
              'Stacked bar chart, with few segments',
            ],
            ['Compare sub-groups within each category', 'Grouped bar chart'],
            ['Values on both sides of zero', 'Bar chart with negative values'],
            ['A trend over time or another ordered x', 'Line chart'],
            ['Cumulative or stacked volume over time', 'Stacked area chart'],
            ['The relationship between two measures', 'Scatter chart'],
            [
              'The distribution of one measure within categories',
              'Scatter chart with points spread sideways within each category',
            ],
            [
              'Uncertainty around values',
              'A confidence band around a line, or error bars on bars or points',
            ],
            ['A target or threshold', 'A reference line or reference range'],
            [
              'Two measures with the same unit',
              'Bars and a line on one y scale',
            ],
            [
              'Two measures with different units',
              'Two aligned charts that share the x-axis (see Combining marks)',
            ],
            ['Open, high, low, and close prices', 'Candlestick chart'],
            ['Values that arrive live', 'Streaming line chart'],
            ['Exact values to look up', 'A table'],
          ],
        },
      ],
      id: 'match-the-data-to-a-chart-type',
    },
    {
      title: 'How many series',
      content: [
        {
          type: 'prose',
          text: 'Avoid showing more than 8 series on a chart. Beyond that, series become hard to tell apart. If you need to show more data, consider filtering it, splitting it into several charts, or combining the extra series into an "Other" series.',
        },
        {
          type: 'prose',
          text: 'See Foundations › Assign colors to series for additional details on series colors, their order, and what happens after the last color.',
        },
      ],
      id: 'how-many-series',
    },
  ],
};

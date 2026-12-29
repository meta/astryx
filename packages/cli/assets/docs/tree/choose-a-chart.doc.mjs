// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/choose-a-chart`: decide whether you need a chart, match the data to a chart type, and keep the number of series readable.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'choose-a-chart',
  title: 'Choose a chart',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 3},
  category: 'guide',
  description:
    'Decide whether you need a chart, match the shape of your data to a chart type, and decide how many series to name.',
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
      id: 'choose-a-chart',
    },
    {
      title: 'Match the data to a chart type',
      content: [
        {
          type: 'table',
          headers: ['What you want to show', 'Use'],
          rows: [
            [
              'Compare values across a few categories',
              '**Bar chart** (see "Bar charts" in {@link generic:common-chart-types})',
            ],
            [
              'A part-to-whole split across categories',
              '**Stacked bar chart** (see "Bar charts" in {@link generic:common-chart-types}), with few segments',
            ],
            [
              'Compare sub-groups within each category',
              '**Grouped bar chart** (see "Bar charts" in {@link generic:common-chart-types})',
            ],
            [
              'One series with values above and below zero',
              '**Bar chart** (see "Bar charts" in {@link generic:common-chart-types}), in one color with a zero line',
            ],
            [
              'A trend over time or another ordered x',
              '**Line chart** (see "Line charts" in {@link generic:common-chart-types})',
            ],
            [
              'An amount over time that readers see as a volume from zero, such as storage in use',
              '**Area chart** (see "Area charts" in {@link generic:common-chart-types})',
            ],
            [
              'Cumulative or stacked volume over time',
              '**Stacked area chart** (see "Area charts" in {@link generic:common-chart-types})',
            ],
            [
              'The relationship between two measures',
              '**Scatter chart** (see "Scatter charts" in {@link generic:common-chart-types})',
            ],
            [
              'The distribution of one measure within categories',
              '**Scatter chart with points spread sideways** (see "Scatter charts" in {@link generic:common-chart-types}) within each category',
            ],
            [
              'Changes across two categories, such as team and quarter',
              '**Heatmap** (see "Heatmaps" in {@link generic:common-chart-types})',
            ],
            [
              'Uncertainty around values',
              '**A confidence band around a line or error bars on bars or points** (see "Annotations" under "Combining marks" in {@link generic:common-chart-types})',
            ],
            [
              'A target or threshold',
              '**A reference line or reference range** (see "Annotations" under "Combining marks" in {@link generic:common-chart-types})',
            ],
            [
              'Two measures with the same unit',
              '**Bars and a line on one y-axis** (see "Bars and lines on one y-axis" under "Combining marks" in {@link generic:common-chart-types})',
            ],
            [
              'Two measures with different units',
              '**Two aligned charts that share the x-axis** (see "Related charts" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about})',
            ],
            [
              'Open, high, low, and close prices',
              '**Candlestick chart** (see "Daily share prices" under "Color sets" in {@link generic:chart-color-guidance})',
            ],
            [
              'Values that arrive live',
              '**Streaming line chart** (see "Live and updating data" under "States" in {@link generic:layout-and-interactions-about})',
            ],
            ['Exact values to look up', '`Table`'],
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
          text: 'Name at most 8 series on one chart. The categorical palette has 10 colors, so 8 named series and "Other" each get their own color with one to spare. Beyond that, series become hard to tell apart. Group the rest into one "Other" series: choose the named series by their total over the whole period, and keep the same members in "Other" at every x value. To show more series by name, filter the data or split it into several charts.',
        },
        {
          type: 'prose',
          text: 'When you need several series, learn how to **assign colors that stay consistent** (see "Assign colors to series" in {@link generic:chart-color-guidance}).',
        },
        {
          type: 'prose',
          text: 'For an example that groups the smaller series into one labeled "Other" line, read **Keep product series consistent** (see "Data series" under "Data content" in {@link generic:layout-and-interactions-about}).',
        },
      ],
      id: 'how-many-series',
    },
  ],
};

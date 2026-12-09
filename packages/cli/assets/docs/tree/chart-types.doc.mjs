// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types-and-anatomy/chart-types`: when to use bar, line, area, and scatter charts, and how to combine marks on one chart.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-types',
  title: 'Chart types',
  placement: {
    parent: 'namespace:chart-types-and-anatomy',
    slot: 'guides',
    order: 30,
  },
  category: 'guide',
  description:
    'When to use bar, line, area, and scatter charts, how to combine marks on one chart, and the mistakes to avoid with each.',
  keywords: [
    'bar chart',
    'stacked bar chart',
    'grouped bar chart',
    'line chart',
    'area chart',
    'stacked area chart',
    'combo chart',
    'second y-axis',
    'scatter chart',
    'beeswarm',
  ],
  sections: [
    {
      title: 'Chart types',
      content: [
        {
          type: 'prose',
          text: "Each chart type below says what it's for and the rules it follows, then lists do's and don'ts.",
        },
      ],
      id: 'chart-types',
    },
    {
      title: 'Bar charts',
      content: [
        {
          type: 'prose',
          text: "Use a bar chart to compare values across categories. Bar charts should include zero in the y-axis range, so small differences don't look large.",
        },
        {
          type: 'prose',
          text: "Bars in one series should share one color. Use a different color for a single bar only to highlight it or to show a meaning, such as a status, and say that meaning in text. Giving every bar its own color suggests a difference between categories that the data doesn't carry.",
        },
        {
          type: 'prose',
          text: 'See Foundations › Chart styling › Chart marks for styling details.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Stacked bar chart',
        },
        {
          type: 'prose',
          text: 'Use stacked bars when readers compare the totals, and one part of each total.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Grouped bar chart',
        },
        {
          type: 'prose',
          text: 'Use grouped bars to compare sub-groups within each category.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Grouped and stacked bar chart',
        },
        {
          type: 'prose',
          text: "Use grouped and stacked bars only when readers need both a comparison between sub-groups and the parts of each sub-group's total.",
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: ['Use a single color to show bars in a single series.'],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            "Use a stacked bar chart to compare several parts across categories. Only the bottom segment starts at a shared baseline, and segments that don't share a baseline are hard to compare. Use a grouped bar chart, split bars, or several small charts instead.",
            'Put many bars in each category. The groups get crowded and hard to compare. Filter the series or split the chart instead.',
            'Combine grouping and stacking when a stacked or a grouped chart alone answers the question. Combining both makes a dense chart. Use the simpler chart instead.',
            'Use bars to show a trend over many ordered points, such as daily values for a year. Bars break a continuous trend into separate lengths. Use a line chart instead.',
            "Use bars to show the relationship between two measures. A bar shows one measure per category, so it can't place a record by two values. Use a scatter chart instead.",
            'Use a bar chart when readers need exact values. A table makes each value easy to find. Use a table instead.',
          ],
        },
      ],
      id: 'bar-charts',
    },
    {
      title: 'Line charts',
      content: [
        {
          type: 'prose',
          text: 'Use a line chart to show how a value changes over time or along another ordered x. The slope between points carries the meaning.',
        },
        {
          type: 'prose',
          text: 'Show missing values as gaps rather than as zero. Show dots on a line only when single points matter, for example when data is sparse or readers compare specific measurements. Otherwise, leave them off and let the line carry the trend.',
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Keep the x intervals consistent, so equal distances mean equal time.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            "Draw a line across unordered categories. A line implies an order between categories that don't have one. Use a bar chart instead.",
            "Use a line to show the relationship between two measures. A line joins points in x order, which implies a sequence the records don't have. Use a scatter chart instead.",
          ],
        },
      ],
      id: 'line-charts',
    },
    {
      title: 'Area charts',
      content: [
        {
          type: 'prose',
          text: 'Use an area chart to show volume over time, or how parts of a whole change over time when the areas are stacked.',
        },
        {
          type: 'prose',
          text: 'Area charts include zero in the y-axis range, like bar charts, because readers read the filled height as the value.',
        },
        {
          type: 'prose',
          text: 'Fill opacity and the outline on the top edge are in Foundations › Chart styling › Chart marks.',
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: ['Stack only series that add up to a meaningful total.'],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            "Show several series as overlapping areas that aren't stacked. Overlapping filled areas hide each other. Use a line chart instead.",
            'Use stacked areas to compare many series. In a stack, only the bottom layer sits on a shared baseline, the same problem as in a stacked bar chart. Use lines instead.',
          ],
        },
      ],
      id: 'area-charts',
    },
    {
      title: 'Combining marks',
      content: [
        {
          type: 'prose',
          text: 'Add marks to a chart to show more than one measure, or to give context such as uncertainty or a target.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Bars and lines on one y scale',
        },
        {
          type: 'prose',
          text: 'Use a combined chart when two measures share a unit.',
        },
        {
          type: 'heading',
          level: 4,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: ['Name both measures, so readers know which mark is which.'],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Put two measures with different units on one y-axis, or add a second y-axis for them. A second y-axis invites readers to compare heights that have no common scale. Use two aligned charts that share the x-axis, one above the other, instead.',
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Annotations',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Bands: Use a band to show a range around a line, such as a confidence interval or a forecast range.',
            'Error bars: Use error bars to show uncertainty on bars or points. The low and high ends can differ in length.',
            'Reference lines and ranges: Use a reference line for a target or a threshold, and a reference range for an acceptable band of values.',
          ],
        },
        {
          type: 'heading',
          level: 4,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Say what the band or error bars show, such as a standard deviation, a standard error or a 95% confidence interval.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            "Draw a target as an extra data series. It's context, not data.",
          ],
        },
      ],
      id: 'combining-marks',
    },
    {
      title: 'Scatter charts',
      content: [
        {
          type: 'prose',
          text: 'Use a scatter chart to show the relationship between two measures. Each point is one record, placed by both of its values.',
        },
        {
          type: 'prose',
          text: "You can also use it for the distribution of one measure within categories. Points are spread sideways within their category, in a beeswarm layout, so they don't hide each other.",
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Label both axes with their measures and units, so readers know what each position means.',
            'Give groups shown by color another cue too. Never rely on color alone.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Use a scatter chart for a trend over time. Separate points make readers trace the change themselves, which a line shows directly. Use a line chart instead.',
            "Use a scatter chart to compare totals across categories. A point doesn't show a total as a length readers can compare. Use a bar chart instead.",
            "Connect unordered points with lines. That implies an order the data doesn't have. Connecting points that do have an order, such as a path through time, is fine.",
            'Spread points sideways in a two-measure chart. That moves them off their true values and distorts the relationship.',
          ],
        },
      ],
      id: 'scatter-charts',
    },
  ],
};

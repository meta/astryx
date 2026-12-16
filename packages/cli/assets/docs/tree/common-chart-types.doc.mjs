// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types/common-chart-types`: when to use bar, line, area, and scatter charts, and how to combine marks on one chart.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'common-chart-types',
  title: 'Chart types',
  placement: {
    parent: 'namespace:chart-types',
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
          text: 'Follow the **bar styling guidance** (see {@link generic:chart-color-guidance}) for bar color and corners. Choose shades with enough contrast against the chart surface in both modes. When touching segments are hard to distinguish, add a clear boundary or show their values in text.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders by product',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', orders: 94},\n  {product: 'Jackets', orders: 81},\n  {product: 'Bags', orders: 63},\n];\n\nexport default function BarChart() {\n  return (\n    <Chart\n      title=\"Orders by product\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[bar('orders', {label: 'Orders'})]}\n    />\n  );\n}",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Diverging bar chart',
        },
        {
          type: 'prose',
          text: 'Use diverging bars for positive and negative values. All bars start at zero, and their direction shows the sign without relying on color.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Stacked bar chart',
        },
        {
          type: 'prose',
          text: 'Use stacked bars when readers compare the totals and one part of each total.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders by product and channel',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', online: 64, store: 30},\n  {product: 'Jackets', online: 47, store: 34},\n  {product: 'Bags', online: 36, store: 27},\n];\n\nexport default function StackedBarChart() {\n  const series = [\n    bar('online', {label: 'Online', stack: 'orders'}),\n    bar('store', {label: 'In-store', stack: 'orders'}),\n  ];\n\n  return (\n    <Chart\n      title=\"Orders by product and channel\"\n      subtitle=\"Each bar shows how many orders came from each channel.\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend={{position: 'top'}}\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Orders this year and last year',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', previous: 73, current: 94},\n  {product: 'Jackets', previous: 73, current: 81},\n  {product: 'Bags', previous: 55, current: 63},\n];\n\nexport default function GroupedBarChart() {\n  const series = [\n    bar('previous', {label: 'Last year', group: 'years'}),\n    bar('current', {label: 'This year', group: 'years'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders this year and last year\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend={{position: 'top'}}\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Orders by channel and year',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  bar,\n  useChartColors,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    online: 64,\n    store: 30,\n    previousOnline: 49,\n    previousStore: 24,\n  },\n  {\n    product: 'Jackets',\n    online: 54,\n    store: 26,\n    previousOnline: 34,\n    previousStore: 46,\n  },\n  {\n    product: 'Bags',\n    online: 36,\n    store: 27,\n    previousOnline: 29,\n    previousStore: 26,\n  },\n];\n\nexport default function GroupedStackedBarChart() {\n  const [online, inStore] = useChartColors().categorical(2);\n  const series = [\n    bar('previousOnline', {\n      label: '2025 Online',\n      color: online,\n      group: 'years',\n      stack: 'previous',\n    }),\n    bar('previousStore', {\n      label: '2025 In-store',\n      color: inStore,\n      group: 'years',\n      stack: 'previous',\n    }),\n    bar('online', {\n      label: '2026 Online',\n      color: online,\n      group: 'years',\n      stack: 'current',\n    }),\n    bar('store', {\n      label: '2026 In-store',\n      color: inStore,\n      group: 'years',\n      stack: 'current',\n    }),\n  ];\n  return (\n    <Chart\n      title=\"Orders by channel and year\"\n      subtitle=\"The left bar shows 2025 and the right bar shows 2026.\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend={{\n        position: 'top',\n        items: [\n          {label: 'Online', color: online, type: 'bar'},\n          {label: 'In-store', color: inStore, type: 'bar'},\n        ],\n      }}\n      tooltip\n      series={series}\n    />\n  );\n}",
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
            "Use a stacked bar chart to compare several parts across categories. Only the bottom segment starts at a shared baseline, and segments that don't share a baseline are hard to compare. Try a [grouped bar chart](#bar-charts-grouped-bar-chart), split bars, or several small charts instead.",
            'Put many bars in each category. The groups get crowded and hard to compare. Filter the series or split the chart instead.',
            'Combine grouping and stacking when a stacked or a grouped chart alone answers the question. Combining both makes a dense chart. Use the simpler chart instead.',
            'Use bars to show a trend over many ordered points, such as daily values for a year. Bars break a continuous trend into separate lengths. Use a [line chart](#line-charts) instead.',
            "Use bars to show the relationship between two measures. A bar shows one measure per category, so it can't place a record by two values. Use a [scatter chart](#scatter-charts) instead.",
            'Use a bar chart when readers need exact values. A table makes each value easy to find. Use `Table` instead.',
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
          type: 'code',
          lang: 'tsx',
          label: 'Weekly online orders',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'May 4', online: 58},\n  {week: 'May 11', online: 61},\n  {week: 'May 18', online: 59},\n  {week: 'May 25', online: 46},\n  {week: 'Jun 1', online: 48},\n  {week: 'Jun 8', online: 55},\n  {week: 'Jun 15', online: null},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: null},\n  {week: 'Jul 6', online: 63},\n  {week: 'Jul 13', online: 65},\n  {week: 'Jul 20', online: 65},\n  {week: 'Jul 27', online: 89},\n  {week: 'Aug 3', online: 94},\n  {week: 'Aug 10', online: 71},\n  {week: 'Aug 17', online: 69},\n  {week: 'Aug 24', online: 76},\n];\n\nexport default function LineChart() {\n  return (\n    <Chart\n      title=\"Weekly online orders\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      margin={{top: 8}}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[line('online', {label: 'Online orders', dots: true})]}\n    />\n  );\n}",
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
            "Draw a line across unordered categories. A line implies an order between categories that don't have one. Use a [bar chart](#bar-charts) instead.",
            "Use a line to show the relationship between two measures. A line joins points in x order, which implies a sequence the records don't have. Use a [scatter chart](#scatter-charts) instead.",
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
          text: 'Use the **area styling guidance** (see {@link generic:chart-color-guidance}) to choose the fill opacity and top-edge outline.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Online order volume',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 53},\n  {week: 'Jun 8', online: 56},\n  {week: 'Jun 15', online: 54},\n  {week: 'Jun 22', online: 39},\n  {week: 'Jun 29', online: 46},\n  {week: 'Jul 6', online: 76},\n  {week: 'Jul 13', online: 83},\n  {week: 'Jul 20', online: 80},\n  {week: 'Jul 27', online: 64},\n  {week: 'Aug 3', online: 67},\n];\n\nexport default function AreaChart() {\n  return (\n    <Chart\n      title=\"Online order volume\"\n      subtitle=\"Each point shows one week of orders.\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[area('online', {label: 'Online orders'})]}\n    />\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Total order volume by channel',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 53, store: 28},\n  {week: 'Jun 8', online: 56, store: 38},\n  {week: 'Jun 15', online: 54, store: 30},\n  {week: 'Jun 22', online: 39, store: 31},\n  {week: 'Jun 29', online: 46, store: 49},\n  {week: 'Jul 6', online: 76, store: 24},\n  {week: 'Jul 13', online: 83, store: 38},\n  {week: 'Jul 20', online: 80, store: 29},\n  {week: 'Jul 27', online: 64, store: 52},\n  {week: 'Aug 3', online: 67, store: 36},\n];\n\nexport default function StackedAreaChart() {\n  const series = [\n    area('online', {label: 'Online', stack: 'orders', opacity: 0.4}),\n    area('store', {label: 'In-store', stack: 'orders', opacity: 0.4}),\n  ];\n  return (\n    <Chart\n      title=\"Total order volume by channel\"\n      subtitle=\"Each point shows one week of orders.\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 140]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend={{position: 'top'}}\n      tooltip\n      series={series}\n    />\n  );\n}",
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
            "Show several series as overlapping areas that aren't stacked. Overlapping filled areas hide each other. Use a [line chart](#line-charts) instead.",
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
          type: 'code',
          lang: 'tsx',
          label: 'Orders placed and shipped',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', placed: 67, shipped: 94},\n  {week: 'Jun 8', placed: 73, shipped: 101},\n  {week: 'Jun 15', placed: 69, shipped: 92},\n  {week: 'Jun 22', placed: 81, shipped: 108},\n  {week: 'Jun 29', placed: 76, shipped: 104},\n  {week: 'Jul 6', placed: 70, shipped: 102},\n  {week: 'Jul 13', placed: 77, shipped: 112},\n  {week: 'Jul 20', placed: 74, shipped: 109},\n  {week: 'Jul 27', placed: 66, shipped: 95},\n  {week: 'Aug 3', placed: 72, shipped: 98},\n];\n\nexport default function CombinedChart() {\n  const series = [\n    bar('placed', {label: 'Orders placed'}),\n    line('shipped', {label: 'Orders shipped', dots: true}),\n  ];\n  return (\n    <Chart\n      title=\"Orders placed and shipped\"\n      subtitle=\"Shipments include orders placed in earlier weeks.\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 130]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend={{position: 'top'}}\n      tooltip\n      series={series}\n    />\n  );\n}",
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
            'Put two measures with different units on one y-axis, or add a second y-axis for them. A second y-axis invites readers to compare heights that have no common scale. Instead, **align two charts on the same x-axis** (see {@link generic:layout-and-interactions-about}).',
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
          type: 'code',
          lang: 'tsx',
          label: 'Estimated orders and confidence band',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  band,\n  follow,\n  line,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jul 6', estimate: 94, low: 84, high: 104},\n  {week: 'Jul 13', estimate: 98, low: 89, high: 107},\n  {week: 'Jul 20', estimate: 96, low: 85, high: 107},\n  {week: 'Jul 27', estimate: 86, low: 73, high: 99},\n  {week: 'Aug 3', estimate: 103, low: 91, high: 115},\n  {week: 'Aug 10', estimate: 122, low: 105, high: 139},\n  {week: 'Aug 17', estimate: 116, low: 101, high: 131},\n  {week: 'Aug 24', estimate: 106, low: 96, high: 116},\n  {week: 'Aug 31', estimate: 108, low: 100, high: 116},\n  {week: 'Sep 7', estimate: 113, low: 102, high: 124},\n];\n\nexport default function ConfidenceBandChart() {\n  const estimate = line('estimate', {label: 'Estimated orders'});\n  const series = [\n    band({series: follow(estimate), lower: 'low', upper: 'high'}),\n    estimate,\n  ];\n  return (\n    <Chart\n      title=\"Estimated orders and confidence band\"\n      subtitle=\"The shaded band shows a 95% confidence interval for each week.\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 150]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Average orders with error bars',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, errorBar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', low: 68, mean: 78, high: 88},\n  {product: 'Jackets', low: 51, mean: 62, high: 73},\n  {product: 'Bags', low: 45, mean: 53, high: 61},\n  {product: 'Boots', low: 52, mean: 67, high: 82},\n  {product: 'Hats', low: 40, mean: 46, high: 52},\n  {product: 'Socks', low: 65, mean: 71, high: 77},\n  {product: 'Belts', low: 29, mean: 38, high: 47},\n];\n\nexport default function ErrorBarChart() {\n  const series = [\n    bar('mean', {label: 'Average orders'}),\n    errorBar({low: 'low', high: 'high'}),\n  ];\n  return (\n    <Chart\n      title=\"Average orders with error bars\"\n      subtitle=\"The error bars show 95% confidence intervals.\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders against a weekly target',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42},\n  {week: 'Jun 8', online: 51},\n  {week: 'Jun 15', online: 47},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: 72},\n];\n\nexport default function ReferenceChart() {\n  const series = [\n    referenceLine({y: 55, y2: 65}),\n    line('online', {label: 'Online orders', dots: true}),\n    referenceLine({y: 60, label: 'Target: 60'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders against a weekly target\"\n      subtitle=\"The shaded band spans 55 to 65 orders per week.\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Product views and orders',
          code: '\'use client\';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from \'@astryxdesign/charts\';\n\nconst data = [\n  {views: 29, orders: 15},\n  {views: 36, orders: 20},\n  {views: 39, orders: 11},\n  {views: 45, orders: 27},\n  {views: 50, orders: 16},\n  {views: 53, orders: 31},\n  {views: 58, orders: 24},\n  {views: 64, orders: 39},\n  {views: 67, orders: 22},\n  {views: 73, orders: 35},\n  {views: 76, orders: 48},\n  {views: 84, orders: 32},\n  {views: 87, orders: 42},\n  {views: 95, orders: 52},\n  {views: 102, orders: 46},\n];\n\nexport default function ScatterChart() {\n  return (\n    <Chart\n      title="Product views and orders"\n      subtitle="Product views are measured in hundreds."\n      data={data}\n      xKey="views"\n      xDomain={[20, 110]}\n      height={220}\n      yDomain={[0, 60]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position="left" />\n          <ChartAxis position="bottom" />\n        </>\n      }\n      tooltip\n      series={[dot(\'orders\', {label: \'Orders\'})]}\n    />\n  );\n}',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Delivery times by shipping method',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';\n\nconst data = [\n  {method: 'Standard', days: 2},\n  {method: 'Standard', days: 3},\n  {method: 'Standard', days: 3},\n  {method: 'Standard', days: 4},\n  {method: 'Standard', days: 4},\n  {method: 'Standard', days: 5},\n  {method: 'Express', days: 1},\n  {method: 'Express', days: 1},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 3},\n  {method: 'Pickup', days: 1},\n  {method: 'Pickup', days: 1},\n  {method: 'Pickup', days: 2},\n  {method: 'Pickup', days: 2},\n];\n\nexport default function DistributionChart() {\n  return (\n    <Chart\n      title=\"Delivery times by shipping method\"\n      subtitle=\"Each dot shows how many days an order took to arrive.\"\n      data={data}\n      xKey=\"method\"\n      height={220}\n      yDomain={[0, 6]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[dot('days', {label: 'Days to delivery', dodge: true})]}\n    />\n  );\n}",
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
            'Use a scatter chart for a trend over time. Separate points make readers trace the change themselves, which a line shows directly. Use a [line chart](#line-charts) instead.',
            "Use a scatter chart to compare totals across categories. A point doesn't show a total as a length readers can compare. Use a [bar chart](#bar-charts) instead.",
            "Connect unordered points with lines. That implies an order the data doesn't have. Connecting points that do have an order, such as a path through time, is fine.",
            'Spread points sideways in a two-measure chart. That moves them off their true values and distorts the relationship.',
          ],
        },
      ],
      id: 'scatter-charts',
    },
  ],
};

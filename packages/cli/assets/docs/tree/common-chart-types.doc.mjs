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
          text: 'Follow the [bar styling guidance](/docs/visualization-styling?tab=guidelines#chart-styling-chart-marks) for bar color and corners. Choose shades with enough contrast against the chart surface in both modes. When touching segments are hard to distinguish, add a clear boundary or show their values in text.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders by product',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    orders: 94,\n  },\n  {\n    product: 'Jackets',\n    orders: 81,\n  },\n  {\n    product: 'Bags',\n    orders: 63,\n  },\n];\n\nexport default function BarChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Orders by product\"\n        data={data}\n        xKey=\"product\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[bar('orders', {label: 'Orders'})]}\n      />\n    </VStack>\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Monthly profit and loss',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {month: 'Jan', profit: -12_000},\n  {month: 'Feb', profit: 8_000},\n  {month: 'Mar', profit: -4_000},\n  {month: 'Apr', profit: 16_000},\n  {month: 'May', profit: 12_000},\n];\n\nfunction formatDollars(value: number) {\n  if (value === 0) return '$0';\n  return `${value < 0 ? '−' : '+'}$${Math.abs(value) / 1_000}k`;\n}\n\nexport default function DivergingBarChart() {\n  const blue = `light-dark(${dataVars['--color-data-blue-4']}, ${dataVars['--color-data-blue-3']})`;\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Monthly profit and loss\"\n        subtitle=\"Illustrative data · US dollars\"\n        data={data}\n        xKey=\"month\"\n        height={220}\n        yDomain={[-20_000, 20_000]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis\n              position=\"left\"\n              formatTick={value => formatDollars(Number(value))}\n            />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        tooltip\n        series={[\n          bar('profit', {\n            label: 'Profit or loss',\n            color: blue,\n            formatValue: value => formatDollars(Number(value)),\n          }),\n        ]}\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Table, type TableColumn} from '@astryxdesign/core/Table';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    online: 64,\n    store: 30,\n  },\n  {\n    product: 'Jackets',\n    online: 47,\n    store: 34,\n  },\n  {\n    product: 'Bags',\n    online: 36,\n    store: 27,\n  },\n];\n\nconst columns: TableColumn<(typeof data)[number]>[] = [\n  {key: 'product', header: 'Product'},\n  {key: 'online', header: 'Online', align: 'end'},\n  {key: 'store', header: 'In-store', align: 'end'},\n];\n\nexport default function StackedBarChart() {\n  const online = `light-dark(${dataVars['--color-data-blue-4']}, ${dataVars['--color-data-blue-3']})`;\n  const store = `light-dark(${dataVars['--color-data-blue-3']}, ${dataVars['--color-data-blue-1']})`;\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Orders by product and channel\"\n        data={data}\n        xKey=\"product\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        legend\n        series={[\n          bar('online', {\n            label: 'Online',\n            stack: 'orders',\n            color: online,\n          }),\n          bar('store', {\n            label: 'In-store',\n            stack: 'orders',\n            color: store,\n          }),\n        ]}\n      />\n      <Table\n        aria-label=\"Order counts by product and channel\"\n        columns={columns}\n        data={data}\n        density=\"compact\"\n        idKey=\"product\"\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    previous: 73,\n    current: 94,\n  },\n  {\n    product: 'Jackets',\n    previous: 73,\n    current: 81,\n  },\n  {\n    product: 'Bags',\n    previous: 55,\n    current: 63,\n  },\n];\n\nexport default function GroupedBarChart() {\n  const lastYear = `light-dark(${dataVars['--color-data-blue-3']}, ${dataVars['--color-data-blue-1']})`;\n  const thisYear = `light-dark(${dataVars['--color-data-blue-5']}, ${dataVars['--color-data-blue-3']})`;\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Orders this year and last year\"\n        data={data}\n        xKey=\"product\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        legend\n        series={[\n          bar('previous', {\n            label: 'Last year',\n            group: 'years',\n            color: lastYear,\n          }),\n          bar('current', {\n            label: 'This year',\n            group: 'years',\n            color: thisYear,\n          }),\n        ]}\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    online: 64,\n    store: 30,\n    previousOnline: 49,\n    previousStore: 24,\n  },\n  {\n    product: 'Jackets',\n    online: 54,\n    store: 26,\n    previousOnline: 34,\n    previousStore: 46,\n  },\n  {\n    product: 'Bags',\n    online: 36,\n    store: 27,\n    previousOnline: 29,\n    previousStore: 26,\n  },\n];\n\nexport default function GroupedStackedBarChart() {\n  const online = `light-dark(${dataVars['--color-data-blue-4']}, ${dataVars['--color-data-blue-3']})`;\n  const store = `light-dark(${dataVars['--color-data-pink-5']}, ${dataVars['--color-data-pink-3']})`;\n  const previousOnline = `light-dark(${dataVars['--color-data-blue-3']}, ${dataVars['--color-data-blue-1']})`;\n  const previousStore = `light-dark(${dataVars['--color-data-categorical-pink']}, ${dataVars['--color-data-pink-1']})`;\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Orders by channel and year\"\n        subtitle=\"Left: 2025 · Right: 2026\"\n        data={data}\n        xKey=\"product\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        legend\n        series={[\n          bar('previousOnline', {\n            label: '2025 Online',\n            group: 'years',\n            stack: 'previous',\n            color: previousOnline,\n          }),\n          bar('previousStore', {\n            label: '2025 In-store',\n            group: 'years',\n            stack: 'previous',\n            color: previousStore,\n          }),\n          bar('online', {\n            label: '2026 Online',\n            group: 'years',\n            stack: 'current',\n            color: online,\n          }),\n          bar('store', {\n            label: '2026 In-store',\n            group: 'years',\n            stack: 'current',\n            color: store,\n          }),\n        ]}\n      />\n    </VStack>\n  );\n}",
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
            'Use a bar chart when readers need exact values. A table makes each value easy to find. Use a [table](/components/Table) instead.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    week: 'Jun 1',\n    online: 42,\n  },\n  {\n    week: 'Jun 8',\n    online: 51,\n  },\n  {\n    week: 'Jun 15',\n    online: null,\n  },\n  {\n    week: 'Jun 22',\n    online: 61,\n  },\n  {\n    week: 'Jun 29',\n    online: 72,\n  },\n];\n\nexport default function LineChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Weekly online orders\"\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 90]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[line('online', {label: 'Online orders', dots: true})]}\n      />\n    </VStack>\n  );\n}",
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
          text: 'Use the [area styling guidance](/docs/visualization-styling?tab=guidelines#chart-styling-chart-marks) to choose the fill opacity and top-edge outline.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Online order volume',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    week: 'Jun 1',\n    online: 42,\n  },\n  {\n    week: 'Jun 8',\n    online: 51,\n  },\n  {\n    week: 'Jun 15',\n    online: 47,\n  },\n  {\n    week: 'Jun 22',\n    online: 61,\n  },\n  {\n    week: 'Jun 29',\n    online: 72,\n  },\n];\n\nexport default function AreaChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Online order volume\"\n        subtitle=\"Orders per week\"\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 90]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[area('online', {label: 'Online orders'})]}\n      />\n    </VStack>\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Total order volume by channel',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    week: 'Jun 1',\n    online: 42,\n    store: 25,\n  },\n  {\n    week: 'Jun 8',\n    online: 51,\n    store: 29,\n  },\n  {\n    week: 'Jun 15',\n    online: 47,\n    store: 36,\n  },\n  {\n    week: 'Jun 22',\n    online: 61,\n    store: 37,\n  },\n  {\n    week: 'Jun 29',\n    online: 72,\n    store: 42,\n  },\n];\n\nexport default function StackedAreaChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Total order volume by channel\"\n        subtitle=\"Orders per week\"\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 130]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        legend\n        series={[\n          area('online', {label: 'Online', stack: 'orders', opacity: 0.4}),\n          area('store', {label: 'In-store', stack: 'orders', opacity: 0.4}),\n        ]}\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    week: 'Jun 1',\n    placed: 67,\n    shipped: 68,\n  },\n  {\n    week: 'Jun 8',\n    placed: 80,\n    shipped: 74,\n  },\n  {\n    week: 'Jun 15',\n    placed: 83,\n    shipped: 78,\n  },\n  {\n    week: 'Jun 22',\n    placed: 98,\n    shipped: 83,\n  },\n  {\n    week: 'Jun 29',\n    placed: 114,\n    shipped: 93,\n  },\n];\n\nexport default function CombinedChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Orders placed and shipped\"\n        subtitle=\"Orders per week\"\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 130]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        legend\n        series={[\n          bar('placed', {label: 'Orders placed'}),\n          line('shipped', {label: 'Orders shipped', dots: true}),\n        ]}\n      />\n    </VStack>\n  );\n}",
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
            'Put two measures with different units on one y-axis, or add a second y-axis for them. A second y-axis invites readers to compare heights that have no common scale. Instead, [align two charts on the same x-axis](/docs/visualization-layout-and-interactions?tab=guidelines#compare-related-charts).',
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
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  band,\n  follow,\n  line,\n} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    week: 'Jul 6',\n    estimate: 92,\n    low: 83,\n    high: 101,\n  },\n  {\n    week: 'Jul 13',\n    estimate: 101,\n    low: 88,\n    high: 114,\n  },\n  {\n    week: 'Jul 20',\n    estimate: 110,\n    low: 94,\n    high: 126,\n  },\n  {\n    week: 'Jul 27',\n    estimate: 117,\n    low: 97,\n    high: 137,\n  },\n];\n\nexport default function ConfidenceBandChart() {\n  const estimate = line('estimate', {label: 'Estimated orders'});\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Estimated orders and confidence band\"\n        subtitle=\"Orders per week · Pointwise 95% confidence band\"\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 150]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          band({series: follow(estimate), lower: 'low', upper: 'high'}),\n          estimate,\n        ]}\n      />\n    </VStack>\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Average orders with error bars',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, errorBar} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    low: 68,\n    mean: 78,\n    high: 88,\n  },\n  {\n    product: 'Jackets',\n    low: 51,\n    mean: 62,\n    high: 73,\n  },\n  {\n    product: 'Bags',\n    low: 45,\n    mean: 53,\n    high: 61,\n  },\n];\n\nexport default function ErrorBarChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Average orders with error bars\"\n        subtitle=\"95% confidence intervals\"\n        data={data}\n        xKey=\"product\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          bar('mean', {label: 'Average orders'}),\n          errorBar({low: 'low', high: 'high'}),\n        ]}\n      />\n    </VStack>\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders against a weekly target',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n  useChartColors,\n} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {\n    week: 'Jun 1',\n    online: 42,\n  },\n  {\n    week: 'Jun 8',\n    online: 51,\n  },\n  {\n    week: 'Jun 15',\n    online: 47,\n  },\n  {\n    week: 'Jun 22',\n    online: 61,\n  },\n  {\n    week: 'Jun 29',\n    online: 72,\n  },\n];\n\nexport default function ReferenceChart() {\n  const {sequential} = useChartColors();\n  const targetColor = `light-dark(${dataVars['--color-data-purple-5']}, ${dataVars['--color-data-purple-2']})`;\n  const rangeColor = sequential.purple(5)[2];\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Orders against a weekly target\"\n        subtitle=\"Orders per week · Near target: 55–65\"\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          referenceLine({\n            y: 55,\n            y2: 65,\n            color: rangeColor,\n            bandOpacity: 0.16,\n          }),\n          line('online', {label: 'Online orders', dots: true}),\n          referenceLine({\n            y: 60,\n            color: targetColor,\n            label: 'Target: 60',\n            strokeDasharray: '4 4',\n          }),\n        ]}\n      />\n    </VStack>\n  );\n}",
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
          code: '\'use client\';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from \'@astryxdesign/charts\';\nimport {VStack} from \'@astryxdesign/core/Layout\';\n\nconst data = [\n  {\n    views: 32,\n    orders: 16,\n  },\n  {\n    views: 38,\n    orders: 22,\n  },\n  {\n    views: 44,\n    orders: 18,\n  },\n  {\n    views: 50,\n    orders: 24,\n  },\n  {\n    views: 55,\n    orders: 33,\n  },\n  {\n    views: 57,\n    orders: 25,\n  },\n  {\n    views: 63,\n    orders: 37,\n  },\n  {\n    views: 71,\n    orders: 33,\n  },\n  {\n    views: 76,\n    orders: 38,\n  },\n  {\n    views: 84,\n    orders: 43,\n  },\n  {\n    views: 92,\n    orders: 41,\n  },\n  {\n    views: 100,\n    orders: 52,\n  },\n];\n\nexport default function ScatterChart() {\n  return (\n    <VStack width="min(540px, calc(100vw - 88px))">\n      <Chart\n        title="Product views and orders"\n        subtitle="Product views (hundreds) · Orders"\n        data={data}\n        xKey="views"\n        xDomain={[20, 110]}\n        height={220}\n        yDomain={[0, 60]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position="left" />\n            <ChartAxis position="bottom" />\n          </>\n        }\n        series={[dot(\'orders\', {label: \'Orders\'})]}\n      />\n    </VStack>\n  );\n}',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Delivery times by shipping method',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {\n    method: 'Standard',\n    days: 2,\n  },\n  {\n    method: 'Standard',\n    days: 3,\n  },\n  {\n    method: 'Standard',\n    days: 3,\n  },\n  {\n    method: 'Standard',\n    days: 4,\n  },\n  {\n    method: 'Standard',\n    days: 4,\n  },\n  {\n    method: 'Standard',\n    days: 5,\n  },\n  {\n    method: 'Express',\n    days: 1,\n  },\n  {\n    method: 'Express',\n    days: 1,\n  },\n  {\n    method: 'Express',\n    days: 2,\n  },\n  {\n    method: 'Express',\n    days: 2,\n  },\n  {\n    method: 'Express',\n    days: 2,\n  },\n  {\n    method: 'Express',\n    days: 3,\n  },\n  {\n    method: 'Pickup',\n    days: 0,\n  },\n  {\n    method: 'Pickup',\n    days: 0,\n  },\n  {\n    method: 'Pickup',\n    days: 1,\n  },\n  {\n    method: 'Pickup',\n    days: 1,\n  },\n  {\n    method: 'Pickup',\n    days: 2,\n  },\n  {\n    method: 'Pickup',\n    days: 2,\n  },\n];\n\nexport default function DistributionChart() {\n  return (\n    <VStack width=\"min(540px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Delivery times by shipping method\"\n        subtitle=\"Days from order to delivery\"\n        data={data}\n        xKey=\"method\"\n        height={220}\n        yDomain={[0, 6]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[dot('days', {label: 'Days to delivery', dodge: true})]}\n      />\n    </VStack>\n  );\n}",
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

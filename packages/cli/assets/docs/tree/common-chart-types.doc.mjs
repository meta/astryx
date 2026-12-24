// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types/common-chart-types`: when to use bar, line, area, and scatter charts and heatmaps, and how to combine marks on one chart.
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
    'When to use bar, line, area, and scatter charts and heatmaps, how to combine marks on one chart, pointers to the Recharts, D3, and Vega-Lite recipes, and the mistakes to avoid with each.',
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
    'heatmap',
    'diverging heatmap',
  ],
  sections: [
    {
      title: 'Bar charts',
      content: [
        {
          type: 'prose',
          text: 'Use a bar chart to compare values across categories. Bar charts should include zero in the y-axis range, so small differences don\'t look large. The **zero baseline guidance** (see "Accuracy" under "Data content" in {@link generic:layout-and-interactions-about}) covers line charts and log scales.',
        },
        {
          type: 'prose',
          text: "Bars in one series should share one color. Use a different color for a single bar only to highlight it or to show a meaning, such as a status, and say that meaning in text. Giving every bar its own color suggests a difference between categories that the data doesn't carry.",
        },
        {
          type: 'prose',
          text: 'Follow the **bar styling guidance** (see "Chart marks" under "Chart styling" in {@link generic:chart-color-guidance}) for bar color and corners. Choose shades with enough contrast against the chart surface in both modes. When touching segments are hard to distinguish, add a clear boundary or show their values in text.',
        },
        {
          type: 'prose',
          text: 'In other libraries: In Recharts, use `Bar`: a shared `stackId` stacks series, and bars without one sit side by side. In D3, draw `rect` marks on a `scaleBand()` x scale, with `stack()` for stacks. In Vega-Lite, use `mark: \'bar\'`: a `color` field stacks by default, and `xOffset` groups. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'prose',
          text: '**Defaults by chart type** (see {@link generic:chart-defaults}) sets the orientation, value labels, and corners of each kind of bar chart.',
        },
        {
          type: 'prose',
          text: 'Round the end away from the baseline with `--radius-inner`, within the corner limit in "Corner radius limits" under "Chart styling" in {@link generic:chart-color-guidance}. For Recharts, D3, and Vega-Lite code, see "Bar corners" under "Chart type recipes" in {@link generic:layout-and-interactions-about}.',
        },
        {
          type: 'prose',
          text: 'The live examples in this guide use Astryx Charts, which is canary-only. **Visualization** (see {@link generic:visualization-overview}) says how to install it, and how to build the same charts on a stable Core with another renderer.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders by product',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', orders: 94},\n  {product: 'Jackets', orders: 81},\n  {product: 'Bags', orders: 63},\n];\n\nexport default function BarChart() {\n  return (\n    <Chart\n      title=\"Orders by product\"\n      subtitle=\"Orders per week\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[bar('orders', {label: 'Orders'})]}\n    />\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', online: 64, store: 30},\n  {product: 'Jackets', online: 47, store: 34},\n  {product: 'Bags', online: 36, store: 27},\n];\n\nexport default function StackedBarChart() {\n  const series = [\n    bar('online', {label: 'Online', stack: 'orders'}),\n    bar('store', {label: 'In-store', stack: 'orders'}),\n  ];\n\n  return (\n    <Chart\n      title=\"Orders by product and channel\"\n      subtitle=\"Orders per week\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Separate the segments with a 1px line in the surface color behind the chart, and round only the outer end of each stack: its highest segment that has a value. Keep the segments in legend order, as "Non-color cues" in {@link generic:chart-defaults} says. Astryx Charts doesn\'t draw the separator yet. For Recharts, D3, and Vega-Lite code, see "Stacked bars" under "Chart type recipes" in {@link generic:layout-and-interactions-about}.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', previous: 73, current: 94},\n  {product: 'Jackets', previous: 73, current: 81},\n  {product: 'Bags', previous: 55, current: 63},\n];\n\nexport default function GroupedBarChart() {\n  const series = [\n    bar('previous', {label: 'Last year', group: 'years'}),\n    bar('current', {label: 'This year', group: 'years'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders this year and last year\"\n      subtitle=\"Average orders per week · Left: last year · Right: this year\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: "Name each group under its bars, such as Last year and This year under each pair. Astryx Charts can't label the groups yet, so this example names them in the subtitle; use the subtitle only when your renderer can't label them.",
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
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartSwatch,\n  bar,\n  useChartColors,\n  type TooltipSeriesValue,\n} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    online: 64,\n    store: 30,\n    previousOnline: 49,\n    previousStore: 24,\n  },\n  {\n    product: 'Jackets',\n    online: 54,\n    store: 26,\n    previousOnline: 34,\n    previousStore: 46,\n  },\n  {\n    product: 'Bags',\n    online: 36,\n    store: 27,\n    previousOnline: 29,\n    previousStore: 26,\n  },\n];\n\nconst years = [\n  {year: '2025', online: 'previousOnline', store: 'previousStore'},\n  {year: '2026', online: 'online', store: 'store'},\n];\n\n// The default card lists four rows. This one groups them by year, with the\n// default card's text styles and swatches.\nfunction YearTooltip(\n  product: unknown,\n  rows: TooltipSeriesValue[],\n  online: string,\n  store: string,\n) {\n  const rowFor = (key: string) => rows.find(row => row.key === key);\n  return (\n    <VStack gap={2}>\n      <Text type=\"body\" weight=\"semibold\">\n        {String(product)}\n      </Text>\n      {years.map(({year, ...keys}) => (\n        <VStack key={year} gap={1}>\n          <Text type=\"supporting\" weight=\"semibold\" color=\"primary\">\n            {year}\n          </Text>\n          {(\n            [\n              ['Online', online, rowFor(keys.online)],\n              ['In-store', store, rowFor(keys.store)],\n            ] as const\n          ).map(([channel, color, row]) => (\n            <HStack key={channel} gap={2} vAlign=\"center\">\n              <ChartSwatch color={color} variant=\"square\" />\n              <Text type=\"supporting\">{channel}</Text>\n              <Text type=\"supporting\" weight=\"semibold\">\n                {row?.formattedValue ?? 'No data'}\n              </Text>\n            </HStack>\n          ))}\n        </VStack>\n      ))}\n    </VStack>\n  );\n}\n\nexport default function GroupedStackedBarChart() {\n  // Color by channel, the same in both years, so readers compare each channel\n  // across years. The legend lists the channels once.\n  const [online, store] = useChartColors().categorical(2);\n  const series = [\n    bar('previousOnline', {\n      color: online,\n      label: '2025 Online',\n      group: 'years',\n      stack: 'previous',\n    }),\n    bar('previousStore', {\n      color: store,\n      label: '2025 In-store',\n      group: 'years',\n      stack: 'previous',\n    }),\n    bar('online', {\n      color: online,\n      label: '2026 Online',\n      group: 'years',\n      stack: 'current',\n    }),\n    bar('store', {\n      color: store,\n      label: '2026 In-store',\n      group: 'years',\n      stack: 'current',\n    }),\n  ];\n  return (\n    <Chart\n      title=\"Orders by channel and year\"\n      subtitle=\"Average orders per week · Left: 2025 · Right: 2026\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend={{\n        items: [\n          {label: 'Online', color: online, type: 'bar'},\n          {label: 'In-store', color: store, type: 'bar'},\n        ],\n      }}\n      tooltip={{\n        render: (product, rows) => YearTooltip(product, rows, online, store),\n      }}\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: "Give each segment one color in every group, such as Online in one color and In-store in another in both years, so readers compare a segment across groups. The legend lists each segment once. Name each group under its bars, and keep the segments in legend order, as for stacked bars. Astryx Charts can't label the groups yet, so this example names them in the subtitle.",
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
            'Use a stacked bar chart to compare several parts across categories. Only the bottom segment starts at a shared baseline, and segments that don\'t share a baseline are hard to compare. Try a **grouped bar chart** (see "Grouped bar chart" under "Bar charts" in this guide), split bars, or several small charts instead.',
            'Put many bars in each category. The groups get crowded and hard to compare. Filter the series or split the chart instead.',
            'Combine grouping and stacking when a stacked or a grouped chart alone answers the question. Combining both makes a dense chart. Use the simpler chart instead.',
            'Use bars to show a trend over many ordered points, such as daily values for a year. Bars break a continuous trend into separate lengths. Use a **line chart** (see "Line charts" in this guide) instead.',
            'Use bars to show the relationship between two measures. A bar shows one measure per category, so it can\'t place a record by two values. Use a **scatter chart** (see "Scatter charts" in this guide) instead.',
            'Use a bar chart when readers need exact values. Use `Table` instead, as **Choose a chart** (see "Choose a chart" in {@link generic:choose-a-chart}) says.',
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
          text: 'Show **missing values as gaps** (see "Missing, zero, and estimated values" under "Data content" in {@link generic:layout-and-interactions-about}), not as zero. Use the dots that **Defaults by chart type** (see {@link generic:chart-defaults}) sets for lines.',
        },
        {
          type: 'prose',
          text: 'In other libraries: In Recharts, `Line` leaves a gap at a `null` value unless you set `connectNulls`. In D3, keep the gap with `line().defined(d => d.value != null)`. In Vega-Lite, `mark: \'line\'` breaks at a `null` value. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'prose',
          text: 'With several lines, inspect one x value at a time and read every series at it. For Recharts, D3, and Vega-Lite code, see "Keyboard for several lines" under "Line, legend, and data recipes" in {@link generic:layout-and-interactions-about}.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Weekly online orders',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'May 4', online: 58},\n  {week: 'May 11', online: 61},\n  {week: 'May 18', online: 59},\n  {week: 'May 25', online: 46},\n  {week: 'Jun 1', online: 48},\n  {week: 'Jun 8', online: 55},\n  {week: 'Jun 15', online: null},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: null},\n  {week: 'Jul 6', online: 63},\n  {week: 'Jul 13', online: 65},\n  {week: 'Jul 20', online: 65},\n  {week: 'Jul 27', online: 89},\n  {week: 'Aug 3', online: 94},\n  {week: 'Aug 10', online: 71},\n  {week: 'Aug 17', online: 69},\n  {week: 'Aug 24', online: 76},\n];\n\nexport default function LineChart() {\n  return (\n    <Chart\n      title=\"Weekly online orders\"\n      subtitle=\"Orders per week · Weeks of May 4–Aug 24 · No data for Jun 15 and 29\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[line('online', {label: 'Online orders', dots: true})]}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'June 22 appears as a single dot because the June 15 and June 29 reports are missing. The gaps do not mean zero orders.',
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
            'Space points by their time, so **equal distances mean equal time** (see "Accuracy" under "Data content" in {@link generic:layout-and-interactions-about}).',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Draw a line across unordered categories. A line implies an order between categories that don\'t have one. Use a **bar chart** (see "Bar charts" in this guide) instead.',
            'Use a line to show the relationship between two measures. A line joins points in x order, which implies a sequence the records don\'t have. Use a **scatter chart** (see "Scatter charts" in this guide) instead.',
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
          text: 'Use an area chart to show volume over time, or how parts of a whole change over time when the areas are stacked. Volume is an amount readers see from zero, such as storage in use. Use a line instead for rates, averages, prices, and other values where the change matters more than the amount.',
        },
        {
          type: 'prose',
          text: 'Area charts include zero in the y-axis range, like bar charts, because readers read the filled height as the value.',
        },
        {
          type: 'prose',
          text: 'Use the **area styling guidance** (see "Chart marks" under "Chart styling" in {@link generic:chart-color-guidance}) to choose the fill opacity and top-edge outline.',
        },
        {
          type: 'prose',
          text: 'In other libraries: In Recharts, use `Area` with `fillOpacity={0.3}`, and a shared `stackId` to stack. In D3, use `area()`, with `stack()` for stacked areas. In Vega-Lite, use `mark: \'area\'` with `opacity: 0.3`: a `color` field stacks by default. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Online order volume',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 53},\n  {week: 'Jun 8', online: 56},\n  {week: 'Jun 15', online: 54},\n  {week: 'Jun 22', online: 39},\n  {week: 'Jun 29', online: 46},\n  {week: 'Jul 6', online: 76},\n  {week: 'Jul 13', online: 83},\n  {week: 'Jul 20', online: 80},\n  {week: 'Jul 27', online: 64},\n  {week: 'Aug 3', online: 67},\n];\n\nexport default function AreaChart() {\n  return (\n    <Chart\n      title=\"Online order volume\"\n      subtitle=\"Orders per week · Weeks of Jun 1–Aug 3\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[area('online', {label: 'Online orders'})]}\n    />\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Total order volume by channel',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 53, store: 28},\n  {week: 'Jun 8', online: 56, store: 38},\n  {week: 'Jun 15', online: 54, store: 30},\n  {week: 'Jun 22', online: 39, store: 31},\n  {week: 'Jun 29', online: 46, store: 49},\n  {week: 'Jul 6', online: 76, store: 24},\n  {week: 'Jul 13', online: 83, store: 38},\n  {week: 'Jul 20', online: 80, store: 29},\n  {week: 'Jul 27', online: 64, store: 52},\n  {week: 'Aug 3', online: 67, store: 36},\n];\n\nexport default function StackedAreaChart() {\n  const series = [\n    area('online', {label: 'Online', stack: 'orders'}),\n    area('store', {label: 'In-store', stack: 'orders'}),\n  ];\n  return (\n    <Chart\n      title=\"Total order volume by channel\"\n      subtitle=\"Orders per week · Weeks of Jun 1–Aug 3\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 140]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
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
            'Show several series as overlapping areas that aren\'t stacked. Overlapping filled areas hide each other. Use a **line chart** (see "Line charts" in this guide) instead.',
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
          type: 'prose',
          text: 'In other libraries: In Recharts, put `Bar` and `Line` in a `ComposedChart`, add `ErrorBar` inside a `Bar`, use an `Area` whose values are `[low, high]` for a band, and use `ReferenceLine` or `ReferenceArea` for a target. In D3, draw each mark in its own group, in the layer order of "Annotations" under "Chart styling" in {@link generic:chart-color-guidance}. In Vega-Lite, `layer` the marks, with `errorbar`, `errorband`, and a `rule` or `rect` for a target. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Bars and lines on one y-axis',
        },
        {
          type: 'prose',
          text: 'Use a combined chart when two measures share a unit.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders placed and shipped',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', placed: 67, shipped: 94},\n  {week: 'Jun 8', placed: 73, shipped: 101},\n  {week: 'Jun 15', placed: 69, shipped: 92},\n  {week: 'Jun 22', placed: 81, shipped: 108},\n  {week: 'Jun 29', placed: 76, shipped: 104},\n  {week: 'Jul 6', placed: 70, shipped: 102},\n  {week: 'Jul 13', placed: 77, shipped: 112},\n  {week: 'Jul 20', placed: 74, shipped: 109},\n  {week: 'Jul 27', placed: 66, shipped: 95},\n  {week: 'Aug 3', placed: 72, shipped: 98},\n];\n\nexport default function CombinedChart() {\n  const series = [\n    bar('placed', {label: 'Orders placed'}),\n    line('shipped', {label: 'Orders shipped'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders placed and shipped\"\n      subtitle=\"Orders per week · Weeks of Jun 1–Aug 3\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 130]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Give each series its own color, also when two aligned charts show them: assign colors by series, not by chart, so the second chart doesn\'t start again at the first color. Draw the bars first, with `--radius-inner` ends, and the line above them. For Recharts, D3, and Vega-Lite code, see "Bars and a line" under "Chart type recipes" in {@link generic:layout-and-interactions-about}.',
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
            'Put two measures with different units on one y-axis, or add a second y-axis for them. A second y-axis invites readers to compare heights that have no common scale. Instead, **align two charts on the same x-axis** (see "Related charts" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about}).',
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Annotations',
        },
        {
          type: 'prose',
          text: 'Use an annotation for context the data doesn\'t carry, such as uncertainty or a target. The **annotation types** (see "Annotations" in {@link generic:chart-anatomy}) say what each one shows and when to use it.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Estimated weekly orders',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  band,\n  follow,\n  line,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jul 6', estimate: 94, low: 84, high: 104},\n  {week: 'Jul 13', estimate: 98, low: 89, high: 107},\n  {week: 'Jul 20', estimate: 96, low: 85, high: 107},\n  {week: 'Jul 27', estimate: 86, low: 73, high: 99},\n  {week: 'Aug 3', estimate: 103, low: 91, high: 115},\n  {week: 'Aug 10', estimate: 122, low: 105, high: 139},\n  {week: 'Aug 17', estimate: 116, low: 101, high: 131},\n  {week: 'Aug 24', estimate: 106, low: 96, high: 116},\n  {week: 'Aug 31', estimate: 108, low: 100, high: 116},\n  {week: 'Sep 7', estimate: 113, low: 102, high: 124},\n];\n\nexport default function ConfidenceBandChart() {\n  const estimate = line('estimate', {label: 'Estimated orders'});\n  const series = [\n    band({series: follow(estimate), lower: 'low', upper: 'high'}),\n    estimate,\n  ];\n  return (\n    <Chart\n      title=\"Estimated weekly orders\"\n      subtitle=\"Orders per week · Weeks of Jul 6–Sep 7 · Pointwise 95% confidence band\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 150]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The shaded band shows a 95% confidence interval for each weekly estimate, not a range for individual order counts.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Average orders by product',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, errorBar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', low: 68, mean: 78, high: 88},\n  {product: 'Jackets', low: 51, mean: 62, high: 73},\n  {product: 'Bags', low: 45, mean: 53, high: 61},\n  {product: 'Boots', low: 52, mean: 67, high: 82},\n  {product: 'Hats', low: 40, mean: 46, high: 52},\n  {product: 'Socks', low: 65, mean: 71, high: 77},\n  {product: 'Belts', low: 29, mean: 38, high: 47},\n];\n\nexport default function ErrorBarChart() {\n  const series = [\n    bar('mean', {label: 'Average orders'}),\n    errorBar({low: 'low', high: 'high'}),\n  ];\n  return (\n    <Chart\n      title=\"Average orders by product\"\n      subtitle=\"Orders per week · 95% confidence intervals\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The bars show average orders for each product, and the whiskers show the 95% confidence interval around each average.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders against a weekly target',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42},\n  {week: 'Jun 8', online: 51},\n  {week: 'Jun 15', online: 47},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: 72},\n];\n\nexport default function ReferenceChart() {\n  const series = [\n    referenceLine({y: 55, y2: 65}),\n    line('online', {label: 'Online orders'}),\n    referenceLine({y: 60, label: 'Target: 60'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders against a weekly target\"\n      subtitle=\"Orders per week · Weeks of Jun 1–29 · Near target: 55–65\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The dashed line marks the 60-order target. The shaded band shows the near-target range of 55 to 65 orders.',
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
          type: 'prose',
          text: 'In other libraries: In Recharts, use `Scatter` in a `ScatterChart`. In D3, draw `circle` marks on two linear scales, and spread points sideways with `forceSimulation()` and `forceCollide()`. In Vega-Lite, use `mark: \'point\'`, and jitter points with an `xOffset` from a `random()` calculation. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Product views and orders',
          code: '\'use client\';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from \'@astryxdesign/charts\';\n\nconst data = [\n  {views: 29, orders: 15},\n  {views: 36, orders: 20},\n  {views: 39, orders: 11},\n  {views: 45, orders: 27},\n  {views: 50, orders: 16},\n  {views: 53, orders: 31},\n  {views: 58, orders: 24},\n  {views: 64, orders: 39},\n  {views: 67, orders: 22},\n  {views: 73, orders: 35},\n  {views: 76, orders: 48},\n  {views: 84, orders: 32},\n  {views: 87, orders: 42},\n  {views: 95, orders: 52},\n  {views: 102, orders: 46},\n];\n\nexport default function ScatterChart() {\n  return (\n    <Chart\n      title="Product views and orders"\n      subtitle="Product views (hundreds) · Orders"\n      data={data}\n      xKey="views"\n      xDomain={[20, 110]}\n      height={220}\n      yDomain={[0, 60]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position="left" />\n          <ChartAxis position="bottom" />\n        </>\n      }\n      tooltip\n      series={[dot(\'orders\', {label: \'Orders\'})]}\n    />\n  );\n}',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Delivery times by shipping method',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';\n\nconst data = [\n  {method: 'Standard', days: 2},\n  {method: 'Standard', days: 3},\n  {method: 'Standard', days: 3},\n  {method: 'Standard', days: 4},\n  {method: 'Standard', days: 4},\n  {method: 'Standard', days: 5},\n  {method: 'Express', days: 1},\n  {method: 'Express', days: 1},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 3},\n  {method: 'Pickup', days: 1},\n  {method: 'Pickup', days: 1},\n  {method: 'Pickup', days: 2},\n  {method: 'Pickup', days: 2},\n  {method: 'Pickup', days: 3},\n  {method: 'Pickup', days: 3},\n];\n\nexport default function DistributionChart() {\n  return (\n    <Chart\n      title=\"Delivery times by shipping method\"\n      subtitle=\"Days from order to delivery\"\n      data={data}\n      xKey=\"method\"\n      height={220}\n      yDomain={[0, 6]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[dot('days', {label: 'Days to delivery', dodge: true})]}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each dot is a shipment. Spreading the dots sideways keeps shipments with the same delivery time visible.',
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
            'Distinguish groups with **more than color** (see "Color and contrast" in {@link generic:chart-color-and-contrast}).',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Use a scatter chart for a trend over time. Separate points make readers trace the change themselves, which a line shows directly. Use a **line chart** (see "Line charts" in this guide) instead.',
            'Use a scatter chart to compare totals across categories. A point doesn\'t show a total as a length readers can compare. Use a **bar chart** (see "Bar charts" in this guide) instead.',
            "Connect unordered points with lines. That implies an order the data doesn't have. Connecting points that do have an order, such as a path through time, is fine.",
            'Spread points sideways in a two-measure chart. That moves them off their true values and distorts the relationship.',
          ],
        },
      ],
      id: 'scatter-charts',
    },
    {
      title: 'Heatmaps',
      content: [
        {
          type: 'prose',
          text: 'Use a heatmap to show one measure across two sets of categories, such as team and quarter. Each cell is one pair of categories, and its color shows the value. Readers see patterns across rows and columns, not exact values.',
        },
        {
          type: 'prose',
          text: 'Color counts and other values that start at zero with a **sequential scale** (see "Sequential" in {@link generic:chart-sequential-colors}). Use a **diverging scale** (see "Diverging" in {@link generic:chart-diverging-colors}) only for values on both sides of a meaningful midpoint, such as a change from zero, and make it symmetric around that midpoint, so equal changes get equal shades.',
        },
        {
          type: 'prose',
          text: 'Use stepped bands or a continuous scale, and match the legend to it: one key per band, or a color strip. Label both ends and the unit. To print values in the cells, follow "Text on data colors" in {@link generic:chart-defaults}.',
        },
        {
          type: 'prose',
          text: 'Color alone does not give a value. Label both ends of the scale and name its unit, and show the exact values in text, such as a table the reader can open. Mark a missing value as "No data", and never color it as zero.',
        },
        {
          type: 'prose',
          text: 'In other libraries: Recharts has no heatmap mark. In D3, draw `rect` marks on two `scaleBand()` scales. Color counts with `scaleSequential()`, or `scaleQuantize()` for stepped bands, and use `scaleDiverging()` only around a meaningful midpoint. In Vega-Lite, use `mark: \'rect\'` with a nominal `x` and `y` and a sequential color scale, and set `domainMid` only for a meaningful midpoint. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Headcount change by team',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  heatmapGL,\n  isBandScale,\n  useChart,\n} from '@astryxdesign/charts';\nimport {useMemo} from 'react';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst quarters = ['Q1', 'Q2', 'Q3', 'Q4'];\nconst rows = [\n  {team: 'Design', change: [1, 0, -2, 3]},\n  {team: 'Engineering', change: [5, 3, -1, 6]},\n  {team: 'Research', change: [null, 2, 4, 1]},\n  {team: 'Sales', change: [-3, -6, -2, 1]},\n  {team: 'Support', change: [-1, -4, 0, 2]},\n];\n// A missing value gets no cell, so the heatmap never colors it as 0.\nconst data = rows.flatMap(({team, change}) =>\n  change.flatMap((people, index) =>\n    people == null ? [] : [{quarter: quarters[index], team, people}],\n  ),\n);\nconst missing = rows.flatMap(({team, change}) =>\n  change.flatMap((people, index) =>\n    people == null ? [{quarter: quarters[index], team}] : [],\n  ),\n);\nconst limit = 6;\nconst domain: [number, number] = [-limit, limit];\nconst margin = {left: 88};\n\n// Each signed value keeps its sign before the number in right-to-left layouts too.\nfunction formatChange(people: number) {\n  if (people === 0) {\n    return '0';\n  }\n  return people > 0 ? `+${people}` : `−${-people}`;\n}\n\n// heatmapGL centers each cell on its band and sizes it to the band step.\nfunction NoDataCells() {\n  const {xScale, yBandScale} = useChart();\n  if (!isBandScale(xScale) || !yBandScale) {\n    return null;\n  }\n  const width = xScale.step() - 4;\n  const height = yBandScale.step() - 4;\n  // A narrow cell can't fit \"No data\" on one line.\n  const lines = width < 48 ? ['No', 'data'] : ['No data'];\n  return missing.map(({quarter, team}) => {\n    const column = xScale(quarter);\n    const row = yBandScale(team);\n    if (column == null || row == null) {\n      return null;\n    }\n    const x = column + (xScale.bandwidth() - width) / 2;\n    const y = row + (yBandScale.bandwidth() - height) / 2;\n    return (\n      <g key={`${team}-${quarter}`}>\n        <rect\n          x={x}\n          y={y}\n          width={width}\n          height={height}\n          fill=\"none\"\n          stroke=\"var(--color-border-emphasized)\"\n          strokeDasharray=\"4 3\"\n        />\n        <text\n          dominantBaseline=\"central\"\n          textAnchor=\"middle\"\n          fontSize={11}\n          fill=\"var(--color-text-secondary)\">\n          {lines.map((line, index) => (\n            <tspan\n              key={line}\n              x={x + width / 2}\n              y={y + height / 2 + (index - (lines.length - 1) / 2) * 13}>\n              {line}\n            </tspan>\n          ))}\n        </text>\n      </g>\n    );\n  });\n}\n\nexport default function HeatmapChart() {\n  const {token} = useTheme();\n  const colorRange = useMemo(\n    // Cold / Warm stops: blue for fewer people, neutral for no change, red for more.\n    () => [\n      token('--color-data-blue-5'),\n      token('--color-data-blue-4'),\n      token('--color-data-blue-3'),\n      token('--color-data-blue-2'),\n      token('--color-data-blue-1'),\n      token('--color-data-gray-1'),\n      token('--color-data-red-1'),\n      token('--color-data-red-2'),\n      token('--color-data-red-3'),\n      token('--color-data-red-4'),\n      token('--color-data-red-5'),\n    ],\n    [token],\n  );\n  // A new series array reruns the chart layout and rebuilds every cell.\n  const series = useMemo(\n    () => [\n      heatmapGL({\n        xKey: 'quarter',\n        yKey: 'team',\n        valueKey: 'people',\n        colorRange,\n        domain,\n      }),\n    ],\n    [colorRange],\n  );\n\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Headcount change by team\"\n        subtitle=\"People who joined minus people who left · Each quarter, Q1 to Q4\"\n        data={data}\n        xKey=\"quarter\"\n        height={260}\n        margin={margin}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        series={series}>\n        <NoDataCells />\n      </Chart>\n      <VStack gap={1}>\n        <Text type=\"supporting\" weight=\"semibold\">\n          Change in people\n        </Text>\n        {/* The plot keeps its left-to-right order in every reading direction, so its scale does too. */}\n        <div dir=\"ltr\">\n          <VStack gap={1}>\n            <div\n              aria-hidden=\"true\"\n              style={{\n                height: 12,\n                background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,\n              }}\n            />\n            <HStack justify=\"between\">\n              {[-limit, 0, limit].map(people => (\n                <Text key={people} type=\"supporting\">\n                  {formatChange(people)}\n                </Text>\n              ))}\n            </HStack>\n          </VStack>\n        </div>\n      </VStack>\n      <details>\n        <summary>Show data</summary>\n        <table>\n          <caption>Headcount change by team, in people</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Team</th>\n              {quarters.map(quarter => (\n                <th key={quarter} scope=\"col\">\n                  {quarter}\n                  <VisuallyHidden>, change in people</VisuallyHidden>\n                </th>\n              ))}\n            </tr>\n          </thead>\n          <tbody>\n            {rows.map(({team, change}) => (\n              <tr key={team}>\n                <th scope=\"row\">{team}</th>\n                {change.map((people, index) => (\n                  <td key={quarters[index]}>\n                    {people == null ? (\n                      'No data'\n                    ) : (\n                      <bdi dir=\"ltr\">{formatChange(people)}</bdi>\n                    )}\n                  </td>\n                ))}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Blue cells show fewer people and red cells show more. A darker shade means a larger change, and 0 is the light neutral. Research started in Q2, so its Q1 cell has no fill, a dashed outline, and the label No data. Show data lists every value with its sign.',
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
            'Order rows and columns by meaning, such as quarters in time order, so patterns are easy to follow.',
            'Keep the cells large enough for readers to tell neighboring shades apart, and use the same scale for heatmaps that readers compare.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Use a heatmap when readers need exact values. Use a `Table` instead.',
            'Use a heatmap for one series across one set of categories. Use a **bar chart** (see "Bar charts" in this guide) instead.',
            'Center a diverging scale on a value that has no meaning for the data. The neutral color tells readers the value is at the midpoint.',
          ],
        },
      ],
      id: 'heatmaps',
    },
  ],
};

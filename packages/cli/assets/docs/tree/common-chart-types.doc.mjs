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
    'diverging heatmap table',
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
          type: 'code',
          lang: 'tsx',
          label: 'Orders by product',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', orders: 94},\n  {product: 'Jackets', orders: 81},\n  {product: 'Bags', orders: 63},\n];\n\nexport default function BarChart() {\n  return (\n    <Chart\n      title=\"Orders by product\"\n      subtitle=\"Orders per week\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[bar('orders', {label: 'Orders'})]}\n    />\n  );\n}",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Diverging heatmap table',
        },
        {
          type: 'prose',
          text: 'Use a diverging heatmap table to compare changes across two dimensions, such as team and quarter. Show positive values with + and negative values with −, and show zero as 0, so the shade is not the only cue. For a single series with a few values above and below zero, use bars in one color.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Headcount change by team',
          code: "'use client';\n\nimport {useId} from 'react';\nimport * as stylex from '@stylexjs/stylex';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {\n  Table,\n  TableBody,\n  TableCell,\n  TableHeader,\n  TableHeaderCell,\n  TableRow,\n} from '@astryxdesign/core/Table';\nimport {Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';\n\nconst quarters = ['Q1', 'Q2', 'Q3', 'Q4'];\nconst teams = [\n  {team: 'Design', change: [1, 0, -2, 3]},\n  {team: 'Engineering', change: [5, 3, -1, 6]},\n  {team: 'Research', change: [null, 2, 4, 1]},\n  {team: 'Sales', change: [-3, -6, -2, 1]},\n  {team: 'Support', change: [-1, -4, 0, 2]},\n];\n\n// Cold / Warm stops: blue for fewer people, neutral for no change, red for more.\n// Each stop sets its own text color, so the value stays readable in both modes.\nconst styles = stylex.create({\n  largeDrop: {\n    backgroundColor: dataVars['--color-data-blue-4'],\n    color: colorVars['--color-on-dark'],\n  },\n  drop: {\n    backgroundColor: dataVars['--color-data-blue-2'],\n    color: colorVars['--color-on-light'],\n  },\n  noChange: {\n    backgroundColor: dataVars['--color-data-gray-1'],\n    color: colorVars['--color-on-light'],\n  },\n  gain: {\n    backgroundColor: dataVars['--color-data-red-2'],\n    color: colorVars['--color-on-light'],\n  },\n  largeGain: {\n    backgroundColor: dataVars['--color-data-red-4'],\n    color: colorVars['--color-on-dark'],\n  },\n  quarter: {inlineSize: '18%', textAlign: 'center'},\n  value: {textAlign: 'center'},\n  legend: {alignSelf: 'start'},\n  step: {inlineSize: '5rem'},\n  swatch: {blockSize: spacingVars['--spacing-3'], alignSelf: 'stretch'},\n});\n\ntype Step = 'largeDrop' | 'drop' | 'noChange' | 'gain' | 'largeGain';\n\nconst legend: Array<{step: Step; range: string}> = [\n  {step: 'largeDrop', range: '−4 or less'},\n  {step: 'drop', range: '−3 to −1'},\n  {step: 'noChange', range: '0'},\n  {step: 'gain', range: '+1 to +3'},\n  {step: 'largeGain', range: '+4 or more'},\n];\n\nfunction stepOf(change: number): Step {\n  if (change <= -4) {\n    return 'largeDrop';\n  }\n  if (change < 0) {\n    return 'drop';\n  }\n  if (change === 0) {\n    return 'noChange';\n  }\n  return change < 4 ? 'gain' : 'largeGain';\n}\n\n// Each signed value keeps its sign before the number in right-to-left layouts too.\nfunction formatChange(change: number) {\n  if (change === 0) {\n    return '0';\n  }\n  return change > 0 ? `+${change}` : `−${-change}`;\n}\n\nexport default function DivergingHeatmapTable() {\n  const titleId = useId();\n  const subtitleId = useId();\n  return (\n    <VStack gap={3}>\n      <div>\n        <Text id={titleId} type=\"body\" weight=\"semibold\" display=\"block\">\n          Headcount change by team\n        </Text>\n        <Text id={subtitleId} type=\"supporting\" display=\"block\">\n          People who joined minus people who left, each quarter\n        </Text>\n      </div>\n      <Table aria-labelledby={titleId} aria-describedby={subtitleId}>\n        <TableHeader>\n          <TableRow>\n            <TableHeaderCell scope=\"col\">Team</TableHeaderCell>\n            {quarters.map(quarter => (\n              <TableHeaderCell\n                key={quarter}\n                scope=\"col\"\n                xstyle={styles.quarter}>\n                {quarter}\n              </TableHeaderCell>\n            ))}\n          </TableRow>\n        </TableHeader>\n        <TableBody>\n          {teams.map(({team, change}) => (\n            <TableRow key={team}>\n              <TableHeaderCell scope=\"row\">{team}</TableHeaderCell>\n              {change.map((value, index) =>\n                value == null ? (\n                  <TableCell key={quarters[index]} xstyle={styles.value}>\n                    <Text type=\"supporting\">No data</Text>\n                  </TableCell>\n                ) : (\n                  <TableCell\n                    key={quarters[index]}\n                    xstyle={[styles.value, styles[stepOf(value)]]}>\n                    <bdi dir=\"ltr\">{formatChange(value)}</bdi>\n                  </TableCell>\n                ),\n              )}\n            </TableRow>\n          ))}\n        </TableBody>\n      </Table>\n      <VStack gap={1} xstyle={styles.legend}>\n        <Text type=\"supporting\" weight=\"semibold\">\n          Change in people\n        </Text>\n        <HStack justify=\"between\" gap={4}>\n          <Text type=\"supporting\">Large drop</Text>\n          <Text type=\"supporting\">Large gain</Text>\n        </HStack>\n        <HStack gap={0.5}>\n          {legend.map(({step, range}) => (\n            <VStack key={step} gap={1} align=\"center\" xstyle={styles.step}>\n              <div\n                aria-hidden=\"true\"\n                {...stylex.props(styles.swatch, styles[step])}\n              />\n              <Text type=\"supporting\">\n                <bdi>{range}</bdi>\n              </Text>\n            </VStack>\n          ))}\n        </HStack>\n      </VStack>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Blue cells show fewer people and red cells show more. A stronger shade means a larger change, and 0 is neutral. Research started in Q2, so its Q1 cell reads No data and has no shade. The legend below the table names the unit, both ends, and the range of each step.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', previous: 73, current: 94},\n  {product: 'Jackets', previous: 73, current: 81},\n  {product: 'Bags', previous: 55, current: 63},\n];\n\nexport default function GroupedBarChart() {\n  const series = [\n    bar('previous', {label: 'Last year', group: 'years'}),\n    bar('current', {label: 'This year', group: 'years'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders this year and last year\"\n      subtitle=\"Average orders per week\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar} from '@astryxdesign/charts';\n\nconst data = [\n  {\n    product: 'Sneakers',\n    online: 64,\n    store: 30,\n    previousOnline: 49,\n    previousStore: 24,\n  },\n  {\n    product: 'Jackets',\n    online: 54,\n    store: 26,\n    previousOnline: 34,\n    previousStore: 46,\n  },\n  {\n    product: 'Bags',\n    online: 36,\n    store: 27,\n    previousOnline: 29,\n    previousStore: 26,\n  },\n];\n\nexport default function GroupedStackedBarChart() {\n  const series = [\n    bar('previousOnline', {\n      label: '2025 Online',\n      group: 'years',\n      stack: 'previous',\n    }),\n    bar('previousStore', {\n      label: '2025 In-store',\n      group: 'years',\n      stack: 'previous',\n    }),\n    bar('online', {\n      label: '2026 Online',\n      group: 'years',\n      stack: 'current',\n    }),\n    bar('store', {\n      label: '2026 In-store',\n      group: 'years',\n      stack: 'current',\n    }),\n  ];\n  return (\n    <Chart\n      title=\"Orders by channel and year\"\n      subtitle=\"Left: 2025 · Right: 2026\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          text: 'Show **missing values as gaps** (see "Missing, zero, and estimated values" under "Data content" in {@link generic:layout-and-interactions-about}), not as zero. Show dots only when single points matter, as **the line styling guidance** (see "Chart marks" under "Chart styling" in {@link generic:chart-color-guidance}) says.',
        },
        {
          type: 'prose',
          text: 'In other libraries: In Recharts, `Line` leaves a gap at a `null` value unless you set `connectNulls`. In D3, keep the gap with `line().defined(d => d.value != null)`. In Vega-Lite, `mark: \'line\'` breaks at a `null` value. The recipes in "Recharts, D3, and Vega-Lite" in {@link generic:layout-and-interactions-about} add the name, keyboard, and tooltip.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Weekly online orders',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42},\n  {week: 'Jun 8', online: 51},\n  {week: 'Jun 15', online: null},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: 72},\n];\n\nexport default function LineChart() {\n  return (\n    <Chart\n      title=\"Weekly online orders\"\n      subtitle=\"Orders per week · No data for Jun 15\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 90]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[line('online', {label: 'Online orders', dots: true})]}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The line breaks on June 15 because that week’s report is missing, not because online orders dropped to zero.',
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
          text: 'Use an area chart to show volume over time, or how parts of a whole change over time when the areas are stacked.',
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
          type: 'code',
          lang: 'tsx',
          label: 'Online order volume',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42},\n  {week: 'Jun 8', online: 51},\n  {week: 'Jun 15', online: 47},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: 72},\n];\n\nexport default function AreaChart() {\n  return (\n    <Chart\n      title=\"Online order volume\"\n      subtitle=\"Orders per week\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 90]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[area('online', {label: 'Online orders'})]}\n    />\n  );\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Total order volume by channel',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, area} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42, store: 25},\n  {week: 'Jun 8', online: 51, store: 29},\n  {week: 'Jun 15', online: 47, store: 36},\n  {week: 'Jun 22', online: 61, store: 37},\n  {week: 'Jun 29', online: 72, store: 42},\n];\n\nexport default function StackedAreaChart() {\n  const series = [\n    area('online', {label: 'Online', stack: 'orders'}),\n    area('store', {label: 'In-store', stack: 'orders'}),\n  ];\n  return (\n    <Chart\n      title=\"Total order volume by channel\"\n      subtitle=\"Orders per week\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 130]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Orders placed and shipped',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', placed: 67, shipped: 68},\n  {week: 'Jun 8', placed: 80, shipped: 74},\n  {week: 'Jun 15', placed: 83, shipped: 78},\n  {week: 'Jun 22', placed: 98, shipped: 83},\n  {week: 'Jun 29', placed: 114, shipped: 93},\n];\n\nexport default function CombinedChart() {\n  const series = [\n    bar('placed', {label: 'Orders placed'}),\n    line('shipped', {label: 'Orders shipped', dots: true}),\n  ];\n  return (\n    <Chart\n      title=\"Orders placed and shipped\"\n      subtitle=\"Orders per week\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 130]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  band,\n  follow,\n  line,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jul 6', estimate: 92, low: 83, high: 101},\n  {week: 'Jul 13', estimate: 101, low: 88, high: 114},\n  {week: 'Jul 20', estimate: 110, low: 94, high: 126},\n  {week: 'Jul 27', estimate: 117, low: 97, high: 137},\n];\n\nexport default function ConfidenceBandChart() {\n  const estimate = line('estimate', {label: 'Estimated orders'});\n  const series = [\n    band({series: follow(estimate), lower: 'low', upper: 'high'}),\n    estimate,\n  ];\n  return (\n    <Chart\n      title=\"Estimated weekly orders\"\n      subtitle=\"Orders per week · Pointwise 95% confidence band\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 150]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The shaded band shows a 95% confidence interval for each weekly estimate, not a range for individual order counts.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Average orders by product',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, bar, errorBar} from '@astryxdesign/charts';\n\nconst data = [\n  {product: 'Sneakers', low: 68, mean: 78, high: 88},\n  {product: 'Jackets', low: 51, mean: 62, high: 73},\n  {product: 'Bags', low: 45, mean: 53, high: 61},\n];\n\nexport default function ErrorBarChart() {\n  const series = [\n    bar('mean', {label: 'Average orders'}),\n    errorBar({low: 'low', high: 'high'}),\n  ];\n  return (\n    <Chart\n      title=\"Average orders by product\"\n      subtitle=\"Orders per week · 95% confidence intervals\"\n      data={data}\n      xKey=\"product\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The bars show average orders for each product, and the whiskers show the 95% confidence interval around each average.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Orders against a weekly target',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42},\n  {week: 'Jun 8', online: 51},\n  {week: 'Jun 15', online: 47},\n  {week: 'Jun 22', online: 61},\n  {week: 'Jun 29', online: 72},\n];\n\nexport default function ReferenceChart() {\n  const series = [\n    referenceLine({y: 55, y2: 65}),\n    line('online', {label: 'Online orders', dots: true}),\n    referenceLine({y: 60, label: 'Target: 60'}),\n  ];\n  return (\n    <Chart\n      title=\"Orders against a weekly target\"\n      subtitle=\"Orders per week · Near target: 55–65\"\n      data={data}\n      xKey=\"week\"\n      height={220}\n      yDomain={[0, 100]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Product views and orders',
          code: '\'use client\';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from \'@astryxdesign/charts\';\n\nconst data = [\n  {views: 32, orders: 16},\n  {views: 38, orders: 22},\n  {views: 44, orders: 18},\n  {views: 50, orders: 24},\n  {views: 55, orders: 33},\n  {views: 57, orders: 25},\n  {views: 63, orders: 37},\n  {views: 71, orders: 33},\n  {views: 76, orders: 38},\n  {views: 84, orders: 43},\n  {views: 92, orders: 41},\n  {views: 100, orders: 52},\n];\n\nexport default function ScatterChart() {\n  return (\n    <Chart\n      title="Product views and orders"\n      subtitle="Product views (hundreds) · Orders"\n      data={data}\n      xKey="views"\n      xDomain={[20, 110]}\n      height={220}\n      yDomain={[0, 60]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position="left" />\n          <ChartAxis position="bottom" />\n        </>\n      }\n      tooltip\n      series={[dot(\'orders\', {label: \'Orders\'})]}\n    />\n  );\n}',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Delivery times by shipping method',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, dot} from '@astryxdesign/charts';\n\nconst data = [\n  {method: 'Standard', days: 2},\n  {method: 'Standard', days: 3},\n  {method: 'Standard', days: 3},\n  {method: 'Standard', days: 4},\n  {method: 'Standard', days: 4},\n  {method: 'Standard', days: 5},\n  {method: 'Express', days: 1},\n  {method: 'Express', days: 1},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 2},\n  {method: 'Express', days: 3},\n  {method: 'Pickup', days: 0},\n  {method: 'Pickup', days: 0},\n  {method: 'Pickup', days: 1},\n  {method: 'Pickup', days: 1},\n  {method: 'Pickup', days: 2},\n  {method: 'Pickup', days: 2},\n];\n\nexport default function DistributionChart() {\n  return (\n    <Chart\n      title=\"Delivery times by shipping method\"\n      subtitle=\"Days from order to delivery\"\n      data={data}\n      xKey=\"method\"\n      height={220}\n      yDomain={[0, 6]}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      tooltip\n      series={[dot('days', {label: 'Days to delivery', dodge: true})]}\n    />\n  );\n}",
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
  ],
};

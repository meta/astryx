// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'layout-and-interactions-about',
  title: 'Layout & interactions guidance',
  placement: {
    parent: 'namespace:layout-and-interactions',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description:
    'Keep charts readable as their container size, data, and input methods change.',
  sections: [
    {
      id: 'guidelines-layout-responsiveness',
      title: 'Layout & responsiveness',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Sizing charts',
        },
        {
          type: 'table',
          headers: ['Context', 'Guidance', 'Example'],
          rows: [
            [
              'Page or dashboard',
              'Use the available width. Give charts being compared enough room to show the same period and meaningful labels.',
              'Two regional revenue charts use aligned plot areas and the same time window.',
            ],
            [
              '`Card` or panel',
              'Measure the space remaining after padding, controls, and the legend. Let the plot fill that space.',
              'An end-positioned legend moves below the plot when it would crowd the labels.',
            ],
            [
              '`Dialog`',
              'Size the chart to the dialog’s content area, not the page behind it. Keep chart controls inside the dialog.',
              'Expanding a chart shows more detail without changing its data or active filters.',
            ],
            [
              '`Popover`',
              'Use it for a brief comparison or detail. Offer an expanded view when labels, controls, or the task need more room.',
              'A short trend has a link to the full chart rather than a crowded toolbar.',
            ],
            [
              'Narrow screen',
              'Stack surrounding content and move a side legend above or below the plot. Keep the same data meaning and provide exact values.',
              'A phone view keeps all departments available even if fewer tick labels fit.',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Labels and available space',
        },
        {
          type: 'prose',
          text: 'Keep labels readable. Don’t shrink the whole chart and its text to make it fit.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Reserve space for the widest visible labels, units, and reference labels. Recalculate after resizing, a locale change, or a text-size change.',
            'Try fewer representative ticks on continuous axes before making text smaller. Keep meaningful endpoints and enough context to read the scale.',
            'For categories, prefer shorter display labels or wrapping. If labels are truncated, make the full names available through keyboard, touch, and the data view.',
            'If labels must be thinned, do not remove categories or marks from the data. Provide a way to identify every category. Rotated labels are a fallback only when they improve readability.',
            'Keep reference labels and detail panels inside a usable boundary. Reposition them when they would clip or obscure the value being read.',
          ],
        },
        {
          type: 'prose',
          text: 'If a dense timeline genuinely needs horizontal scrolling or zoom, keep that behavior within the chart and make it discoverable. Surrounding text and controls should still reflow. Do not make horizontal scrolling the default fix for every small chart.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Legend layout',
        },
        {
          type: 'prose',
          text: 'Place the legend at the top, bottom, start, or end of the chart, with bottom as the default. Start and end follow the reading direction. Plot margins, tick placement, and bar gaps belong to the renderer.',
        },
        {
          type: 'prose',
          text: 'Allow legend items to wrap without separating a key from its label. Keep their order consistent with the chart and detail view. If many entries no longer fit, offer a clear filter or an expanded view rather than clipping the list.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Legend placement',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  type LegendPosition,\n} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 70, retail: 58, wholesale: 37, marketplace: 24},\n  {week: 'Jun 8', online: 82, retail: 53, wholesale: 44, marketplace: 29},\n  {week: 'Jun 15', online: 88, retail: 64, wholesale: 41, marketplace: 35},\n];\nconst series = [\n  line('online', {label: 'Online store'}),\n  line('retail', {label: 'Retail stores'}),\n  line('wholesale', {label: 'Wholesale'}),\n  line('marketplace', {label: 'Marketplace'}),\n];\n\nexport default function LegendLayout({\n  position = 'bottom',\n  narrow = false,\n}: {position?: LegendPosition; narrow?: boolean} = {}) {\n  const movesBelow = narrow && (position === 'start' || position === 'end');\n\n  return (\n    <Chart\n      title=\"Orders by sales channel\"\n      subtitle=\"Sample weekly order counts\"\n      data={data}\n      xKey=\"week\"\n      yDomain={[0, 100]}\n      height={180}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      series={series}\n      legend={{position: movesBelow ? 'bottom' : position}}\n      tooltip\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'In a narrow container, a legend placed at the start or end moves below the chart and wraps without separating keys from their labels.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Related charts',
        },
        {
          type: 'prose',
          text: 'Use aligned plot areas and comparable sizes for charts intended to be compared. Use the same scales when the measure, units, and comparison task are the same. Do not force unrelated measures onto one scale; label different scales clearly. A resize changes the layout, not the values, units, category order, or meaning of a mark.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Compare related charts',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {week: 'Jun 1', west: 390, east: 210, responseTime: 120},\n  {week: 'Jun 8', west: 470, east: 240, responseTime: 155},\n  {week: 'Jun 15', west: 430, east: 290, responseTime: 140},\n  {week: 'Jun 22', west: 520, east: 260, responseTime: 125},\n];\nconst panels = [\n  {\n    title: 'West · Checkout requests',\n    unit: 'Requests per week',\n    key: 'west',\n    max: 600,\n  },\n  {\n    title: 'East · Checkout requests',\n    unit: 'Requests per week',\n    key: 'east',\n    max: 600,\n  },\n  {\n    title: 'Checkout response time',\n    unit: 'Median response time (ms)',\n    key: 'responseTime',\n    max: 200,\n  },\n];\n\nexport default function RelatedCharts() {\n  return (\n    <VStack gap={4}>\n      {panels.map(({title, unit, key, max}) => (\n        <Chart\n          key={title}\n          title={title}\n          subtitle={unit}\n          data={data}\n          xKey=\"week\"\n          height={150}\n          yDomain={[0, max]}\n          grid={<ChartGrid horizontal />}\n          axes={\n            <>\n              <ChartAxis position=\"bottom\" />\n              <ChartAxis position=\"left\" />\n            </>\n          }\n          series={[bar(key, {label: unit})]}\n          tooltip\n        />\n      ))}\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The West and East charts share a scale from 0 to 600 requests and the same weeks. Response time uses a separate scale from 0 to 200 milliseconds. The data is illustrative.',
        },
      ],
    },
    {
      id: 'guidelines-data-content',
      title: 'Data content',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Titles and summaries',
        },
        {
          type: 'prose',
          text: 'For how to word the title and subtitle, see **Name and describe the chart** (see "Name and describe the chart" in {@link generic:chart-anatomy}).',
        },
        {
          type: 'prose',
          text: 'Put the chart in a figure with a title, a one-line summary, and a table of exact values, so readers can understand the finding without hovering.',
        },
        {
          type: 'prose',
          text: '**Example:** Title: “Weekly requests by region.” Subtitle: “Oct 5–Nov 9, 2026 · requests per week.” A summary may describe a verified change, while the data view supplies the underlying values.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Data series',
        },
        {
          type: 'prose',
          text: 'To decide how many series a chart can show, see **How many series** (see "How many series" in {@link generic:choose-a-chart}). When you group the long tail into "Other", label it with its contents, such as "Other (14 products)", and never put a series in it that the title or summary mentions.',
        },
        {
          type: 'prose',
          text: 'Order series by value when readers compare sizes, by their natural order when they have one, such as age bands, or in a fixed order when the same series recur across charts or the values change often, so readers find each series in the same place. Use that order in the plot, legend, tooltip and table. Say what a value sort uses, such as "Sorted by latest quarter", and put "Other" last.',
        },
        {
          type: 'prose',
          text: 'Give each series **one name everywhere it appears** (see "Recommended" under "What every chart needs" in {@link generic:what-every-chart-needs}).',
        },
        {
          type: 'prose',
          text: "Keep each series' key, name and look stable across filters, sorts and related charts. Assign identity from the key, not the position, or colors shift when a series is filtered out.",
        },
        {
          type: 'prose',
          text: 'For several series, add a legend with matching swatches and a second cue such as a line style or marker.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Keep product series consistent',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {month: 'Apr', sneakers: 420, jackets: 360, bags: 260, other: 228},\n  {month: 'May', sneakers: 390, jackets: 330, bags: 300, other: 238},\n  {month: 'Jun', sneakers: 510, jackets: 370, bags: 310, other: 210},\n];\n\nconst series = [\n  line('sneakers', {label: 'Sneakers'}),\n  line('jackets', {label: 'Jackets'}),\n  line('bags', {label: 'Bags'}),\n  line('other', {\n    label: 'Other (7 products)',\n    color: dataVars['--color-data-neutral'],\n  }),\n];\n\nexport default function ProductSeries() {\n  return (\n    <Chart\n      title=\"Monthly product sales\"\n      subtitle=\"Sample units sold · Sorted by June sales, with Other last\"\n      data={data}\n      xKey=\"month\"\n      yDomain={[0, 600]}\n      height={220}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The chart shows the three top-selling products and groups the other seven into one line. The leading products keep their colors and the chart keeps the same scale.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Values and formatting',
        },
        {
          type: 'prose',
          text: 'Show exact values and units. Keep exact values available in visible text or an adjacent table.',
        },
        {
          type: 'prose',
          text: 'Keep units, long labels, and localized values readable in the chart and its tooltip.',
        },
        {
          type: 'table',
          headers: ['Value', 'Guidance', 'Example'],
          rows: [
            [
              'Numbers',
              "Use the reader's locale for decimal and grouping separators, through a locale-aware formatter.",
              '1,234.5 in English (US); 1.234,5 in German.',
            ],
            [
              'Compact numbers',
              "Use compact notation on axis ticks when a value's absolute size is 10,000 or more, in the locale's form. Show full numbers below that, and in tooltips and tables.",
              '1.2M and −25K on an axis; 1,234,567 in the tooltip.',
            ],
            [
              'Currency',
              "Name the currency. Use the code when currencies could be confused, and a symbol only when it's unambiguous. Say when values were converted.",
              'USD 152,300 in details; $152K on an axis subtitled "in US dollars".',
            ],
            [
              'Percentages',
              "Know whether the source is a ratio or a percentage, and say what it's a percentage of.",
              'A ratio of 0.042 is 4.2%, not 0.042%.',
            ],
            [
              'Changes in a percentage',
              'Use "percentage points" for a difference between percentages, and "%" for a relative change.',
              '4% to 5% is up 1 percentage point, or up 25%.',
            ],
            [
              'Signed changes',
              "Show a plus sign on increases, so a change doesn't read as a level.",
              '+12% compared with last week.',
            ],
            [
              'Negative numbers',
              'Always show the minus sign, a true minus (−) where possible, because a hyphen is easy to miss. Never show a negative by color alone.',
              '−4.2%, not 4.2% in red.',
            ],
            [
              'Dates',
              "Use the reader's locale and calendar, and avoid all-numeric dates. On an axis, show only the parts readers need.",
              'Mar 4, 2026 in English (US); 4 mars 2026 in French. 03/04 is ambiguous.',
            ],
            [
              'Times and time zones',
              "Use the reader's own time zone by default, or one fixed zone, such as UTC, when people in different zones compare the same events. Always state it, and group days by its midnight.",
              '"Times in UTC". 23:30 UTC is the next day in Tokyo.',
            ],
            [
              'Date ranges',
              "Use the locale's range format, and make clear whether the end date is included.",
              'Oct 5–Nov 9, 2026.',
            ],
            [
              'Relative dates',
              'Use them only for how recent the data is, with the exact time in details, because they go stale.',
              '"Updated 5 min ago".',
            ],
            [
              'Durations',
              'Use one scannable unit per axis, with ticks at natural steps.',
              'An axis at 0, 15, 30, 45 min; "1 h 12 min" in the tooltip, not "4,320 s".',
            ],
            [
              'Identifiers and years',
              'No grouping separators, rounding or compact notation, and keep leading zeros.',
              '2026, not 2,026; store 00412, not 412.',
            ],
            [
              'Units',
              'State the unit once and repeat it in tooltip rows and table headers, as **the unit guidance** (see "Axes and grid" in {@link generic:chart-anatomy}) says.',
              '"Latency (ms)" on the axis; "142 ms" in the tooltip.',
            ],
            [
              'Rounding',
              "Round for display only; plot, sort and total the raw values. Don't make different values look equal, and say when rounded parts don't add up.",
              '49.6% and 50.4% aren\'t "50% and 50%".',
            ],
            [
              'Precision',
              "Use round steps on ticks and the precision readers need in details. Give compared values equal decimals, and don't show more precision than the data has.",
              'Ticks at 0, 25, 50, 75%; 43.7% in the tooltip.',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Keep conventions consistent',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Use the same locale, currency, time zone, calendar, sign convention and percentage base wherever a value appears.',
            'Notation and units may differ by context when stated: compact ticks with full values in details, or minutes on an axis and hours in a tooltip.',
            'Libraries often format ticks, tooltips and labels separately, so set each one.',
            "Format at display time in the reader's locale, and keep the raw values in your data.",
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Accuracy',
        },
        {
          type: 'prose',
          text: "Bar and area charts should always include zero. Line charts' y-axes may start above zero when readers care about change rather than size and zero is far from the data. Keep the lowest label visible, don't fill under the line, and don't exaggerate a small change. Use an ordinary log scale only for positive values, because it can't show zero or negatives, and label it so readers don't read it as linear.",
        },
        {
          type: 'prose',
          text: 'Give charts that compare the same measure the same scale, time window and category order. Readers compare charts by position, so different scales make equal values look different.',
        },
        {
          type: 'prose',
          text: 'Say in the subtitle or a note, and in the table and download, how processing changed what the chart shows: aggregation, sampling, exclusions, normalization, smoothing and downsampling. A trailing average lags behind the data, and keeping minimums and maximums keeps extremes, but not every detail between them.',
        },
        {
          type: 'prose',
          text: 'Say when totals or shares cover only filtered data or exclude hidden series.',
        },
        {
          type: 'prose',
          text: 'Use steps for values that hold until they change, such as a price. Choose smoothing on purpose, because some smoothed curves overshoot the real peaks and dips. Keep the x intervals consistent, so equal distances mean equal time: place unevenly spaced timestamps on a time scale.',
        },
        {
          type: 'prose',
          text: "Label forecasts and trend lines in words, and label the boundary with the measured data, so they're never mistaken for measurements. Keep the model's values: show the jump, or use a connector clearly marked as not part of the forecast. Don't extend a trend line past the measured data unless it's labeled as a forecast, and say how it was calculated.",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Missing, zero, and estimated values',
        },
        {
          type: 'prose',
          text: 'Distinguish zero from unavailable data. Label missing values “No data” or with a more specific reason. Do not use a pale or missing fill as the only signal.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Keep missing line or area values as gaps rather than silently replacing them with zero. Connect across a gap only when that treatment is intentional and clearly explained.',
            'Show real zero values as zero, including in the data view. Do not hide negative values or clip them to the plot’s baseline.',
            'Identify estimates, incomplete periods, and excluded data when they affect the reading. Explain how a filtered total differs from an overall total.',
          ],
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Zero vs. missing',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 0},\n  {day: 'Wed', orders: null},\n  {day: 'Thu', orders: 31},\n  {day: 'Fri', orders: 49},\n];\n\nconst formatOrders = (value: unknown) =>\n  value == null ? 'No data' : String(value);\n\nexport default function OrderValues() {\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Daily orders\"\n        subtitle=\"Tuesday: 0 orders · Wednesday: no data\"\n        data={data}\n        xKey=\"day\"\n        height={210}\n        yDomain={[0, 60]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          line('orders', {\n            label: 'Orders',\n            dots: true,\n            formatValue: formatOrders,\n          }),\n        ]}\n        tooltip\n      />\n      <details>\n        <summary>View counts</summary>\n        <table>\n          <caption>Daily orders</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Day</th>\n              <th scope=\"col\">Orders</th>\n            </tr>\n          </thead>\n          <tbody>\n            {data.map(({day, orders}) => (\n              <tr key={day}>\n                <th scope=\"row\">{day}</th>\n                <td>{formatOrders(orders)}</td>\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Tuesday recorded zero orders. Wednesday has no data, so the line breaks there and View counts says “No data”, not 0.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Large datasets and alternatives',
        },
        {
          type: 'prose',
          text: 'Offer a readable summary and a data view suited to the task. For large datasets, use a searchable or paginated table with clear row and column labels; offer a download when useful. Keep filters, units, formatting, and missing-value labels consistent with the chart. A download alone is not a substitute for accessible on-page controls or chart information.',
        },
        {
          type: 'prose',
          text: 'Do not silently stop the alternative at a fixed row count. If the view summarizes or samples data, disclose that and provide a route to the relevant values. **Data table and text alternative** (see {@link generic:chart-data-table-and-text-alternative}) says which form helps whom.',
        },
      ],
    },
    {
      id: 'guidelines-states',
      title: 'States',
      content: [
        {
          type: 'prose',
          text: 'Show what happened and what the person can do next. Keep the chart’s title and context available so each state is understandable.',
        },
        {
          type: 'table',
          headers: ['State', 'Guidance', 'Example'],
          rows: [
            [
              'Initial loading',
              'Reserve the chart area and show a loading indicator or neutral skeleton. Do not draw invented values or treat an unfinished request as empty data.',
              '“Loading weekly requests…” appears while the first request is pending.',
            ],
            [
              'No data',
              'Explain that no data is available for the selected period or source. Provide an appropriate next step.',
              '“No readings for this station yet.”',
            ],
            [
              'No matching results',
              'Show the applied filters and let the person change or clear them. Do not imply a system error.',
              '“No results for Region: West · Last 7 days.” A Clear filters action is available.',
            ],
            [
              'Error',
              'Explain that the chart could not load. Offer retry when retry can help. Preserve the filters and context.',
              '“Couldn’t load request volume.” Retry does not reset the date range.',
            ],
            [
              'Refreshing',
              'Keep the previous data visible when it is still useful. Mark it as updating or stale, with its timestamp. Do not present old data as current.',
              '“Updating · last updated 3:42 PM UTC.”',
            ],
            [
              'Partial data',
              'Show the available data and explain the missing coverage. A gap is not evidence of a drop to zero.',
              '“2 of 5 stations are unavailable.” Their cells show No reading.',
            ],
          ],
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Chart states',
          code: "'use client';\n\nimport {useState} from 'react';\nimport * as stylex from '@stylexjs/stylex';\nimport {CircleX, Inbox} from 'lucide-react';\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {Banner} from '@astryxdesign/core/Banner';\nimport {Button} from '@astryxdesign/core/Button';\nimport {Card} from '@astryxdesign/core/Card';\nimport {Center} from '@astryxdesign/core/Center';\nimport {EmptyState} from '@astryxdesign/core/EmptyState';\nimport {Icon} from '@astryxdesign/core/Icon';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Spinner} from '@astryxdesign/core/Spinner';\nimport {Text} from '@astryxdesign/core/Text';\n\nexport type OrderChartState =\n  | 'Initial loading'\n  | 'No data'\n  | 'No matching results'\n  | 'Error'\n  | 'Refreshing'\n  | 'Partial data';\nconst chartHeight = 175;\nconst styles = stylex.create({\n  plotPlaceholder: {flexGrow: 1},\n  status: {position: {default: 'static', ':empty': 'absolute'}},\n});\nconst orders = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 58},\n  {day: 'Wed', orders: 64},\n  {day: 'Thu', orders: 61},\n  {day: 'Fri', orders: 76},\n];\n\nconst partialOrders = orders.map(row =>\n  row.day === 'Wed' ? {...row, orders: null} : row,\n);\n\nconst emptyStates = {\n  'No data': {\n    title: 'No orders to show',\n    description: 'No orders were recorded during this period.',\n  },\n  'No matching results': {\n    title: 'No matching orders',\n    description: 'No orders match the West region filter.',\n  },\n  Error: {\n    title: 'Couldn’t load weekly orders',\n    description: 'Try loading the chart again.',\n  },\n};\n\nexport default function OrderStates({\n  initialState = 'Initial loading',\n  onRetry,\n}: {initialState?: OrderChartState; onRetry?: () => void} = {}) {\n  const [state, setState] = useState<OrderChartState | 'Ready'>(initialState);\n  const empty =\n    state === 'No data' || state === 'No matching results' || state === 'Error'\n      ? emptyStates[state]\n      : undefined;\n  const showChart = !empty && state !== 'Initial loading';\n  const title = 'Weekly orders';\n  const subtitle =\n    state === 'No matching results'\n      ? 'This view covers June 1–5 for the West region.'\n      : 'This view covers June 1–5 across all regions.';\n\n  return (\n    <Card padding={4}>\n      <VStack gap={4} minHeight={280}>\n        {showChart ? (\n          <Chart\n            title={title}\n            subtitle={subtitle}\n            data={state === 'Partial data' ? partialOrders : orders}\n            xKey=\"day\"\n            yDomain={[0, 100]}\n            height={chartHeight}\n            axes={\n              <>\n                <ChartAxis position=\"left\" />\n                <ChartAxis position=\"bottom\" />\n              </>\n            }\n            grid={<ChartGrid horizontal />}\n            series={[line('orders', {label: 'Orders', dots: true})]}\n          />\n        ) : (\n          <div>\n            <Text type=\"body\" weight=\"semibold\" display=\"block\">\n              {title}\n            </Text>\n            <Text type=\"supporting\" display=\"block\">\n              {subtitle}\n            </Text>\n          </div>\n        )}\n        {!showChart && (\n          <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>\n            {empty ? (\n              <EmptyState\n                {...empty}\n                icon={\n                  state === 'Error' ? (\n                    <Icon icon={CircleX} size=\"lg\" color=\"error\" />\n                  ) : (\n                    <Icon icon={Inbox} size=\"lg\" />\n                  )\n                }\n                isCompact\n                actions={\n                  state === 'Error' ? (\n                    <Button\n                      label=\"Retry\"\n                      onClick={() => {\n                        setState('Initial loading');\n                        onRetry?.();\n                      }}\n                    />\n                  ) : state === 'No matching results' ? (\n                    <Button\n                      label=\"Clear filters\"\n                      onClick={() => setState('Ready')}\n                    />\n                  ) : undefined\n                }\n              />\n            ) : (\n              <Spinner label=\"Loading weekly orders…\" />\n            )}\n          </Center>\n        )}\n        {state === 'Refreshing' && (\n          <Banner status=\"info\" title=\"Updating · last updated 3:42 PM UTC\" />\n        )}\n        {state === 'Partial data' && (\n          <Banner\n            status=\"warning\"\n            title=\"Wednesday’s order data is unavailable.\"\n          />\n        )}\n        <Text as=\"div\" role=\"status\" type=\"supporting\" xstyle={styles.status}>\n          {state === 'Ready' ? 'Showing all regions.' : ''}\n        </Text>\n      </VStack>\n    </Card>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The six states share one card. Refreshing keeps the last chart, and partial data names what is missing. Clear filters and Retry show sample transitions without fetching data.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Live and updating data',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Keep selected filters, the visible time window, and valid selections through refreshes. If a selected item disappears, explain that and clear or update its details.',
            'Avoid unexpected scale jumps. If the domain must change, keep the new scale clear rather than freezing a range that hides new values.',
            'Provide a pause or manual-refresh path when frequent changes make reading difficult. Distinguish pausing presentation from stopping collection.',
            'Summarize meaningful updates without moving focus, as **the live update guidance** (see "Announcements" in {@link generic:chart-announcements}) says.',
          ],
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Keep a selection as data updates',
          code: "'use client';\n\nimport {useState} from 'react';\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n  useChartColors,\n} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\n\nexport const initialOrders = [\n  {time: '9:00', orders: 33},\n  {time: '9:05', orders: 42},\n  {time: '9:10', orders: 36},\n  {time: '9:15', orders: 47},\n  {time: '9:20', orders: 51},\n];\n\nexport default function LiveOrders({\n  data = initialOrders,\n  selectedTime = '9:00',\n  status = '',\n}: {\n  data?: typeof initialOrders;\n  selectedTime?: string;\n  status?: string;\n} = {}) {\n  // The status region mounts empty and announces only a status that changes\n  // after mount, so a screen reader hears each update once.\n  const [shownStatus, setShownStatus] = useState(status);\n  const [announcement, setAnnouncement] = useState('');\n  if (status !== shownStatus) {\n    setShownStatus(status);\n    setAnnouncement(status);\n  }\n\n  const {neutral} = useChartColors().semantic;\n  const series = [line('orders', {label: 'Orders', dots: true})];\n  if (data.some(row => row.time === selectedTime)) {\n    series.push(referenceLine({x: selectedTime, color: neutral}));\n  }\n\n  const firstTime = data[0]?.time;\n  const lastTime = data.at(-1)?.time;\n  const subtitle =\n    firstTime && lastTime\n      ? `West · ${firstTime}–${lastTime} · Simulated order counts`\n      : 'West · Simulated order counts';\n\n  return (\n    <VStack gap={status ? 3 : 0}>\n      <Chart\n        title=\"Recent orders\"\n        subtitle={subtitle}\n        data={data}\n        xKey=\"time\"\n        yDomain={[0, 60]}\n        height={185}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n      />\n      <Text as=\"div\" type=\"supporting\">\n        {status}\n      </Text>\n      <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'An update that keeps the selected time in view keeps the selection. When the time window moves past it, the selection clears and the chart says why.',
        },
      ],
    },
    {
      id: 'guidelines-interactions',
      title: 'Interactions',
      content: [
        {
          type: 'heading',
          level: 3,
          text: 'Hover and focus',
        },
        {
          type: 'prose',
          text: 'Mark the position being read with a crosshair on lines and areas and a band on bars, as **the hover indicator guidance** (see "Tooltips" in {@link generic:chart-anatomy}) describes.',
        },
        {
          type: 'prose',
          text: 'For multiple series at the same x position, show one **grouped detail view** (see "Tooltips" in {@link generic:chart-anatomy}). Keep critical findings available without opening it.',
        },
        {
          type: 'prose',
          text: 'Hover and focus reveal details, not a hidden filter or navigation action. A temporary highlight ends when inspection ends; an explicit selection persists until it is changed or cleared.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Inspect orders',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {day: 'Mon', online: 42, store: 30},\n  {day: 'Tue', online: 58, store: 34},\n  {day: 'Wed', online: 64, store: 41},\n];\n\nconst series = [\n  bar('online', {label: 'Online', group: 'channels'}),\n  bar('store', {label: 'In-store', group: 'channels'}),\n];\n\nexport default function InspectOrders() {\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Orders by sales channel\"\n        subtitle=\"Sample order counts\"\n        data={data}\n        xKey=\"day\"\n        height={200}\n        yDomain={[0, 80]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n        legend\n        tooltip\n      />\n      <details>\n        <summary>View counts</summary>\n        <table>\n          <caption>Orders by sales channel</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Day</th>\n              <th scope=\"col\">Online</th>\n              <th scope=\"col\">In-store</th>\n            </tr>\n          </thead>\n          <tbody>\n            {data.map(({day, online, store}) => (\n              <tr key={day}>\n                <th scope=\"row\">{day}</th>\n                <td>{online}</td>\n                <td>{store}</td>\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Hover over or touch a day’s bars to see the Online and In-store counts without filtering the chart. The bars take no keyboard focus, so with a keyboard or a screen reader, open View counts to read the same counts as a table.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Touch and dense targets',
        },
        {
          type: 'prose',
          text: 'On mobile, open a chart position’s details in a bottom sheet when the reader taps it. Keep the selected position visible, and give the sheet a clear title, a close action, and focus and dismissal behavior. Not every chart renderer supplies a bottom sheet.',
        },
        {
          type: 'prose',
          text: 'Give small and dense marks **a large enough target** (see "Recommended" under "Pointer, touch, and gestures" in {@link generic:chart-pointer-touch-and-gestures}) without changing the marks.',
        },
        {
          type: 'prose',
          text: 'Leave **page scrolling and browser zoom** (see "Recommended" under "Pointer, touch, and gestures" in {@link generic:chart-pointer-touch-and-gestures}) to the browser, and offer a tap path to the same details.',
        },
        {
          type: 'prose',
          text: '**Example:** Tapping a narrow bar’s surrounding band opens details for that category. If several marks share that position, the sheet lists each one.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Selection, filters, and drill-down',
        },
        {
          type: 'table',
          headers: ['Action', 'Guidance', 'Example'],
          rows: [
            [
              'Select',
              'Show what is selected and what the selection changes. Provide an explicit clear action. Inspecting a point does not automatically select it.',
              'Selecting a region updates a detail panel; hovering only previews its values.',
            ],
            [
              'Filter',
              'Keep active filters visible, including their scope. Update the chart, summary, and alternative together.',
              'Region: West filters this chart and its table, not unrelated charts on the page.',
            ],
            [
              'Drill down',
              'Explain the destination or new level. Preserve context and provide a way back.',
              'Opening daily data from a weekly bar keeps the region and identifies the selected week.',
            ],
            [
              'Interactive legend',
              'Use a real named control when a legend hides, shows, or filters a series. Expose its current state and keyboard behavior.',
              'A series toggle reports whether Revenue is shown. A decorative key is not clickable.',
            ],
          ],
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Explore orders',
          code: "'use client';\n\nimport {useState, type ReactNode} from 'react';\nimport {SlidersHorizontal} from 'lucide-react';\nimport {create} from '@stylexjs/stylex';\nimport {\n  bar,\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartSwatch,\n  useChartColors,\n  type SeriesDef,\n} from '@astryxdesign/charts';\nimport {Icon} from '@astryxdesign/core/Icon';\nimport {IconButton} from '@astryxdesign/core/IconButton';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Popover} from '@astryxdesign/core/Popover';\nimport {Selector} from '@astryxdesign/core/Selector';\nimport {Text} from '@astryxdesign/core/Text';\nimport {ToggleButton} from '@astryxdesign/core/ToggleButton';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\nimport {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';\n\n// Shared chart\n\ntype OrderRow = {period: string; online: number; store: number};\n\nfunction OrdersChart({\n  data,\n  title,\n  subtitle,\n  max = 200,\n  period = 'Week',\n  series = [\n    bar('online', {label: 'Online', group: 'channels'}),\n    bar('store', {label: 'In-store', group: 'channels'}),\n  ],\n  legend = true,\n}: {\n  data: OrderRow[];\n  title?: string;\n  subtitle?: string;\n  max?: number;\n  period?: 'Week' | 'Day';\n  series?: SeriesDef[];\n  legend?: boolean;\n}) {\n  const columns = series.map(({key, label}) => ({\n    key: key as 'online' | 'store',\n    label: label ?? key,\n  }));\n  return (\n    <>\n      <Chart\n        title={title}\n        subtitle={subtitle}\n        data={data}\n        xKey=\"period\"\n        height={175}\n        yDomain={[0, max]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n        legend={legend}\n        tooltip\n      />\n      <details>\n        <summary>View counts</summary>\n        <table>\n          <caption>\n            {period === 'Day' ? 'Daily' : 'Weekly'} order counts\n          </caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">{period}</th>\n              {columns.map(({key, label}) => (\n                <th key={key} scope=\"col\">\n                  {label}\n                </th>\n              ))}\n            </tr>\n          </thead>\n          <tbody>\n            {data.map(row => (\n              <tr key={row.period}>\n                <th scope=\"row\">{row.period}</th>\n                {columns.map(({key}) => (\n                  <td key={key}>{row[key]}</td>\n                ))}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </>\n  );\n}\n\n// Filter header\n\nfunction OrderFilters({\n  title = 'Weekly orders',\n  description,\n  announcement,\n  children,\n}: {\n  title?: string;\n  description: string;\n  /** Set by the filter handlers. Empty until the first change, so the status region mounts empty. */\n  announcement: string;\n  children: ReactNode;\n}) {\n  return (\n    <VStack gap={1}>\n      <HStack gap={3} wrap=\"wrap\" justify=\"between\" vAlign=\"center\">\n        <Text type=\"body\" weight=\"semibold\">\n          {title}\n        </Text>\n        <Popover\n          label=\"Chart filters\"\n          alignment=\"end\"\n          presentation=\"adaptive\"\n          width={240}\n          content={<VStack gap={3}>{children}</VStack>}>\n          <IconButton\n            label=\"Filters\"\n            variant=\"ghost\"\n            size=\"sm\"\n            icon={<Icon icon={SlidersHorizontal} />}\n          />\n        </Popover>\n      </HStack>\n      <Text as=\"div\" type=\"supporting\">\n        {description}\n      </Text>\n      <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n    </VStack>\n  );\n}\n\n// Weekly sample data\n\nconst west = [\n  {period: 'Jun 1–7', online: 148, store: 98},\n  {period: 'Jun 8–14', online: 164, store: 107},\n  {period: 'Jun 15–21', online: 189, store: 123},\n];\n\n// Selection\n\nfunction weekSummary(week: string) {\n  const selected = west.find(row => row.period === week);\n  return selected\n    ? `${selected.period}: ${selected.online + selected.store} orders. The chart still shows all three weeks.`\n    : 'Choose a week to see its total for the West region without changing the chart.';\n}\n\nfunction SelectOrders() {\n  const [week, setWeek] = useState('none');\n  const [announcement, setAnnouncement] = useState('');\n\n  return (\n    <VStack gap={3}>\n      <OrderFilters description={weekSummary(week)} announcement={announcement}>\n        <Selector\n          label=\"Week\"\n          options={[\n            {value: 'none', label: 'No week selected'},\n            ...west.map(({period}) => ({value: period, label: period})),\n          ]}\n          value={week}\n          onChange={value => {\n            const next = value ?? 'none';\n            setWeek(next);\n            setAnnouncement(weekSummary(next));\n          }}\n        />\n      </OrderFilters>\n      <OrdersChart data={west} />\n    </VStack>\n  );\n}\n\n// Filtering\n\nconst east = [\n  {period: 'Jun 1–7', online: 106, store: 68},\n  {period: 'Jun 8–14', online: 119, store: 77},\n  {period: 'Jun 15–21', online: 142, store: 92},\n];\n\nfunction regionSummary(region: string) {\n  return `${region} · Sample order counts`;\n}\n\nfunction FilterOrders() {\n  const [region, setRegion] = useState('West');\n  const [announcement, setAnnouncement] = useState('');\n\n  return (\n    <VStack gap={3}>\n      <OrderFilters\n        description={regionSummary(region)}\n        announcement={announcement}>\n        <Selector\n          label=\"Region\"\n          options={['West', 'East']}\n          value={region}\n          onChange={value => {\n            const next = value === 'East' ? 'East' : 'West';\n            setRegion(next);\n            setAnnouncement(regionSummary(next));\n          }}\n        />\n      </OrderFilters>\n      <OrdersChart data={region === 'West' ? west : east} />\n    </VStack>\n  );\n}\n\n// Drill-down\n\nconst dailyCounts = [\n  [15, 21, 17, 24, 23, 27, 21],\n  [22, 18, 26, 20, 25, 29, 24],\n  [26, 28, 30, 22, 24, 31, 28],\n];\n\nfunction drillSummary(week: string, daily: boolean) {\n  const showDays = daily && west.some(row => row.period === week);\n  return showDays ? `West · ${week}` : 'West · Sample order counts';\n}\n\nfunction DrillIntoOrders() {\n  const [week, setWeek] = useState('');\n  const [daily, setDaily] = useState(false);\n  const [announcement, setAnnouncement] = useState('');\n  const index = west.findIndex(row => row.period === week);\n  const showDays = daily && index >= 0;\n  const data = showDays\n    ? dailyCounts[index].map((online, day) => ({\n        period: `Jun ${index * 7 + day + 1}`,\n        online,\n        store: Math.round(online * 0.65),\n      }))\n    : west;\n\n  return (\n    <VStack gap={3}>\n      <OrderFilters\n        title={showDays ? 'Daily orders' : 'Weekly orders'}\n        description={drillSummary(week, daily)}\n        announcement={announcement}>\n        <Selector\n          label=\"Week\"\n          placeholder=\"Select week\"\n          options={west.map(row => row.period)}\n          value={week || undefined}\n          onChange={value => {\n            const next = value ?? '';\n            setWeek(next);\n            setAnnouncement(drillSummary(next, daily));\n          }}\n        />\n        <Selector\n          label=\"Time breakdown\"\n          options={[\n            {value: 'weekly', label: 'Weekly'},\n            {value: 'daily', label: 'Daily', disabled: index < 0},\n          ]}\n          value={showDays ? 'daily' : 'weekly'}\n          onChange={value => {\n            const next = value === 'daily';\n            setDaily(next);\n            setAnnouncement(drillSummary(week, next));\n          }}\n        />\n      </OrderFilters>\n      <OrdersChart\n        data={data}\n        max={showDays ? 40 : 200}\n        period={showDays ? 'Day' : 'Week'}\n      />\n    </VStack>\n  );\n}\n\n// Legend toggle\n\nconst styles = create({\n  legendButton: {gap: 0, paddingInline: spacingVars['--spacing-1']},\n});\n\nfunction ToggleOrderSeries() {\n  const [online, setOnline] = useState(true);\n  const [store, setStore] = useState(true);\n  const [blue, orange] = useChartColors().categorical(2);\n  const channels = [\n    {\n      key: 'online',\n      label: 'Online',\n      color: blue,\n      shown: online,\n      setShown: setOnline,\n    },\n    {\n      key: 'store',\n      label: 'In-store',\n      color: orange,\n      shown: store,\n      setShown: setStore,\n    },\n  ];\n  const series = channels\n    .filter(channel => channel.shown)\n    .map(({key, label, color}) => bar(key, {label, color, group: 'channels'}));\n\n  return (\n    <VStack gap={3}>\n      <OrdersChart\n        title=\"Weekly orders\"\n        data={west}\n        subtitle=\"West · Sample order counts\"\n        series={series}\n        legend={false}\n      />\n      <HStack\n        gap={1}\n        wrap=\"wrap\"\n        vAlign=\"center\"\n        role=\"group\"\n        aria-label=\"Sales channels\">\n        {channels.map(({key, label, color, shown, setShown}) => (\n          <ToggleButton\n            key={key}\n            label={label}\n            icon={<ChartSwatch color={color} />}\n            size=\"sm\"\n            isPressed={shown}\n            onPressedChange={setShown}\n            xstyle={styles.legendButton}>\n            <Text type=\"supporting\">{shown ? label : <s>{label}</s>}</Text>\n          </ToggleButton>\n        ))}\n      </HStack>\n      <VisuallyHidden role=\"status\">\n        {series.length === 0 ? 'No sales channels are shown.' : ''}\n      </VisuallyHidden>\n    </VStack>\n  );\n}\n\n// Preview entry\n\nexport type ExploreOrdersLesson = 'selection' | 'filter' | 'drill' | 'legend';\n\nconst examples = {\n  selection: SelectOrders,\n  filter: FilterOrders,\n  drill: DrillIntoOrders,\n  legend: ToggleOrderSeries,\n};\n\nexport default function ExploreOrders({\n  lesson = 'selection',\n}: {lesson?: ExploreOrdersLesson} = {}) {\n  const Example = examples[lesson];\n  return <Example />;\n}",
        },
        {
          type: 'prose',
          text: 'The same orders, explored four ways: selection, filtering, drill-down, and a legend toggle. Hover over or touch a week’s bars to see its counts. The bars take no keyboard focus, so with a keyboard or a screen reader, open View counts to read the same counts as a table.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Zoom and range selection',
        },
        {
          type: 'prose',
          text: 'Document zoom and range selection when the chart’s integration supports them. Show the visible range and provide Reset zoom or an equivalent full-range action. Supply buttons, fields, or other accessible controls for actions otherwise available only through pinching, dragging, or brushing.',
        },
        {
          type: 'prose',
          text: 'Keep zoom distinct from filtering: changing the view should not silently change the underlying dataset or totals. Disclose aggregation or downsampling when it affects what the chart shows.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Zoom range',
          code: '\'use client\';\n\nimport {useId, useState} from \'react\';\nimport {ZoomIn, ZoomOut} from \'lucide-react\';\nimport {Chart, ChartAxis, ChartGrid, line} from \'@astryxdesign/charts\';\nimport {Button} from \'@astryxdesign/core/Button\';\nimport {ButtonGroup} from \'@astryxdesign/core/ButtonGroup\';\nimport {Icon} from \'@astryxdesign/core/Icon\';\nimport {IconButton} from \'@astryxdesign/core/IconButton\';\nimport {HStack, VStack} from \'@astryxdesign/core/Layout\';\nimport {Text} from \'@astryxdesign/core/Text\';\nimport {VisuallyHidden} from \'@astryxdesign/core/VisuallyHidden\';\n\nconst data = [\n  {day: 1, orders: 42},\n  {day: 2, orders: 54},\n  {day: 3, orders: 47},\n  {day: 4, orders: 82},\n  {day: 5, orders: 63},\n  {day: 6, orders: 73},\n  {day: 7, orders: 78},\n];\nconst total = data.reduce((sum, row) => sum + row.orders, 0);\nconst windows: [number, number][] = [\n  [1, 7],\n  [2, 6],\n  [3, 5],\n];\nconst lastLevel = windows.length - 1;\nconst dateLabel = (day: unknown) =>\n  typeof day === \'number\' ? `Jun ${day}` : undefined;\n\nexport default function OrderRange() {\n  const titleId = useId();\n  const [level, setLevel] = useState(0);\n  const [hasChanged, setHasChanged] = useState(false);\n  const [start, end] = windows[level];\n  function changeZoom(next: number) {\n    setLevel(next);\n    setHasChanged(true);\n  }\n  const summary = `The chart shows June ${start}–${end}, and the full week had ${total} orders.`;\n\n  return (\n    <VStack gap={3} role="group" aria-labelledby={titleId}>\n      <VStack gap={1}>\n        <HStack gap={3} wrap="wrap" justify="between" vAlign="center">\n          <Text id={titleId} type="body" weight="semibold" display="block">\n            Daily orders\n          </Text>\n          <ButtonGroup label="Chart zoom" size="sm">\n            <IconButton\n              label="Zoom out"\n              icon={<Icon icon={ZoomOut} />}\n              isDisabled={level === 0}\n              onClick={() => changeZoom(level - 1)}\n            />\n            <IconButton\n              label="Zoom in"\n              icon={<Icon icon={ZoomIn} />}\n              isDisabled={level === lastLevel}\n              onClick={() => changeZoom(level + 1)}\n            />\n            <Button\n              label="Reset"\n              aria-label="Reset zoom"\n              isDisabled={level === 0}\n              onClick={() => changeZoom(0)}\n            />\n          </ButtonGroup>\n        </HStack>\n        <Text as="div" type="supporting">\n          {summary}\n        </Text>\n        <VisuallyHidden role="status">\n          {hasChanged ? summary : \'\'}\n        </VisuallyHidden>\n      </VStack>\n      <Chart\n        data={data}\n        xKey="day"\n        xDomain={[start, end]}\n        yDomain={[0, 100]}\n        formatXValue={dateLabel}\n        height={185}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position="left" />\n            <ChartAxis\n              position="bottom"\n              tickCount={Math.min(4, end - start)}\n              formatTick={dateLabel}\n            />\n          </>\n        }\n        series={[line(\'orders\', {label: \'Orders\', dots: true})]}\n      />\n    </VStack>\n  );\n}',
        },
        {
          type: 'prose',
          text: 'Zoom in and Zoom out change the dates shown without changing the full-week total. Reset shows the whole week again.',
        },
      ],
    },
    {
      id: 'guidelines-rtl',
      title: 'RTL',
      content: [
        {
          type: 'prose',
          text: 'Adapt surrounding text and controls to the reading direction. Do not automatically mirror a chart’s data geometry simply because the interface is RTL. Keep a point’s details associated with that point.',
        },
        {
          type: 'table',
          headers: ['Part', 'Guidance'],
          rows: [
            [
              'Title, summary, and controls',
              'Use the locale’s text direction and logical start/end alignment.',
            ],
            [
              'Legend',
              'Start/end placement follows reading direction. Preserve series identity and the correspondence between keys, chart marks, and grouped details.',
            ],
            [
              'Plot, axes, and annotations',
              'Preserve their data coordinates. Changing text direction alone must not reverse values, category order, or a recorded time sequence.',
            ],
            [
              'Tooltip or bottom sheet',
              'Let its text follow the reading direction without moving the data point it describes. Keep its placement usable within the available space.',
            ],
            [
              'Keyboard and range controls',
              'Follow the visible order of the control or axis. Do not reverse it a second time because the locale is RTL.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'When a time axis or range selector is intentionally directional, document that choice with its visible axis and keyboard behavior. Do not silently choose a new global RTL time direction.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Legend direction',
          code: "'use client';\n\nimport {Chart, ChartAxis, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42, store: 31},\n  {week: 'Jun 8', online: 55, store: 36},\n  {week: 'Jun 15', online: 69, store: 50},\n];\n\nexport default function LegendDirection({\n  rtl = false,\n  end = false,\n}: {rtl?: boolean; end?: boolean} = {}) {\n  const series = [\n    line('online', {label: 'Online'}),\n    line('store', {label: 'In-store'}),\n  ];\n\n  return (\n    <div dir={rtl ? 'rtl' : 'ltr'}>\n      <Chart\n        title=\"Weekly orders by sales channel\"\n        data={data}\n        xKey=\"week\"\n        height={180}\n        yDomain={[0, 80]}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n        legend={{position: end ? 'end' : 'start'}}\n      />\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'In a right-to-left layout, or with the legend at the end, the legend changes sides, but the weeks and data stay in order.',
        },
      ],
    },
    {
      id: 'implementation-overview',
      title: 'Implementation',
      content: [
        {
          type: 'prose',
          text: 'Build these behaviors around the renderer’s supported APIs. Keep application state separate from drawing so resizing, refreshing, or changing a theme does not silently reset the task.',
        },
      ],
    },
    {
      id: 'implementation-layout-and-updates',
      title: 'Layout and updates',
      content: [
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Measure the plot’s usable container after surrounding content has taken its space. Update the renderer when that space changes, including after a hidden panel becomes visible.',
            'Recalculate label space and hit areas after a resize or locale change. Keep the original data values and stable item/series identities.',
            'Store filters, selected IDs, visible range, and pause state outside a disposable chart instance. Restore valid state after a renderer rebuild; discard stale requests so an old response does not overwrite a newer filter result.',
            'Separate initial loading from refreshing. Retain useful prior data with a clear stale/update indicator, and clear it when it would misrepresent a different query.',
          ],
        },
      ],
    },
    {
      id: 'implementation-details-and-controls',
      title: 'Details and controls',
      content: [
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Keep one inspected position and an explicit selected item or range; do not use one state variable for both hover and selection.',
            'Route pointer, focus, and touch inspection to the same formatted content. Use a grouped list at shared x positions; use a supported picking method appropriate to the chart type.',
            'Keep **links and buttons out of the tooltip** (see "Tooltips" in {@link generic:chart-anatomy}).',
            'When a modal sheet opens, manage focus within it and return focus to a usable trigger when it closes. A nonmodal detail panel should not trap focus.',
            'Use native controls where practical and expose the control’s name, state, and action. Do not add unsupported ARIA or keyboard handlers as cosmetic fixes.',
          ],
        },
      ],
    },
    {
      id: 'implementation-recharts-d3-and-vega-lite',
      title: 'Recharts, D3, and Vega-Lite',
      content: [
        {
          type: 'prose',
          text: 'Outside Astryx Charts, your code gives each chart three things: an accessible name and description, one Tab stop with arrow keys between points, and a tooltip that keyboard focus opens too. **What every chart needs** (see {@link generic:what-every-chart-needs}) says what the name and description hold, and **Keyboard** (see {@link generic:chart-keyboard}) gives the full key map.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Recharts',
        },
        {
          type: 'prose',
          text: 'Recharts 3 turns on `accessibilityLayer` by default. The chart is one Tab stop, Left and Right open the tooltip and move it between positions, and the first focus opens it at the first position. The default tooltip content is a live region, so screen readers announce each move. Pass the visible title and subtitle as `title` and `desc`: they become the SVG’s `<title>` and `<desc>`, its accessible name and description. Set `role="group"`, because the default `application` role turns off a screen reader’s reading commands. Escape hides the tooltip until the next move, and Enter shows or hides it. Recharts does not claim that Escape, so inside a dialog the same key also closes the dialog. Home, End, Up, and Down are not built in, and a custom tooltip `content` needs its own `role="status"`.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Recharts: name, keyboard, and tooltip',
          code: '\'use client\';\n\nimport {Bar, BarChart, Tooltip, XAxis, YAxis} from \'recharts\';\nimport {dataVars} from \'@astryxdesign/core/theme/dataTokens.stylex\';\n\nexport function OrdersChart({data}: {data: {product: string; orders: number}[]}) {\n  return (\n    <BarChart\n      data={data}\n      width={480}\n      height={240}\n      title="Orders by product"\n      desc="Orders this week. Laptops lead with 128."\n      role="group">\n      <XAxis dataKey="product" />\n      <YAxis />\n      <Tooltip />\n      <Bar dataKey="orders" fill={dataVars[\'--color-data-categorical-blue\']} />\n    </BarChart>\n  );\n}',
        },
        {
          type: 'prose',
          text: 'Further reading: [Recharts BarChart API](https://recharts.github.io/en-US/api/BarChart/), [Recharts Tooltip API](https://recharts.github.io/en-US/api/Tooltip/).',
        },
        {
          type: 'heading',
          level: 3,
          text: 'D3',
        },
        {
          type: 'prose',
          text: 'D3 leaves all three to your code. Name the SVG from the visible title and subtitle. Give each mark the `img` role and a name that says its value, and keep one mark in the Tab order with a roving `tabindex`. Open the same tooltip on focus as on pointer hover, and give it `aria-hidden="true"`: the focused mark’s name already says the value. Esc hides an open tooltip, keeps focus on the mark, and claims the key with `preventDefault()`, so a dialog around the chart stays open; with no tooltip open, Esc passes through.',
        },
        {
          type: 'code',
          lang: 'js',
          label: 'D3: name, keyboard, and tooltip',
          code: "// tooltip is the HTML tooltip element; showTooltip and hideTooltip set and clear tooltip.hidden.\nconst svg = d3.select('#orders-chart').append('svg')\n  .attr('role', 'group')\n  .attr('aria-labelledby', 'orders-title')\n  .attr('aria-describedby', 'orders-subtitle');\n\nconst bars = svg.selectAll('rect').data(data).join('rect')\n  // Set x, y, width, height, and fill as usual.\n  .attr('role', 'img')\n  .attr('aria-label', d => `${d.product}, ${d.orders} orders`)\n  .attr('tabindex', (d, i) => (i === 0 ? 0 : -1))\n  .on('pointerenter focus', (event, d) => showTooltip(event.currentTarget, d))\n  .on('pointerleave blur', hideTooltip)\n  .on('keydown', (event, d) => {\n    if (event.key === 'Escape') {\n      if (tooltip.hidden) return;\n      event.preventDefault();\n      return hideTooltip();\n    }\n    const i = data.indexOf(d);\n    const next = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: data.length - 1}[event.key];\n    if (!(next >= 0 && next < data.length)) return;\n    event.preventDefault();\n    bars.attr('tabindex', (_, j) => (j === next ? 0 : -1));\n    bars.nodes()[next].focus();\n  });",
        },
        {
          type: 'prose',
          text: 'Further reading: [d3-selection](https://d3js.org/d3-selection).',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Vega-Lite',
        },
        {
          type: 'prose',
          text: 'Vega sets the top-level `description` as the `aria-label` of the view’s container, `view.container()`. Make that element the one Tab stop, and let the arrow keys set a parameter that outlines the active bar. Vega’s tooltip opens on hover only, so also show the active value in a visible `role="status"` line next to the chart; screen readers announce it. Vega’s marks have no IDs, so `aria-activedescendant` cannot point at them. In the example, `focusColor` is `--color-text-primary` resolved with `useTheme().token()`, and `status` is that line.',
        },
        {
          type: 'code',
          lang: 'js',
          label: 'Vega-Lite: name, keyboard, and tooltip',
          code: "const spec = {\n  description: 'Orders by product',\n  data: {values: data},\n  params: [{name: 'active', value: 0}],\n  transform: [{window: [{op: 'row_number', as: 'n'}]}],\n  mark: {type: 'bar', tooltip: true, strokeWidth: 2},\n  encoding: {\n    x: {field: 'product', type: 'nominal', sort: null},\n    y: {field: 'orders', type: 'quantitative'},\n    stroke: {condition: {test: 'datum.n === active', value: focusColor}, value: null},\n  },\n};\nconst {view} = await embed('#orders-chart', spec, {renderer: 'svg', actions: false});\nconst chart = view.container();\nchart.tabIndex = 0;\nchart.setAttribute('role', 'group');\nchart.setAttribute('aria-describedby', 'orders-subtitle');\n\nlet active = 0;\nconst show = n => {\n  active = n;\n  view.signal('active', n).runAsync();\n  status.textContent = `${data[n - 1].product}: ${data[n - 1].orders} orders`;\n};\nchart.addEventListener('focus', () => show(active || 1));\nchart.addEventListener('keydown', event => {\n  const next = {ArrowRight: active + 1, ArrowLeft: active - 1, Home: 1, End: data.length}[event.key];\n  if (!(next >= 1 && next <= data.length)) return;\n  event.preventDefault();\n  show(next);\n});",
        },
        {
          type: 'prose',
          text: 'Further reading: [Vega specification](https://vega.github.io/vega/docs/specification/), [Vega View API](https://vega.github.io/vega/docs/api/view/), [Vega-Lite parameters](https://vega.github.io/vega-lite/docs/parameter.html).',
        },
      ],
    },
    {
      id: 'implementation-motion',
      title: 'Motion',
      content: [
        {
          type: 'table',
          headers: ['Recharts prop', 'Guidance'],
          rows: [
            [
              '`isAnimationActive`',
              'Recharts animates by default. Turn it off, or connect it to the reduced-motion preference.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Disable nonessential motion for reduced-motion preferences and avoid animating every live update. Say what changed in text, **not in motion alone** (see "Motion" in {@link generic:chart-motion-and-display-modes}). Verify each renderer’s actual configuration rather than assuming one prop controls all transitions.',
        },
      ],
    },
    {
      id: 'implementation-example-walkthrough',
      title: 'Example walkthrough',
      content: [
        {
          type: 'list',
          style: 'ordered',
          items: [
            'A requests chart opens in a card and reserves its plot space while loading.',
            'It displays a title, date range, region filter, and matching data-view action.',
            'At phone width the legend moves below the plot and labels reflow without changing the series.',
            'Pointer or keyboard inspection shows grouped details; a mobile tap opens the same content in a bottom sheet.',
            'Filtering updates the chart, summary, and table together. A no-results state offers Clear filters.',
            'Refreshing preserves a valid selection and indicates when the displayed data was last updated.',
          ],
        },
      ],
    },
  ],
};

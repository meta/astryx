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
          type: 'prose',
          text: 'The Astryx Charts examples here need the canary Charts package and its CSS, as {@link generic:visualization-overview} explains. The Implementation tab has Recharts, D3, and Vega-Lite code that works with a stable Core.',
        },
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
              'The legend below the plot wraps its items, and the plot takes the height that is left.',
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
              'Stack surrounding content and move a side legend below the plot. Keep the same data meaning and provide exact values.',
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
            'Dates and times stay on a single flat line, never wrapped or rotated, as "Orientation" in {@link generic:chart-defaults} says. When they crowd, show fewer labels, at meaningful intervals such as each week, month, or quarter, and keep every mark. Keep the period readable, such as the year on the first label and where it changes, and keep the first and last dates where they fit.',
            'Only category labels wrap. For unordered categories, wrap the labels first, then shorten them, then rotate them. When they would need excessive wrapping, rotation or truncation, use horizontal bars instead, as "Orientation" in {@link generic:chart-defaults} says. Thin category labels only as a last resort, such as in a renderer that draws vertical bars only. If labels are truncated, make the full names available through keyboard, touch, and the data view.',
            'If labels must be thinned, do not remove categories or marks from the data. Provide a way to identify every category.',
            'Astryx Charts treats every band-axis label as a category, dates included. In current releases, a label below the plot takes the first form that fits: one line, wrapped, shortened, rotated, then thinned by position, keeping the first and last labels when two fit. So dates on a band axis, such as the weeks under a bar chart, can wrap or rotate before they thin, and the labels that stay aren\'t chosen by calendar interval. Until Astryx Charts keeps dates on one line, shorten date labels, such as "Jun 8" with the year in the subtitle, so each fits on one line.',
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
          text: "By default, place the legend below the plot, aligned to the start, on every chart type: bottom left in left-to-right layouts and bottom right in right-to-left layouts. Top, start, and end are overrides: use one only when the layout can't fit the legend below the plot. The example shows the default and each override. Plot margins, tick placement, and bar gaps belong to the renderer.",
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
          text: 'For several series, add a legend with matching swatches, and give each series the cue for its chart type in **Non-color cues** (see "Non-color cues" in {@link generic:chart-defaults}).',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Keep product series consistent',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {month: 'Jul', sneakers: 318, jackets: 276, bags: 205, other: 194},\n  {month: 'Aug', sneakers: 364, jackets: 285, bags: 218, other: 211},\n  {month: 'Sep', sneakers: 345, jackets: 322, bags: 242, other: 220},\n  {month: 'Oct', sneakers: 392, jackets: 351, bags: 249, other: 231},\n  {month: 'Nov', sneakers: 468, jackets: 394, bags: 301, other: 252},\n  {month: 'Dec', sneakers: 534, jackets: 436, bags: 356, other: 281},\n  {month: 'Jan', sneakers: 367, jackets: 353, bags: 262, other: 236},\n  {month: 'Feb', sneakers: 349, jackets: 310, bags: 247, other: 216},\n  {month: 'Mar', sneakers: 405, jackets: 342, bags: 271, other: 224},\n  {month: 'Apr', sneakers: 420, jackets: 360, bags: 260, other: 228},\n  {month: 'May', sneakers: 390, jackets: 330, bags: 300, other: 238},\n  {month: 'Jun', sneakers: 510, jackets: 370, bags: 310, other: 210},\n];\n\nconst series = [\n  line('sneakers', {label: 'Sneakers'}),\n  line('jackets', {label: 'Jackets'}),\n  line('bags', {label: 'Bags'}),\n  line('other', {\n    label: 'Other (7 products)',\n    color: dataVars['--color-data-neutral'],\n  }),\n];\n\nexport default function ProductSeries() {\n  return (\n    <Chart\n      title=\"Monthly product sales\"\n      subtitle=\"Sample units sold · Sorted by June sales, with Other last\"\n      data={data}\n      xKey=\"month\"\n      yDomain={[0, 600]}\n      height={220}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"left\" />\n          <ChartAxis position=\"bottom\" />\n        </>\n      }\n      legend\n      tooltip\n      series={series}\n    />\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {week: 'May 4', orders: 58},\n  {week: 'May 11', orders: 61},\n  {week: 'May 18', orders: 59},\n  {week: 'May 25', orders: 46},\n  {week: 'Jun 1', orders: 48},\n  {week: 'Jun 8', orders: 0},\n  {week: 'Jun 15', orders: null},\n  {week: 'Jun 22', orders: 61},\n  {week: 'Jun 29', orders: null},\n  {week: 'Jul 6', orders: 63},\n  {week: 'Jul 13', orders: 65},\n  {week: 'Jul 20', orders: 65},\n  {week: 'Jul 27', orders: 89},\n  {week: 'Aug 3', orders: 94},\n  {week: 'Aug 10', orders: 71},\n  {week: 'Aug 17', orders: 69},\n  {week: 'Aug 24', orders: 76},\n];\n\nconst formatOrders = (value: unknown) =>\n  value == null ? 'No data' : String(value);\n\nexport default function OrderValues() {\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Weekly orders\"\n        subtitle=\"Weeks of May 4–Aug 24 · Jun 8: 0 orders · Jun 15 and 29: no data\"\n        data={data}\n        xKey=\"week\"\n        height={210}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          line('orders', {\n            label: 'Orders',\n            dots: true,\n            formatValue: formatOrders,\n          }),\n        ]}\n        tooltip\n      />\n      <details>\n        <summary>Show data</summary>\n        <table>\n          <caption>Weekly orders</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Week</th>\n              <th scope=\"col\">Orders</th>\n            </tr>\n          </thead>\n          <tbody>\n            {data.map(({week, orders}) => (\n              <tr key={week}>\n                <th scope=\"row\">{week}</th>\n                <td>{formatOrders(orders)}</td>\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The week of June 8 recorded zero orders. June 15 and June 29 have no data, so the line breaks on either side of June 22. Show data says “No data” for those weeks, not 0.',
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
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Chart states',
          code: "'use client';\n\nimport {useState} from 'react';\nimport * as stylex from '@stylexjs/stylex';\nimport {CircleX, Inbox} from 'lucide-react';\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {Banner} from '@astryxdesign/core/Banner';\nimport {Button} from '@astryxdesign/core/Button';\nimport {Card} from '@astryxdesign/core/Card';\nimport {Center} from '@astryxdesign/core/Center';\nimport {EmptyState} from '@astryxdesign/core/EmptyState';\nimport {Icon} from '@astryxdesign/core/Icon';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Spinner} from '@astryxdesign/core/Spinner';\nimport {Text} from '@astryxdesign/core/Text';\n\nexport type OrderChartState =\n  | 'Initial loading'\n  | 'No data'\n  | 'No matching results'\n  | 'Error'\n  | 'Refreshing'\n  | 'Partial data';\nconst chartHeight = 175;\nconst styles = stylex.create({\n  plotPlaceholder: {flexGrow: 1},\n  status: {position: {default: 'static', ':empty': 'absolute'}},\n});\nconst orders = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 58},\n  {day: 'Wed', orders: 64},\n  {day: 'Thu', orders: 61},\n  {day: 'Fri', orders: 76},\n];\n\nconst partialOrders = orders.map(row =>\n  row.day === 'Wed' ? {...row, orders: null} : row,\n);\n\nconst emptyStates = {\n  'No data': {\n    title: 'No orders to show',\n    description: 'No orders were recorded during this period.',\n  },\n  'No matching results': {\n    title: 'No matching orders',\n    description: 'No orders match the West region filter.',\n  },\n  Error: {\n    title: 'Couldn’t load weekly orders',\n    description: 'Try loading the chart again.',\n  },\n};\n\nexport default function OrderStates({\n  initialState = 'Initial loading',\n  onRetry,\n}: {initialState?: OrderChartState; onRetry?: () => void} = {}) {\n  const [state, setState] = useState<OrderChartState | 'Ready'>(initialState);\n  const empty =\n    state === 'No data' || state === 'No matching results' || state === 'Error'\n      ? emptyStates[state]\n      : undefined;\n  const showChart = !empty && state !== 'Initial loading';\n  const title = 'Weekly orders';\n  const subtitle =\n    state === 'No matching results'\n      ? 'This view covers June 1–5 for the West region.'\n      : 'This view covers June 1–5 across all regions.';\n\n  return (\n    <Card padding={4}>\n      <VStack gap={4} minHeight={280}>\n        {showChart ? (\n          <Chart\n            title={title}\n            subtitle={subtitle}\n            data={state === 'Partial data' ? partialOrders : orders}\n            xKey=\"day\"\n            yDomain={[0, 100]}\n            height={chartHeight}\n            axes={\n              <>\n                <ChartAxis position=\"left\" />\n                <ChartAxis position=\"bottom\" />\n              </>\n            }\n            grid={<ChartGrid horizontal />}\n            series={[line('orders', {label: 'Orders'})]}\n          />\n        ) : (\n          <div>\n            <Text type=\"body\" weight=\"semibold\" display=\"block\">\n              {title}\n            </Text>\n            <Text type=\"supporting\" display=\"block\">\n              {subtitle}\n            </Text>\n          </div>\n        )}\n        {!showChart && (\n          <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>\n            {empty ? (\n              <EmptyState\n                {...empty}\n                icon={\n                  state === 'Error' ? (\n                    <Icon icon={CircleX} size=\"lg\" color=\"error\" />\n                  ) : (\n                    <Icon icon={Inbox} size=\"lg\" />\n                  )\n                }\n                isCompact\n                actions={\n                  state === 'Error' ? (\n                    <Button\n                      label=\"Retry\"\n                      onClick={() => {\n                        setState('Initial loading');\n                        onRetry?.();\n                      }}\n                    />\n                  ) : state === 'No matching results' ? (\n                    <Button\n                      label=\"Clear filters\"\n                      onClick={() => setState('Ready')}\n                    />\n                  ) : undefined\n                }\n              />\n            ) : (\n              <Spinner label=\"Loading weekly orders…\" />\n            )}\n          </Center>\n        )}\n        {state === 'Refreshing' && (\n          <Banner status=\"info\" title=\"Updating · last updated 3:42 PM UTC\" />\n        )}\n        {state === 'Partial data' && (\n          <Banner\n            status=\"warning\"\n            title=\"Wednesday’s order data is unavailable.\"\n          />\n        )}\n        <Text as=\"div\" role=\"status\" type=\"supporting\" xstyle={styles.status}>\n          {state === 'Ready' ? 'Showing all regions.' : ''}\n        </Text>\n      </VStack>\n    </Card>\n  );\n}",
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
          code: "'use client';\n\nimport {useState} from 'react';\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n  useChartColors,\n} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\n\nexport const initialOrders = [\n  {time: '9:00', orders: 33},\n  {time: '9:05', orders: 42},\n  {time: '9:10', orders: 36},\n  {time: '9:15', orders: 47},\n  {time: '9:20', orders: 51},\n];\n\nexport default function LiveOrders({\n  data = initialOrders,\n  selectedTime = '9:00',\n  status = '',\n}: {\n  data?: typeof initialOrders;\n  selectedTime?: string;\n  status?: string;\n} = {}) {\n  // The status region mounts empty and announces only a status that changes\n  // after mount, so a screen reader hears each update once.\n  const [shownStatus, setShownStatus] = useState(status);\n  const [announcement, setAnnouncement] = useState('');\n  if (status !== shownStatus) {\n    setShownStatus(status);\n    setAnnouncement(status);\n  }\n\n  const {neutral} = useChartColors().semantic;\n  const series = [line('orders', {label: 'Orders'})];\n  if (data.some(row => row.time === selectedTime)) {\n    series.push(referenceLine({x: selectedTime, color: neutral}));\n  }\n\n  const firstTime = data[0]?.time;\n  const lastTime = data.at(-1)?.time;\n  const subtitle =\n    firstTime && lastTime\n      ? `West · ${firstTime}–${lastTime} · Simulated order counts`\n      : 'West · Simulated order counts';\n\n  return (\n    <VStack gap={status ? 3 : 0}>\n      <Chart\n        title=\"Recent orders\"\n        subtitle={subtitle}\n        data={data}\n        xKey=\"time\"\n        yDomain={[0, 60]}\n        height={185}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n      />\n      <Text as=\"div\" type=\"supporting\">\n        {status}\n      </Text>\n      <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n    </VStack>\n  );\n}",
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
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Inspect orders',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {day: 'Mon', online: 42, store: 30},\n  {day: 'Tue', online: 58, store: 34},\n  {day: 'Wed', online: 64, store: 41},\n];\n\nconst series = [\n  bar('online', {label: 'Online', group: 'channels'}),\n  bar('store', {label: 'In-store', group: 'channels'}),\n];\n\nexport default function InspectOrders() {\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Orders by sales channel\"\n        subtitle=\"Sample order counts\"\n        data={data}\n        xKey=\"day\"\n        height={200}\n        yDomain={[0, 80]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n        legend\n        tooltip\n      />\n      <details>\n        <summary>Show data</summary>\n        <table>\n          <caption>Orders by sales channel</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Day</th>\n              <th scope=\"col\">Online</th>\n              <th scope=\"col\">In-store</th>\n            </tr>\n          </thead>\n          <tbody>\n            {data.map(({day, online, store}) => (\n              <tr key={day}>\n                <th scope=\"row\">{day}</th>\n                <td>{online}</td>\n                <td>{store}</td>\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Hover over or touch a day’s bars to see the Online and In-store counts without filtering the chart. A chart’s tooltip should open on keyboard focus too, as **Tooltips** (see "Tooltips" in {@link generic:chart-anatomy}) says. The Astryx Charts tooltip opens on pointer hover only, and the bars take no keyboard focus, so with a keyboard or a screen reader, open Show data to read the same counts as a table.',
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
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Legend direction',
          code: "'use client';\n\nimport {Chart, ChartAxis, line} from '@astryxdesign/charts';\n\nconst data = [\n  {week: 'Jun 1', online: 42, store: 31},\n  {week: 'Jun 8', online: 55, store: 36},\n  {week: 'Jun 15', online: 69, store: 50},\n];\n\nexport default function LegendDirection({\n  rtl = false,\n  end = false,\n}: {rtl?: boolean; end?: boolean} = {}) {\n  const series = [\n    line('online', {label: 'Online'}),\n    line('store', {label: 'In-store'}),\n  ];\n\n  return (\n    <div dir={rtl ? 'rtl' : 'ltr'}>\n      <Chart\n        title=\"Weekly orders by sales channel\"\n        data={data}\n        xKey=\"week\"\n        height={180}\n        yDomain={[0, 80]}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n        legend={{position: end ? 'end' : 'start'}}\n      />\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'This example places the legend at the side to show the direction rules; the default place is below the plot. In a right-to-left layout, or with the legend at the end, the legend changes sides, but the weeks and data stay in order.',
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
          text: 'Recharts 3 turns on `accessibilityLayer` by default. The chart is one Tab stop, Left and Right open the tooltip and move it between positions, and the first focus opens it at the first position. The default tooltip content is an assertive live region that lists only the series with a value, sorted by name. For several series or a stack, keep the declared order and name missing values, as the "Keyboard for several lines" recipe in this guide shows, in one polite `role="status"` line that stays mounted. Pass the visible title and subtitle as `title` and `desc`: they become the SVG’s `<title>` and `<desc>`, its accessible name and description. Set `role="group"`, because the default `application` role turns off a screen reader’s reading commands. Escape hides the tooltip until the next move, and Enter shows or hides it. Recharts does not claim that Escape, so inside a dialog the same key also closes the dialog. Home, End, Up, and Down are not built in, and a custom tooltip `content` needs its own `role="status"`.',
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
      id: 'implementation-chart-type-recipes',
      title: 'Chart type recipes',
      content: [
        {
          type: 'prose',
          text: 'These recipes apply **Defaults by chart type** (see {@link generic:chart-defaults}) in Recharts, D3, and Vega-Lite. Each draws the marks only; add the name, keyboard, and tooltip from "Recharts, D3, and Vega-Lite" in this guide. The D3 recipes import from `d3-scale` and `d3-shape`, which the `d3` package also exports.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Bar corners',
        },
        {
          type: 'prose',
          text: 'Each bar keeps its baseline square and rounds its free end within the corner limit. Each recipe takes `radius`: `--radius-inner` in CSS pixels (Neutral resolves it to 6px and the base theme to 4px, before the cap), which the hidden probe in "Style a Recharts chart with theme tokens" in {@link generic:chart-color-guidance} measures. Recharts takes the radius through a custom `shape`, as that section shows. In Vega-Lite, `cornerRadiusEnd` takes an expression. In D3, draw each bar as a path.',
        },
        {
          type: 'code',
          lang: 'ts',
          label: 'Vega-Lite: bar corner radius',
          code: "import type {TopLevelSpec} from 'vega-lite';\n\ntype Row = {product: string; orders: number};\n\n// radius: --radius-inner in CSS pixels, measured as the Recharts probe does.\nexport function roundedBarSpec(data: Row[], radius: number): TopLevelSpec {\n  return {\n    description: 'Orders by product',\n    data: {values: data},\n    params: [{name: 'radius', value: radius}],\n    mark: {\n      type: 'bar',\n      // The corner limit: the theme radius, half the bar width, half the bar\n      // height, rounded down. cornerRadiusEnd rounds the end away from zero.\n      cornerRadiusEnd: {\n        expr: \"floor(min(radius, bandwidth('x') / 2, abs(scale('y', 0) - scale('y', datum.orders)) / 2))\",\n      },\n    },\n    encoding: {\n      x: {field: 'product', type: 'nominal', sort: null},\n      y: {field: 'orders', type: 'quantitative', stack: null},\n    },\n  };\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'D3: bar corner radius',
          code: "import {scaleBand, scaleLinear} from 'd3-scale';\n\n// Order counts: zero or more, or null when the count is missing.\ntype Row = {product: string; orders: number | null};\n\n// Rounds the end away from the baseline within the corner limit; the baseline\n// stays square and the bar keeps its length.\nexport function barPath(x: number, y: number, width: number, height: number, radius: number) {\n  const r = Math.floor(Math.max(0, Math.min(radius, width / 2, height / 2)));\n  return `M${x},${y + height}V${y + r}a${r},${r} 0 0 1 ${r},${-r}H${x + width - r}a${r},${r} 0 0 1 ${r},${r}V${y + height}Z`;\n}\n\nexport function OrdersBars({data, radius}: {data: Row[]; radius: number}) {\n  const width = 480;\n  const height = 240;\n  const x = scaleBand<string>().domain(data.map(d => d.product)).range([0, width]).padding(0.2);\n  // A domain of [0, 0] puts zero at the middle and draws bars that aren't\n  // there, so an all-zero chart gets [0, 1]. A missing count draws no bar.\n  const max = Math.max(0, ...data.flatMap(d => (d.orders == null ? [] : [d.orders])));\n  const y = scaleLinear().domain([0, max > 0 ? max : 1]).nice().range([height, 0]);\n  return (\n    <svg viewBox={`0 0 ${width} ${height}`}>\n      {data.map(d =>\n        d.orders == null ? null : (\n          <path\n            key={d.product}\n            d={barPath(x(d.product) ?? 0, y(d.orders), x.bandwidth(), y(0) - y(d.orders), radius)}\n            fill=\"var(--color-data-categorical-blue)\"\n          />\n        ),\n      )}\n    </svg>\n  );\n}",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Stacked bars',
        },
        {
          type: 'prose',
          text: "Separate the segments with a 1px stroke in the surface color, round only the outer end of each stack, and name each segment beside the last stack that has a value, moving the names apart when segments are thin, so the segments read without color. In Vega-Lite, the names are a text layer kept out of the accessibility tree, because the bars already carry the values. In Vega-Lite, `cornerRadiusEnd` on a stacked bar rounds the whole stack, but only when its top segment has a value, so the recipe drops zero segments first, passes each stack's top-segment height for the corner limit, and sets the x and color domains, so a product with no orders stays on the axis and each channel keeps its color. In Recharts and D3, round the highest segment that has a value, so a stack whose last series is zero still gets a rounded end.",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Recharts: stacked bars with separators',
          code: "import {Bar, BarChart, Rectangle, Tooltip, XAxis, YAxis, usePlotArea, useXAxisScale, useYAxisScale, type RectangleProps} from 'recharts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {colorVars} from '@astryxdesign/core/theme/tokens.stylex';\n\ntype Row = {product: string; online: number; store: number};\n\n// Stack order, first series at the baseline.\nconst keys = ['online', 'store'] as const;\nconst fills = {\n  online: dataVars['--color-data-categorical-blue'],\n  store: dataVars['--color-data-categorical-orange'],\n};\nconst names = {online: 'Online', store: 'In-store'};\n\n// Moves labels apart by at least `gap`, keeping each within [top, bottom].\nfunction spread(ys: number[], gap: number, top: number, bottom: number) {\n  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);\n  const out = [...ys];\n  let previous = -Infinity;\n  for (const i of order) {\n    out[i] = Math.max(out[i], top, previous + gap);\n    previous = out[i];\n  }\n  let next = Infinity;\n  for (const i of [...order].reverse()) {\n    out[i] = Math.min(out[i], bottom, next - gap);\n    next = out[i];\n  }\n  return out;\n}\n\n// The non-color cue: each segment's name beside the last stack that has\n// orders, moved apart when segments are thin.\nfunction SegmentNames({data}: {data: Row[]}) {\n  const plot = usePlotArea();\n  const x = useXAxisScale();\n  const y = useYAxisScale();\n  const row = data.findLast(d => keys.some(key => d[key] > 0));\n  const right = row == null ? undefined : x?.(row.product, {position: 'end'});\n  if (!plot || !y || !row || right == null) return null;\n  let low = 0;\n  const middles = keys.map(key => {\n    const high = low + row[key];\n    const middle = ((y(low) ?? 0) + (y(high) ?? 0)) / 2;\n    low = high;\n    return middle;\n  });\n  const ys = spread(middles, 20, plot.y + 8, plot.y + plot.height - 8);\n  return keys.map((key, i) => (\n    <text\n      key={key}\n      x={right + 6}\n      y={ys[i]}\n      dominantBaseline=\"middle\"\n      fill={colorVars['--color-text-secondary']}>\n      {names[key]}\n    </text>\n  ));\n}\n\nexport function ChannelBars({data, radius}: {data: Row[]; radius: number}) {\n  // A segment rounds only when no segment above it has a value: the outer end.\n  const segment = (index: number) => (props: RectangleProps & {payload?: Row}) => {\n    const row = props.payload;\n    const outer = row != null && keys.slice(index + 1).every(key => row[key] === 0);\n    const width = Math.abs(Number(props.width ?? 0));\n    const height = Math.abs(Number(props.height ?? 0));\n    const r = outer ? Math.floor(Math.max(0, Math.min(radius, width / 2, height / 2))) : 0;\n    return <Rectangle {...props} radius={[r, r, 0, 0]} />;\n  };\n  return (\n    <BarChart\n      data={data}\n      width={480}\n      height={240}\n      title=\"Orders by product and channel\"\n      desc=\"Orders per week\"\n      role=\"group\"\n      // Room at the end for the segment names.\n      margin={{top: 8, right: 72, bottom: 0, left: 0}}>\n      <XAxis dataKey=\"product\" />\n      <YAxis />\n      {/* Rows in stack order. The default sorts by name. */}\n      <Tooltip itemSorter={item => keys.indexOf(item.dataKey as (typeof keys)[number])} />\n      {keys.map((key, index) => (\n        <Bar\n          key={key}\n          dataKey={key}\n          name={names[key]}\n          stackId=\"orders\"\n          fill={fills[key]}\n          // A 1px separator in the surface color behind the chart.\n          stroke={colorVars['--color-background-card']}\n          strokeWidth={1}\n          shape={segment(index)}\n          isAnimationActive={false}\n        />\n      ))}\n      <SegmentNames data={data} />\n    </BarChart>\n  );\n}",
        },
        {
          type: 'code',
          lang: 'ts',
          label: 'Vega-Lite: stacked bars with separators',
          code: "import type {TopLevelSpec} from 'vega-lite';\n\ntype Row = {product: string; channel: 'Online' | 'In-store'; orders: number};\n\n// Legend order, first series at the baseline.\nconst channels = ['Online', 'In-store'] as const;\nconst height = 240;\nconst nameGap = 20;\n\n// Moves labels apart by at least `gap`, keeping each within [top, bottom].\nfunction spread(ys: number[], gap: number, top: number, bottom: number) {\n  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);\n  const out = [...ys];\n  let previous = -Infinity;\n  for (const i of order) {\n    out[i] = Math.max(out[i], top, previous + gap);\n    previous = out[i];\n  }\n  let next = Infinity;\n  for (const i of [...order].reverse()) {\n    out[i] = Math.min(out[i], bottom, next - gap);\n    next = out[i];\n  }\n  return out;\n}\n\n// surface: --color-background-card and textColor: --color-text-secondary,\n// both resolved with useTheme().token().\nexport function stackedBarSpec(data: Row[], radius: number, surface: string, textColor: string): TopLevelSpec {\n  const products = [...new Set(data.map(d => d.product))];\n  const orders = (product: string, channel: string) =>\n    data.find(d => d.product === product && d.channel === channel)?.orders ?? 0;\n  const total = (product: string) => channels.reduce((sum, channel) => sum + orders(product, channel), 0);\n  // A fixed y domain lets the segment names be placed in pixels.\n  const max = Math.max(0, ...products.map(total)) || 1;\n  const toPixel = (value: number) => height - (value / max) * height;\n  // The corner limit uses the height of the segment that carries the rounded\n  // end: each stack's highest segment that has a value.\n  const topHeight = Object.fromEntries(\n    products.map(product => {\n      const top = channels.findLast(channel => orders(product, channel) > 0);\n      return [product, top ? (orders(product, top) / max) * height : 0];\n    }),\n  );\n  // The segment names sit beside the last stack that has orders, moved apart\n  // when segments are thin.\n  const named = products.findLast(product => total(product) > 0);\n  let low = 0;\n  const middles = channels.map(channel => {\n    const high = low + (named ? orders(named, channel) : 0);\n    const middle = (toPixel(low) + toPixel(high)) / 2;\n    low = high;\n    return middle;\n  });\n  const ys = spread(middles, nameGap, 8, height - 8);\n  const names = named\n    ? channels.map((channel, i) => ({product: named, channel, at: ((height - ys[i]) / height) * max}))\n    : [];\n  return {\n    description: 'Orders by product and channel',\n    height,\n    params: [\n      {name: 'radius', value: radius},\n      {name: 'topHeight', value: topHeight},\n    ],\n    layer: [\n      {\n        data: {values: data},\n        transform: [\n          // Drop zero segments, so the stack's outer end is its highest\n          // segment that has a value and still gets rounded.\n          {filter: 'datum.orders > 0'},\n          {calculate: `indexof(${JSON.stringify(channels)}, datum.channel)`, as: 'stackOrder'},\n        ],\n        mark: {\n          type: 'bar',\n          stroke: surface,\n          strokeWidth: 1,\n          // On a stack, cornerRadiusEnd rounds only the outer end of the whole\n          // stack, so the limit takes the top segment's height from topHeight.\n          cornerRadiusEnd: {\n            expr: \"floor(min(radius, bandwidth('x') / 2, topHeight[datum.product] / 2))\",\n          },\n        },\n        encoding: {\n          // Explicit domains keep a product with no orders on the axis, and\n          // keep each channel's color when a whole channel is zero.\n          x: {field: 'product', type: 'nominal', sort: null, scale: {domain: products}},\n          y: {field: 'orders', type: 'quantitative', scale: {domain: [0, max], nice: false}},\n          color: {field: 'channel', type: 'nominal', scale: {domain: [...channels]}, legend: null},\n          order: {field: 'stackOrder'},\n        },\n      },\n      {\n        // The non-color cue. The names are labels, not data, so they stay out\n        // of the accessibility tree; the bars carry the values.\n        data: {values: names},\n        mark: {type: 'text', align: 'left', baseline: 'middle', dx: {expr: \"bandwidth('x') / 2 + 6\"}, color: textColor, aria: false},\n        encoding: {\n          x: {field: 'product', type: 'nominal'},\n          y: {field: 'at', type: 'quantitative', title: 'orders'},\n          text: {field: 'channel'},\n        },\n      },\n    ],\n  };\n}\n",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'D3: stacked bars with separators',
          code: "import {scaleBand, scaleLinear} from 'd3-scale';\nimport {stack} from 'd3-shape';\n\n// Order counts: zero or more in each channel.\ntype Row = {product: string; online: number; store: number};\n// Stack order, first series at the baseline.\nconst keys = ['online', 'store'] as const;\nconst names = {online: 'Online', store: 'In-store'};\nconst fills = {\n  online: 'var(--color-data-categorical-blue)',\n  store: 'var(--color-data-categorical-orange)',\n};\n\nfunction barPath(x: number, y: number, width: number, height: number, radius: number) {\n  const r = Math.floor(Math.max(0, Math.min(radius, width / 2, height / 2)));\n  return `M${x},${y + height}V${y + r}a${r},${r} 0 0 1 ${r},${-r}H${x + width - r}a${r},${r} 0 0 1 ${r},${r}V${y + height}Z`;\n}\n\n// Moves labels apart by at least `gap`, keeping each within [top, bottom].\nfunction spread(ys: number[], gap: number, top: number, bottom: number) {\n  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);\n  const out = [...ys];\n  let previous = -Infinity;\n  for (const i of order) {\n    out[i] = Math.max(out[i], top, previous + gap);\n    previous = out[i];\n  }\n  let next = Infinity;\n  for (const i of [...order].reverse()) {\n    out[i] = Math.min(out[i], bottom, next - gap);\n    next = out[i];\n  }\n  return out;\n}\n\nexport function ChannelBars({data, radius}: {data: Row[]; radius: number}) {\n  const width = 480;\n  const height = 240;\n  const layers = stack<Row, (typeof keys)[number]>().keys(keys)(data);\n  // Room at the end for the segment names.\n  const x = scaleBand<string>().domain(data.map(d => d.product)).range([0, width - 72]).padding(0.2);\n  // An all-zero chart gets [0, 1], so the baseline stays at the bottom.\n  const max = Math.max(0, ...data.map(d => d.online + d.store));\n  const y = scaleLinear().domain([0, max > 0 ? max : 1]).nice().range([height, 0]);\n  // The segment names sit beside the last stack that has orders.\n  const j = data.findLastIndex(d => d.online + d.store > 0);\n  const segmentNames = j < 0 ? [] : layers.map(layer => ({key: layer.key, label: names[layer.key]}));\n  const nameYs = j < 0 ? [] : spread(layers.map(layer => (y(layer[j][0]) + y(layer[j][1])) / 2), 20, 8, height - 8);\n  const namesX = j < 0 ? 0 : (x(data[j].product) ?? 0) + x.bandwidth() + 6;\n  // The outer end of each stack: its highest segment that has a value.\n  const outer = data.map((_, j) => layers.findLastIndex(layer => layer[j][1] > layer[j][0]));\n  return (\n    <svg viewBox={`0 0 ${width} ${height}`}>\n      {layers.map((layer, i) =>\n        layer.map(([low, high], j) => (\n          <path\n            key={`${layer.key}-${data[j].product}`}\n            d={barPath(x(data[j].product) ?? 0, y(high), x.bandwidth(), y(low) - y(high), i === outer[j] ? radius : 0)}\n            fill={fills[layer.key]}\n            // A 1px separator in the surface color behind the chart.\n            stroke=\"var(--color-background-card)\"\n            strokeWidth={1}\n          />\n        )),\n      )}\n      {/* The non-color cue: each segment's name beside the last stack that has\n          orders, moved apart when segments are thin. */}\n      {segmentNames.map(({key, label}, i) => (\n        <text key={`name-${key}`} x={namesX} y={nameYs[i]} dominantBaseline=\"middle\" fill=\"var(--color-text-secondary)\">\n          {label}\n        </text>\n      ))}\n    </svg>\n  );\n}",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Bars and a line',
        },
        {
          type: 'prose',
          text: 'Bars go below, with rounded ends. The line goes above them, in its own color, with dots off except at the hovered x. In Vega-Lite, give the hover point its own `color`: a `point` doesn\'t take the color of the line it marks. For the hover dot and keyboard in D3, combine this recipe with the "Keyboard for several lines" recipe in this guide.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Recharts: bars and a line',
          code: 'import {Bar, ComposedChart, Line, Rectangle, Tooltip, XAxis, YAxis, type RectangleProps} from \'recharts\';\nimport {dataVars} from \'@astryxdesign/core/theme/dataTokens.stylex\';\nimport {colorVars} from \'@astryxdesign/core/theme/tokens.stylex\';\n\ntype Week = {week: string; placed: number; shipped: number};\n\nconst bars = dataVars[\'--color-data-categorical-blue\'];\nconst shipped = dataVars[\'--color-data-categorical-orange\'];\n\nexport function PlacedAndShipped({data, radius}: {data: Week[]; radius: number}) {\n  const rounded = (props: RectangleProps) => {\n    const width = Math.abs(Number(props.width ?? 0));\n    const height = Math.abs(Number(props.height ?? 0));\n    const r = Math.floor(Math.max(0, Math.min(radius, width / 2, height / 2)));\n    return <Rectangle {...props} radius={[r, r, 0, 0]} />;\n  };\n  return (\n    <ComposedChart\n      data={data}\n      width={480}\n      height={240}\n      title="Orders placed and shipped"\n      desc="Orders per week"\n      role="group">\n      <XAxis dataKey="week" />\n      <YAxis />\n      <Tooltip />\n      <Bar dataKey="placed" name="Orders placed" fill={bars} shape={rounded} isAnimationActive={false} />\n      <Line\n        dataKey="shipped"\n        name="Orders shipped"\n        stroke={shipped}\n        strokeWidth={2}\n        dot={false}\n        activeDot={{r: 4, strokeWidth: 2, stroke: shipped, fill: colorVars[\'--color-background-surface\']}}\n        isAnimationActive={false}\n      />\n    </ComposedChart>\n  );\n}',
        },
        {
          type: 'code',
          lang: 'ts',
          label: 'Vega-Lite: bars and a line',
          code: "import type {TopLevelSpec} from 'vega-lite';\n\ntype Week = {week: string; placed: number; shipped: number};\n\n// colors and surface: resolved with useTheme().token().\n// radius: --radius-inner in CSS pixels.\nexport function placedAndShippedSpec(\n  data: Week[],\n  colors: {placed: string; shipped: string},\n  surface: string,\n  radius: number,\n): TopLevelSpec {\n  return {\n    description: 'Orders placed and shipped',\n    data: {values: data},\n    params: [{name: 'radius', value: radius}],\n    encoding: {x: {field: 'week', type: 'ordinal', sort: null}},\n    layer: [\n      {\n        mark: {\n          type: 'bar',\n          color: colors.placed,\n          cornerRadiusEnd: {\n            expr: \"floor(min(radius, bandwidth('x') / 2, abs(scale('y', 0) - scale('y', datum.placed)) / 2))\",\n          },\n        },\n        // stack: null keeps each bar's own value in the corner expression.\n        encoding: {y: {field: 'placed', type: 'quantitative', title: 'Orders per week', stack: null}},\n      },\n      {\n        mark: {type: 'line', color: colors.shipped, strokeWidth: 2},\n        encoding: {y: {field: 'shipped', type: 'quantitative'}},\n      },\n      {\n        // The hover dot sets its own color: a point does not take the line's.\n        params: [\n          {\n            name: 'hover',\n            select: {type: 'point', fields: ['week'], on: 'pointerover', nearest: true, clear: 'pointerout'},\n          },\n        ],\n        mark: {type: 'point', filled: false, size: 64, strokeWidth: 2, color: colors.shipped, fill: surface},\n        encoding: {\n          y: {field: 'shipped', type: 'quantitative'},\n          opacity: {condition: {param: 'hover', empty: false, value: 1}, value: 0},\n        },\n      },\n    ],\n  };\n}",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'D3: bars and a line',
          code: 'import {scaleBand, scaleLinear} from \'d3-scale\';\nimport {line} from \'d3-shape\';\n\n// Order counts: zero or more, or null when the count is missing.\ntype Week = {week: string; placed: number | null; shipped: number | null};\n\nfunction barPath(x: number, y: number, width: number, height: number, radius: number) {\n  const r = Math.floor(Math.max(0, Math.min(radius, width / 2, height / 2)));\n  return `M${x},${y + height}V${y + r}a${r},${r} 0 0 1 ${r},${-r}H${x + width - r}a${r},${r} 0 0 1 ${r},${r}V${y + height}Z`;\n}\n\nexport function PlacedAndShipped({data, radius}: {data: Week[]; radius: number}) {\n  const width = 480;\n  const height = 240;\n  const x = scaleBand<string>().domain(data.map(d => d.week)).range([0, width]).padding(0.2);\n  // One y scale for both measures: they share a unit.\n  // An all-zero chart gets [0, 1], so zero stays at the baseline.\n  const max = Math.max(0, ...data.flatMap(d => [d.placed, d.shipped].filter((v): v is number => v != null)));\n  const y = scaleLinear().domain([0, max > 0 ? max : 1]).nice().range([height, 0]);\n  const center = (d: Week) => (x(d.week) ?? 0) + x.bandwidth() / 2;\n  // A missing week breaks the line instead of dropping it to zero.\n  const shipped =\n    line<Week>()\n      .defined(d => d.shipped != null)\n      .x(center)\n      .y(d => y(d.shipped ?? 0))(data) ?? \'\';\n  return (\n    <svg viewBox={`0 0 ${width} ${height}`}>\n      {data.map(d =>\n        d.placed == null ? null : (\n          <path\n            key={d.week}\n            d={barPath(x(d.week) ?? 0, y(d.placed), x.bandwidth(), y(0) - y(d.placed), radius)}\n            fill="var(--color-data-categorical-blue)"\n          />\n        ),\n      )}\n      {/* The line draws above the bars. */}\n      <path d={shipped} fill="none" stroke="var(--color-data-categorical-orange)" strokeWidth={2} />\n      {/* A reading with no neighbor on either side gets a dot, or it isn\'t visible. */}\n      {data.map((d, i) => {\n        const alone = d.shipped != null && data[i - 1]?.shipped == null && data[i + 1]?.shipped == null;\n        return alone ? (\n          <circle key={d.week} cx={center(d)} cy={y(d.shipped ?? 0)} r={3} fill="var(--color-data-categorical-orange)" />\n        ) : null;\n      })}\n    </svg>\n  );\n}',
        },
      ],
    },
    {
      id: 'implementation-line-legend-and-data-recipes',
      title: 'Line, legend, and data recipes',
      content: [
        {
          type: 'prose',
          text: 'These recipes cover inspecting several lines, the legend and tooltip keys, and the data view, in Recharts, D3, and Vega-Lite. Add the name, keyboard, and tooltip from "Recharts, D3, and Vega-Lite" in this guide.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Keyboard for several lines',
        },
        {
          type: 'prose',
          text: 'Move between x values, and read every series at the active one. In Recharts, `accessibilityLayer` moves between x values, but the default `Tooltip` lists only the series that have a value there, sorted by name. The Recharts recipe reads every series at the active x from the data, in the declared order, with "No data" for a missing value, and writes it to one status line above the plot that stays mounted. It also names each series beside its last reading, and moves the names apart when lines end close together: the non-color cue for lines. In Vega-Lite, number the x values instead of the bars in the Vega-Lite recipe above, and write every series at the active x into the status line. In D3, make the plot the one Tab stop and move between x values. The D3 recipe also draws the end labels and the dot at a lone reading.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Recharts: every series at the active x',
          code: "'use client';\n\nimport {Line, LineChart, Tooltip, XAxis, YAxis, useActiveTooltipLabel, usePlotArea, useXAxisScale, useYAxisScale} from 'recharts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {colorVars} from '@astryxdesign/core/theme/tokens.stylex';\n\ntype Day = {date: string; Americas: number | null; EMEA: number | null};\n// The declared order. The readout keeps it, whatever the names sort to.\nconst series = [\n  {key: 'Americas', color: dataVars['--color-data-categorical-blue']},\n  {key: 'EMEA', color: dataVars['--color-data-categorical-orange']},\n] as const;\n\n// Moves labels apart by at least `gap`, keeping each within [top, bottom].\nfunction spread(ys: number[], gap: number, top: number, bottom: number) {\n  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);\n  const out = [...ys];\n  let previous = -Infinity;\n  for (const i of order) {\n    out[i] = Math.max(out[i], top, previous + gap);\n    previous = out[i];\n  }\n  let next = Infinity;\n  for (const i of [...order].reverse()) {\n    out[i] = Math.min(out[i], bottom, next - gap);\n    next = out[i];\n  }\n  return out;\n}\n\n// The non-color cue: each series' name beside its last reading, moved apart\n// when two lines end close together.\nfunction EndLabels({data}: {data: Day[]}) {\n  const plot = usePlotArea();\n  const x = useXAxisScale();\n  const y = useYAxisScale();\n  if (!plot || !x || !y) return null;\n  const ends = series.flatMap(({key}) => {\n    const day = data.findLast(d => d[key] != null);\n    const left = day == null ? undefined : x(day.date, {position: 'middle'});\n    const at = day == null ? undefined : y(day[key]);\n    return left == null || at == null ? [] : [{key, left, at}];\n  });\n  const ys = spread(ends.map(e => e.at), 20, plot.y + 8, plot.y + plot.height - 8);\n  return ends.map((end, i) => (\n    <text\n      key={end.key}\n      x={end.left + 8}\n      y={ys[i]}\n      dominantBaseline=\"middle\"\n      fill={colorVars['--color-text-secondary']}>\n      {end.key}\n    </text>\n  ));\n}\n\nconst readout = (day: Day) =>\n  `${day.date}: ${series.map(({key}) => `${key} ${day[key] ?? 'No data'}`).join(', ')}`;\n\n// A status line above the plot with every series at the active x, including\n// the series that have no value there. It stays mounted, so each change is\n// announced once.\nfunction ActiveDay({data}: {data: Day[]}) {\n  const label = useActiveTooltipLabel();\n  const day = data.find(d => d.date === label);\n  return (\n    <foreignObject x={0} y={0} width=\"100%\" height={24}>\n      <p role=\"status\" style={{margin: 0}}>\n        {day ? readout(day) : ''}\n      </p>\n    </foreignObject>\n  );\n}\n\nexport function SignupsChart({data}: {data: Day[]}) {\n  return (\n    <LineChart\n      data={data}\n      width={480}\n      height={240}\n      // Room above the plot for the status line.\n      margin={{top: 32, right: 80, bottom: 0, left: 0}}\n      title=\"Daily sign-ups by region\"\n      desc=\"Sign-ups per day\"\n      role=\"group\">\n      <XAxis dataKey=\"date\" />\n      <YAxis />\n      {/* The status line replaces the floating tooltip. */}\n      <Tooltip content={() => null} />\n      {series.map(({key, color}) => (\n        <Line key={key} dataKey={key} stroke={color} dot={false} isAnimationActive={false} />\n      ))}\n      <ActiveDay data={data} />\n      <EndLabels data={data} />\n    </LineChart>\n  );\n}\n",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'D3: grouped tooltip and keyboard for lines',
          code: "import {useState, type KeyboardEvent, type PointerEvent} from 'react';\nimport {scaleLinear, scalePoint} from 'd3-scale';\nimport {line} from 'd3-shape';\n\ntype Day = {date: string; Americas: number | null; EMEA: number | null};\nconst series = [\n  {key: 'Americas', color: 'var(--color-data-categorical-blue)'},\n  {key: 'EMEA', color: 'var(--color-data-categorical-orange)'},\n] as const;\n\nexport function SignupsChart({data}: {data: Day[]}) {\n  const [active, setActive] = useState<number | null>(null);\n  const width = 480;\n  const height = 240;\n  // Leave room at the end for the series names.\n  const x = scalePoint<string>().domain(data.map(d => d.date)).range([0, width - 80]);\n  // Fit the y domain to the readings, so a value above an expected bound stays\n  // in the plot. Missing readings don't count, and all-zero data gets [0, 1].\n  const max = Math.max(0, ...data.flatMap(d => series.flatMap(({key}) => {\n    const value = d[key];\n    return value == null ? [] : [value];\n  })));\n  const y = scaleLinear().domain([0, max > 0 ? max : 1]).nice().range([height, 0]);\n  const last = data.length - 1;\n  const day = active == null ? null : data[active];\n\n  const onKeyDown = (event: KeyboardEvent) => {\n    const at = active ?? 0;\n    const moves: Record<string, number> = {ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: last};\n    const next = moves[event.key];\n    if (next == null) return;\n    event.preventDefault();\n    setActive(Math.max(0, Math.min(last, next)));\n  };\n  // The whole column above an x value is its hover area. Convert the pointer\n  // to SVG units, then to the nearest x value on the plot's own range.\n  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {\n    const box = event.currentTarget.getBoundingClientRect();\n    const at = ((event.clientX - box.left) / box.width) * width;\n    setActive(Math.max(0, Math.min(last, Math.round(at / x.step()))));\n  };\n  // End labels, moved apart vertically so two lines that end close together\n  // keep readable names, and kept inside the SVG at both edges.\n  const gap = 16;\n  const labels = series\n    .flatMap(({key}) => {\n      const end = data.findLast(d => d[key] != null);\n      const value = end?.[key];\n      return end && value != null ? [{key, x: (x(end.date) ?? 0) + 8, y: y(value)}] : [];\n    })\n    .sort((a, b) => a.y - b.y);\n  labels.forEach((label, i) => {\n    label.y = Math.max(label.y, i > 0 ? labels[i - 1].y + gap : gap / 2);\n  });\n  for (let i = labels.length - 1; i >= 0; i--) {\n    const below = i === labels.length - 1 ? height - gap / 2 : labels[i + 1].y - gap;\n    labels[i].y = Math.min(labels[i].y, below);\n  }\n\n  return (\n    <figure>\n      <figcaption id=\"signups-title\">Daily sign-ups by region</figcaption>\n      <svg\n        viewBox={`0 0 ${width} ${height}`}\n        tabIndex={0}\n        role=\"group\"\n        aria-labelledby=\"signups-title\"\n        onFocus={() => setActive(active ?? 0)}\n        onBlur={() => setActive(null)}\n        onKeyDown={onKeyDown}\n        onPointerMove={onPointerMove}\n        onPointerLeave={() => setActive(null)}>\n        {series.map(({key, color}) => (\n          <path\n            key={key}\n            d={line<Day>().defined(d => d[key] != null).x(d => x(d.date) ?? 0).y(d => y(d[key] ?? 0))(data) ?? ''}\n            fill=\"none\"\n            stroke={color}\n            strokeWidth={2}\n          />\n        ))}\n        {/* A reading with no neighbor on either side gets a dot, or it isn't visible. */}\n        {series.map(({key, color}) =>\n          data.map((d, i) => {\n            const value = d[key];\n            const alone = value != null && data[i - 1]?.[key] == null && data[i + 1]?.[key] == null;\n            return alone ? <circle key={`${key}-${d.date}`} cx={x(d.date)} cy={y(value)} r={3} fill={color} /> : null;\n          }),\n        )}\n        {/* The non-color cue: each series' name at the end of its line. */}\n        {labels.map(label => (\n          <text key={label.key} x={label.x} y={label.y} dominantBaseline=\"middle\" fill=\"var(--color-text-secondary)\">\n            {label.key}\n          </text>\n        ))}\n        {day &&\n          series.map(({key, color}) => {\n            const value = day[key];\n            return value == null ? null : (\n              <circle key={key} cx={x(day.date)} cy={y(value)} r={4} fill=\"var(--color-background-surface)\" stroke={color} strokeWidth={2} />\n            );\n          })}\n      </svg>\n      {/* One grouped readout for every series at the active x. */}\n      <p role=\"status\">\n        {day ? `${day.date}: ${series.map(({key}) => `${key} ${day[key] ?? 'No data'}`).join(', ')}` : ''}\n      </p>\n    </figure>\n  );\n}",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Legend below the chart',
        },
        {
          type: 'prose',
          text: 'Render the legend as page text below the chart, with the key sizes in "Legend" in {@link generic:chart-defaults}. In Recharts, leave out `Legend` and render this component below the chart, or pass it as an element: `content={<SeriesLegend items={items} />}`. In Vega-Lite, set `legend: null` on the color encoding. In D3, render it after the SVG. Use this component instead of each library\'s built-in legend, and put `SeriesKey` next to each series name in your tooltip, so the keys look the same in the legend, the tooltip, and every renderer.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Legend and tooltip keys, for any renderer',
          code: "import {colorVars, spacingVars, typeScaleVars} from '@astryxdesign/core/theme/tokens.stylex';\n\ntype Mark = 'square' | 'line';\ntype LegendItem = {name: string; color: string; mark: Mark};\n\n// One key for the legend and the tooltip. Fixed 2px corners keep a filled\n// key a rounded square in every theme, never a circle.\nexport function SeriesKey({color, mark}: {color: string; mark: Mark}) {\n  return (\n    <span\n      aria-hidden\n      style={\n        mark === 'square'\n          ? {display: 'inline-block', flexShrink: 0, width: 8, height: 8, background: color, borderRadius: 2}\n          : {display: 'inline-block', flexShrink: 0, width: 10, height: 3, background: color, borderRadius: 1.5}\n      }\n    />\n  );\n}\n\nexport function SeriesLegend({items}: {items: LegendItem[]}) {\n  return (\n    <ul\n      style={{\n        display: 'flex',\n        flexWrap: 'wrap',\n        justifyContent: 'flex-start',\n        gap: spacingVars['--spacing-3'],\n        margin: 0,\n        padding: 0,\n        listStyle: 'none',\n        color: colorVars['--color-text-secondary'],\n        fontSize: typeScaleVars['--text-supporting-size'],\n        fontWeight: typeScaleVars['--text-supporting-weight'],\n        lineHeight: typeScaleVars['--text-supporting-leading'],\n      }}>\n      {items.map(item => (\n        <li key={item.name} style={{display: 'flex', alignItems: 'center', gap: spacingVars['--spacing-1']}}>\n          <SeriesKey color={item.color} mark={item.mark} />\n          {item.name}\n        </li>\n      ))}\n    </ul>\n  );\n}",
        },
        {
          type: 'heading',
          level: 3,
          text: 'Show data',
        },
        {
          type: 'prose',
          text: 'Put the table of exact values behind a native `details` element below the chart, as "Show data" in {@link generic:chart-defaults} says.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Show data below a chart',
          code: 'type Week = {week: string; orders: number | null};\n\nexport function OrdersData({rows}: {rows: Week[]}) {\n  return (\n    <details>\n      <summary>Show data</summary>\n      <table>\n        <caption>Weekly online orders</caption>\n        <thead>\n          <tr>\n            <th scope="col">Week</th>\n            <th scope="col">Orders</th>\n          </tr>\n        </thead>\n        <tbody>\n          {rows.map(row => (\n            <tr key={row.week}>\n              <th scope="row">{row.week}</th>\n              <td>{row.orders ?? \'No data\'}</td>\n            </tr>\n          ))}\n        </tbody>\n      </table>\n    </details>\n  );\n}',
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

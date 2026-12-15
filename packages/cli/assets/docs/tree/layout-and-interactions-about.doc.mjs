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
          code: "'use client';\n\n/**\n * @file Demonstrates legend placement and its narrow-width fallback.\n * @input A preferred legend position and a wide or narrow preview.\n * @output A chart with identical data and a legend that fits the preview.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  type LegendPosition,\n} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {week: 'Jun 1', online: 70, retail: 58, wholesale: 37, marketplace: 24},\n  {week: 'Jun 8', online: 82, retail: 53, wholesale: 44, marketplace: 29},\n  {week: 'Jun 15', online: 88, retail: 64, wholesale: 41, marketplace: 35},\n];\nconst series = [\n  line('online', {\n    label: 'Online store',\n    color: dataVars['--color-data-categorical-blue'],\n  }),\n  line('retail', {\n    label: 'Retail stores',\n    color: dataVars['--color-data-categorical-orange'],\n  }),\n  line('wholesale', {\n    label: 'Wholesale',\n    color: dataVars['--color-data-categorical-purple'],\n  }),\n  line('marketplace', {\n    label: 'Marketplace',\n    color: dataVars['--color-data-categorical-green'],\n  }),\n];\n\nexport default function LegendLayout({\n  position = 'bottom',\n  narrow = false,\n}: {position?: LegendPosition; narrow?: boolean} = {}) {\n  const movesBelow = narrow && (position === 'start' || position === 'end');\n\n  return (\n    <VStack\n      gap={3}\n      width={\n        narrow\n          ? 'min(260px, calc(100vw - 88px))'\n          : 'min(520px, calc(100vw - 88px))'\n      }>\n      <Chart\n        title=\"Orders by sales channel\"\n        subtitle=\"Sample weekly order counts\"\n        data={data}\n        xKey=\"week\"\n        yDomain={[0, 100]}\n        height={180}\n        margin={{left: 36, right: 18}}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" tickCount={4} />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={series}\n        legend={{position: movesBelow ? 'bottom' : position}}\n        tooltip\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst weeks = ['Jun 1', 'Jun 8', 'Jun 15', 'Jun 22'];\nconst panels = [\n  {\n    title: 'West · Checkout requests',\n    unit: 'Requests per week',\n    values: [390, 470, 430, 520],\n    max: 600,\n  },\n  {\n    title: 'East · Checkout requests',\n    unit: 'Requests per week',\n    values: [210, 240, 290, 260],\n    max: 600,\n  },\n  {\n    title: 'Checkout response time',\n    unit: 'Median response time (ms)',\n    values: [120, 155, 140, 125],\n    max: 200,\n  },\n];\n\nexport default function RelatedCharts() {\n  return (\n    <VStack gap={4} width=\"min(560px, calc(100vw - 88px))\">\n      {panels.map(({title, unit, values, max}) => (\n        <Chart\n          key={title}\n          title={title}\n          subtitle={unit}\n          data={weeks.map((week, index) => ({week, value: values[index]}))}\n          xKey=\"week\"\n          height={150}\n          margin={{left: 50, right: 16}}\n          yDomain={[0, max]}\n          grid={<ChartGrid horizontal />}\n          axes={\n            <>\n              <ChartAxis position=\"bottom\" />\n              <ChartAxis position=\"left\" tickCount={3} />\n            </>\n          }\n          series={[bar('value', {label: unit})]}\n          tooltip\n        />\n      ))}\n    </VStack>\n  );\n}",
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
          text: 'Use the title to state the chart’s purpose or a supported finding. Use the subtitle for context such as the period, unit, population, or comparison. Do not assert a trend that the displayed data does not support.',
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
          text: 'Avoid showing more than 8 series in a chart. Beyond that they\'re hard to tell apart. To show more data, filter it, split it into several charts, or group the long tail into "Other". When grouping the longtail into "Other", label it with its contents, such as "Other (14 products)", and never put a series in it that the title or summary mentions.',
        },
        {
          type: 'prose',
          text: 'Order series by value when readers compare sizes, by their natural order when they have one, such as age bands, or in a fixed order when the same series recur across charts or the values change often, so readers find each series in the same place. Use that order in the plot, legend, tooltip and table. Say what a value sort uses, such as "Sorted by latest quarter", and put "Other" last.',
        },
        {
          type: 'prose',
          text: 'Give each series one name, or a clearly matching short form, everywhere it appears. No two series may share a name. Use names readers know, not field names: "Revenue", not `rev_usd`.',
        },
        {
          type: 'prose',
          text: "Keep each series' key, name and look stable across filters, sorts and related charts. Assign identity from the key, not the position, or colors shift when a series is filtered out.",
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Keep product series consistent',
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {\n    month: 'Apr',\n    sneakers: 420,\n    jackets: 360,\n    bags: 260,\n    hats: 36,\n    socks: 45,\n    belts: 24,\n    gloves: 36,\n    scarves: 29,\n    wallets: 32,\n    sunglasses: 26,\n  },\n  {\n    month: 'May',\n    sneakers: 390,\n    jackets: 330,\n    bags: 300,\n    hats: 46,\n    socks: 32,\n    belts: 39,\n    gloves: 25,\n    scarves: 37,\n    wallets: 26,\n    sunglasses: 33,\n  },\n  {\n    month: 'Jun',\n    sneakers: 510,\n    jackets: 370,\n    bags: 310,\n    hats: 34,\n    socks: 32,\n    belts: 31,\n    gloves: 30,\n    scarves: 29,\n    wallets: 28,\n    sunglasses: 26,\n  },\n].map(row => ({\n  ...row,\n  other:\n    row.hats +\n    row.socks +\n    row.belts +\n    row.gloves +\n    row.scarves +\n    row.wallets +\n    row.sunglasses,\n}));\n\nconst products = [\n  {\n    key: 'sneakers',\n    label: 'Sneakers',\n    color: dataVars['--color-data-categorical-blue'],\n  },\n  {\n    key: 'jackets',\n    label: 'Jackets',\n    color: dataVars['--color-data-categorical-orange'],\n  },\n  {\n    key: 'bags',\n    label: 'Bags',\n    color: dataVars['--color-data-categorical-purple'],\n  },\n  {\n    key: 'hats',\n    label: 'Hats',\n    color: dataVars['--color-data-categorical-green'],\n  },\n  {\n    key: 'socks',\n    label: 'Socks',\n    color: dataVars['--color-data-categorical-pink'],\n  },\n  {\n    key: 'belts',\n    label: 'Belts',\n    color: dataVars['--color-data-categorical-cyan'],\n  },\n  {\n    key: 'gloves',\n    label: 'Gloves',\n    color: dataVars['--color-data-categorical-red'],\n  },\n  {\n    key: 'scarves',\n    label: 'Scarves',\n    color: dataVars['--color-data-categorical-teal'],\n  },\n  {\n    key: 'wallets',\n    label: 'Wallets',\n    color: dataVars['--color-data-categorical-brown'],\n  },\n  {\n    key: 'sunglasses',\n    label: 'Sunglasses',\n    color: dataVars['--color-data-categorical-indigo'],\n  },\n] as const;\nconst other = {\n  key: 'other',\n  label: 'Other (7 products)',\n  color: dataVars['--color-data-neutral'],\n} as const;\n\nexport default function ProductSeries({\n  groupTail = false,\n}: {groupTail?: boolean} = {}) {\n  const visible = groupTail ? [...products.slice(0, 3), other] : products;\n\n  return (\n    <VStack gap={3} width=\"min(560px, calc(100vw - 88px))\">\n      <Chart\n        title=\"Monthly product sales\"\n        subtitle=\"Sample units sold · Sorted by June sales, with Other last\"\n        data={data}\n        xKey=\"month\"\n        yDomain={[0, 600]}\n        height={220}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        legend\n        tooltip\n        series={visible.map(product =>\n          line(product.key, {\n            label: product.label,\n            color: product.color,\n          }),\n        )}\n      />\n      {groupTail && (\n        <Text type=\"supporting\">\n          Other combines hats, socks, belts, gloves, scarves, wallets, and\n          sunglasses.\n        </Text>\n      )}\n      <details>\n        <summary>View exact sales counts</summary>\n        <div style={{overflowX: 'auto'}}>\n          <table style={{borderSpacing: '12px 4px'}}>\n            <thead>\n              <tr>\n                <th scope=\"col\" style={{textAlign: 'start'}}>\n                  Month\n                </th>\n                {visible.map(({key, label}) => (\n                  <th key={key} scope=\"col\" style={{textAlign: 'end'}}>\n                    {label}\n                  </th>\n                ))}\n              </tr>\n            </thead>\n            <tbody>\n              {data.map(row => (\n                <tr key={row.month}>\n                  <th scope=\"row\" style={{textAlign: 'start'}}>\n                    {row.month}\n                  </th>\n                  {visible.map(({key}) => (\n                    <td key={key} style={{textAlign: 'end'}}>\n                      {row[key]}\n                    </td>\n                  ))}\n                </tr>\n              ))}\n            </tbody>\n          </table>\n        </div>\n      </details>\n    </VStack>\n  );\n}",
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
              'State the unit once where readers look first: axis title, subtitle, or series name. Repeat it in tooltip rows and table headers.',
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
          text: 'Use steps for values that hold until they change, such as a price. Choose smoothing on purpose, because some smoothed curves overshoot the real peaks and dips. Place unevenly spaced timestamps on a time scale, so equal distances mean equal time.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\nconst data = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 0},\n  {day: 'Wed', orders: null},\n  {day: 'Thu', orders: 31},\n  {day: 'Fri', orders: 49},\n];\n\nexport default function OrderValues() {\n  return (\n    <VStack gap={3} width=\"min(520px, calc(100vw - 80px))\">\n      <Chart\n        title=\"Daily orders\"\n        subtitle=\"Sample counts · Wednesday’s report is unavailable\"\n        data={data}\n        xKey=\"day\"\n        height={210}\n        yDomain={[0, 60]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[line('orders', {label: 'Orders', dots: true})]}\n        tooltip\n      />\n      <table style={{width: '100%'}}>\n        <caption>Exact daily order counts</caption>\n        <thead>\n          <tr>\n            <th scope=\"col\" style={{textAlign: 'start'}}>\n              Day\n            </th>\n            <th scope=\"col\" style={{textAlign: 'end'}}>\n              Orders\n            </th>\n          </tr>\n        </thead>\n        <tbody>\n          {data.map(({day, orders}) => (\n            <tr key={day}>\n              <th scope=\"row\" style={{textAlign: 'start'}}>\n                {day}\n              </th>\n              <td style={{textAlign: 'end'}}>{orders ?? 'No report'}</td>\n            </tr>\n          ))}\n        </tbody>\n      </table>\n    </VStack>\n  );\n}",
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
          text: 'Do not silently stop the alternative at a fixed row count. If the view summarizes or samples data, disclose that and provide a route to the relevant values. A screen-reader-only table does not help someone who needs a visible exact-value comparison.',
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
          code: "'use client';\n\nimport {useState} from 'react';\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {Button} from '@astryxdesign/core/Button';\nimport {Card} from '@astryxdesign/core/Card';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\n\nconst states = [\n  'Initial loading',\n  'No data',\n  'No matching results',\n  'Error',\n  'Refreshing',\n  'Partial data',\n] as const;\nexport type OrderChartState = (typeof states)[number];\nconst orders = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 58},\n  {day: 'Wed', orders: 64},\n  {day: 'Thu', orders: 61},\n  {day: 'Fri', orders: 76},\n];\n\nexport default function OrderStates({\n  initialState = 'Initial loading',\n  onRetry,\n}: {initialState?: OrderChartState; onRetry?: () => void} = {}) {\n  const [state, setState] = useState(initialState);\n  const [filtered, setFiltered] = useState(true);\n  // The status region mounts empty, so a screen reader announces each change.\n  const [announcement, setAnnouncement] = useState('');\n  const noResults = state === 'No matching results' && filtered;\n  const chart =\n    state === 'Refreshing' ||\n    state === 'Partial data' ||\n    (state === 'No matching results' && !filtered);\n  const partial = state === 'Partial data';\n  const message =\n    state === 'Initial loading'\n      ? 'Loading weekly orders…'\n      : state === 'No data'\n        ? 'No orders were recorded for this week.'\n        : noResults\n          ? 'No orders match Region: West.'\n          : state === 'Error'\n            ? 'Couldn’t load weekly orders.'\n            : state === 'Refreshing'\n              ? 'Updating · last updated 3:42 PM UTC'\n              : partial\n                ? 'Wednesday’s order data is unavailable.'\n                : 'Showing all regions.';\n  return (\n    <VStack gap={3} width=\"min(560px, calc(100vw - 80px))\">\n      <Card padding={4}>\n        <VStack gap={2} minHeight={240}>\n          <Text weight=\"semibold\">Weekly orders</Text>\n          <Text type=\"supporting\">\n            Jun 1–5 · {noResults ? 'Region: West' : 'All regions'} · Sample data\n          </Text>\n          <Text>{message}</Text>\n          <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n          {noResults && (\n            <Button\n              label=\"Clear filters\"\n              onClick={() => {\n                setFiltered(false);\n                setAnnouncement('Showing all regions.');\n              }}\n            />\n          )}\n          {state === 'Error' && (\n            <Button\n              label=\"Retry\"\n              onClick={() => {\n                setState('Initial loading');\n                setAnnouncement('Loading weekly orders…');\n                onRetry?.();\n              }}\n            />\n          )}\n          {chart && (\n            <Chart\n              title=\"Orders by day\"\n              data={\n                partial\n                  ? orders.map(row =>\n                      row.day === 'Wed' ? {...row, orders: null} : row,\n                    )\n                  : orders\n              }\n              xKey=\"day\"\n              yDomain={[0, 100]}\n              height={175}\n              axes={\n                <>\n                  <ChartAxis position=\"left\" />\n                  <ChartAxis position=\"bottom\" />\n                </>\n              }\n              grid={<ChartGrid horizontal />}\n              series={[line('orders', {label: 'Orders', dots: true})]}\n            />\n          )}\n        </VStack>\n      </Card>\n    </VStack>\n  );\n}",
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
            'Summarize meaningful update results without announcing every sample. Do not steal focus or move the person’s reading position.',
          ],
        },
        {
          type: 'prose',
          text: '**Example:** A live incident chart retains a selected deployment during refresh. If that deployment leaves the visible period, the detail view explains why it is no longer shown.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Live updates',
          code: "'use client';\n\n/**\n * @file Shows what happens to a selection as a chart receives new data.\n * @input A region and an optional selected time.\n * @output A manually refreshed chart and a summary of the selection.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {useState} from 'react';\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n} from '@astryxdesign/charts';\nimport {Button} from '@astryxdesign/core/Button';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\n\nconst samples = [\n  {time: '9:00', West: 33, East: 24},\n  {time: '9:05', West: 42, East: 31},\n  {time: '9:10', West: 36, East: 26},\n  {time: '9:15', West: 47, East: 36},\n  {time: '9:20', West: 51, East: 39},\n  {time: '9:25', West: 44, East: 34},\n];\n\nexport type OrderRegion = 'West' | 'East';\n\nexport default function LiveOrders({\n  region: controlledRegion,\n  onRegionChange,\n  initialUpdate = '',\n}: {\n  region?: OrderRegion;\n  onRegionChange?: (region: OrderRegion) => void;\n  initialUpdate?: string;\n} = {}) {\n  const [localRegion, setLocalRegion] = useState<OrderRegion>('West');\n  const region = controlledRegion ?? localRegion;\n  const setRegion = onRegionChange ?? setLocalRegion;\n  const [step, setStep] = useState(0);\n  const [selection, setSelection] = useState('9:00');\n  const [update, setUpdate] = useState(initialUpdate);\n  const rows = step === 2 ? samples.slice(1) : samples.slice(0, 5);\n  const data = rows.map(row => ({\n    time: row.time,\n    orders: step > 0 && row.time === '9:20' ? row[region] + 6 : row[region],\n  }));\n  const selected = data.find(row => row.time === selection);\n\n  function refresh() {\n    if (step === 0) {\n      setStep(1);\n      setUpdate(\n        'Updated the 9:20 count. The time window and selection are unchanged.',\n      );\n    } else if (step === 1) {\n      setStep(2);\n      if (selection === '9:00') {\n        setSelection('');\n        setUpdate('9:00 left the visible window. Its selection was cleared.');\n      } else {\n        setUpdate('Added the 9:25 reading.');\n      }\n    }\n  }\n\n  return (\n    <VStack gap={3} width=\"min(520px, calc(100vw - 88px))\">\n      <HStack gap={4} wrap=\"wrap\" vAlign=\"center\">\n        <label>\n          Region{' '}\n          <select\n            value={region}\n            onChange={event =>\n              setRegion(event.target.value === 'East' ? 'East' : 'West')\n            }>\n            <option>West</option>\n            <option>East</option>\n          </select>\n        </label>\n        <label>\n          Selected time{' '}\n          <select\n            value={selection}\n            onChange={event => setSelection(event.target.value)}>\n            <option value=\"\">No selection</option>\n            {data.map(({time}) => (\n              <option key={time}>{time}</option>\n            ))}\n          </select>\n        </label>\n        <Button\n          variant=\"secondary\"\n          size=\"sm\"\n          label=\"Refresh\"\n          onClick={refresh}\n          aria-disabled={step === 2}\n        />\n      </HStack>\n      <Chart\n        title=\"Recent orders\"\n        subtitle={`${region} · ${data[0].time}–${data[data.length - 1].time} · Sample order counts`}\n        data={data}\n        xKey=\"time\"\n        yDomain={[0, 60]}\n        height={185}\n        margin={{left: 36, right: 20}}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" tickCount={3} />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          line('orders', {label: 'Orders', dots: true}),\n          ...(selected\n            ? [\n                referenceLine({\n                  x: selected.time,\n                  color: 'var(--color-data-neutral)',\n                }),\n              ]\n            : []),\n        ]}\n        tooltip\n      />\n      <Text as=\"div\" type=\"supporting\">\n        {selected\n          ? `Selected: ${selected.time} · ${selected.orders} orders`\n          : 'No time selected.'}\n      </Text>\n      <Text as=\"div\" role=\"status\" type=\"supporting\">\n        {update}\n      </Text>\n    </VStack>\n  );\n}",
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
          text: 'Use a crosshair for line and area charts to identify the position being read. Use a band overlay for bars; the indicator does not replace the series color.',
        },
        {
          type: 'prose',
          text: 'For multiple series at the same x position, show a grouped detail view with consistent series names, units, and order. Mark unavailable values explicitly. Keep critical findings available without opening this view.',
        },
        {
          type: 'prose',
          text: 'Hover and focus reveal details, not a hidden filter or navigation action. A temporary highlight ends when inspection ends; an explicit selection persists until it is changed or cleared.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Inspect orders',
          code: "'use client';\n\nimport {useState} from 'react';\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\n\nconst data = [\n  {day: 'Mon', online: 42, store: 30},\n  {day: 'Tue', online: 58, store: 34},\n  {day: 'Wed', online: 64, store: 41},\n];\n\nexport default function InspectOrders() {\n  const [day, setDay] = useState('Tue');\n  const selected = data.find(row => row.day === day);\n  // The status region mounts empty, so a screen reader announces each change.\n  const [announcement, setAnnouncement] = useState('');\n  return (\n    <VStack gap={3} width=\"min(540px, calc(100vw - 80px))\">\n      <Chart\n        title=\"Orders by sales channel\"\n        subtitle=\"Sample order counts\"\n        data={data}\n        xKey=\"day\"\n        height={200}\n        yDomain={[0, 80]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          bar('online', {label: 'Online'}),\n          bar('store', {label: 'In-store'}),\n        ]}\n        legend\n        tooltip\n      />\n      <label>\n        Inspect a day{' '}\n        <select\n          value={day}\n          onChange={event => {\n            const row = data.find(each => each.day === event.target.value);\n            setDay(event.target.value);\n            if (row) {\n              setAnnouncement(\n                `${row.day}: ${row.online} online orders and ${row.store} in-store orders.`,\n              );\n            }\n          }}>\n          {data.map(row => (\n            <option key={row.day}>{row.day}</option>\n          ))}\n        </select>\n      </label>\n      <p>\n        {selected\n          ? `${selected.day}: ${selected.online} online orders and ${selected.store} in-store orders.`\n          : ''}\n      </p>\n      <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n    </VStack>\n  );\n}",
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
          text: 'Provide enough hit area to inspect small marks without changing their visible dimensions or values. For dense or overlapping points, use a shared position target, a grouped list, or a data-view control instead of making the person hit one tiny point.',
        },
        {
          type: 'prose',
          text: 'Do not intercept ordinary page scrolling or browser zoom. Scrubbing is optional: provide a tap or control-based path to the same information, and do not require a precision drag.',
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
          code: "'use client';\n\n/**\n * @file Demonstrates selection, filtering, drill-down, and series visibility.\n * @input Sample orders by week, day, region, and sales channel.\n * @output A chart, selection details, and a matching data table.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {useState} from 'react';\nimport {\n  bar,\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartSwatch,\n} from '@astryxdesign/charts';\nimport {Button} from '@astryxdesign/core/Button';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Selector} from '@astryxdesign/core/Selector';\nimport {Table} from '@astryxdesign/core/Table';\nimport {Text} from '@astryxdesign/core/Text';\nimport {Toolbar} from '@astryxdesign/core/Toolbar';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst weeks = ['Jun 1–7', 'Jun 8–14', 'Jun 15–21'];\nconst regions = {\n  West: [\n    [15, 21, 17, 24, 23, 27, 21],\n    [22, 18, 26, 20, 25, 29, 24],\n    [26, 28, 30, 22, 24, 31, 28],\n  ],\n  East: [\n    [11, 14, 13, 17, 16, 20, 15],\n    [15, 17, 14, 18, 16, 22, 17],\n    [18, 21, 19, 17, 22, 25, 20],\n  ],\n};\ntype Region = keyof typeof regions;\nconst onlineColor = dataVars['--color-data-categorical-blue'];\nconst storeColor = dataVars['--color-data-categorical-orange'];\n\nfunction sum(rows: {online: number; store: number}[], showStore: boolean) {\n  return rows.reduce(\n    (total, row) => total + row.online + (showStore ? row.store : 0),\n    0,\n  );\n}\n\ntype Lesson = 'selection' | 'filter' | 'drill' | 'legend';\n\nexport default function ExploreOrders({\n  lesson = 'selection',\n}: {lesson?: Lesson} = {}) {\n  const [region, setRegion] = useState<Region>('West');\n  const [week, setWeek] = useState<number | null>(null);\n  const [daily, setDaily] = useState(false);\n  const [showStore, setShowStore] = useState(true);\n  // The status region mounts empty, so a screen reader announces each change.\n  const [announcement, setAnnouncement] = useState('');\n  const dailyRows = regions[region].map((counts, index) =>\n    counts.map((online, day) => ({\n      period: `Jun ${1 + index * 7 + day}`,\n      online,\n      store: Math.round(online * 0.65),\n    })),\n  );\n  const weeklyRows = dailyRows.map((rows, index) => ({\n    period: weeks[index],\n    online: rows.reduce((total, row) => total + row.online, 0),\n    store: rows.reduce((total, row) => total + row.store, 0),\n  }));\n  const selectedWeek = week === null ? null : weeklyRows[week];\n  const isDaily = daily && week !== null;\n  const rows = daily && week !== null ? dailyRows[week] : weeklyRows;\n  const context =\n    isDaily && selectedWeek ? `${region} · ${selectedWeek.period}` : region;\n  const columns = [\n    {key: 'period', header: isDaily ? 'Day' : 'Week'},\n    {key: 'online', header: 'Online', align: 'end' as const},\n    ...(showStore\n      ? [{key: 'store', header: 'In-store', align: 'end' as const}]\n      : []),\n  ];\n\n  return (\n    <VStack gap={3} width=\"min(520px, calc(100vw - 88px))\">\n      {lesson !== 'legend' && (\n        <Toolbar\n          label=\"Chart controls\"\n          size=\"sm\"\n          gap={2}\n          dividers={['bottom']}\n          startContent={\n            lesson === 'filter' ? (\n              <Selector\n                label=\"Region\"\n                isLabelHidden\n                options={[\n                  {value: 'West', label: 'Region: West'},\n                  {value: 'East', label: 'Region: East'},\n                ]}\n                value={region}\n                onChange={value =>\n                  setRegion(value === 'East' ? 'East' : 'West')\n                }\n              />\n            ) : (\n              <Selector\n                label=\"Week\"\n                isLabelHidden\n                placeholder=\"Select week\"\n                options={weeks.map((label, index) => ({\n                  label,\n                  value: String(index),\n                }))}\n                value={week === null ? undefined : String(week)}\n                onChange={value => {\n                  const index = Number(value);\n                  setWeek(index);\n                  setDaily(false);\n                  setAnnouncement(\n                    `Selected: ${weeklyRows[index].period} · ${sum([weeklyRows[index]], showStore)} orders`,\n                  );\n                }}\n              />\n            )\n          }\n          endContent={\n            lesson === 'drill' ? (\n              <Button\n                label={isDaily ? 'Back to weeks' : 'View daily'}\n                variant=\"secondary\"\n                aria-disabled={week === null}\n                onClick={() => {\n                  if (week !== null) setDaily(!daily);\n                }}\n              />\n            ) : lesson === 'selection' ? (\n              <Button\n                label=\"Clear selection\"\n                variant=\"ghost\"\n                aria-disabled={week === null}\n                onClick={() => {\n                  setWeek(null);\n                  setAnnouncement('No week selected.');\n                }}\n              />\n            ) : undefined\n          }\n        />\n      )}\n      {lesson === 'selection' && (\n        <Text as=\"div\" type=\"supporting\">\n          {selectedWeek\n            ? `Selected: ${selectedWeek.period} · ${sum([selectedWeek], showStore)} orders`\n            : 'No week selected.'}\n        </Text>\n      )}\n      <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n      <Chart\n        title={isDaily ? 'Daily orders' : 'Weekly orders'}\n        subtitle={`${context} · Sample order counts`}\n        data={rows}\n        xKey=\"period\"\n        height={175}\n        margin={{left: 35, right: 12}}\n        yDomain={isDaily ? [0, 40] : [0, 200]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" tickCount={4} />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          bar('online', {label: 'Online', color: onlineColor}),\n          ...(showStore\n            ? [bar('store', {label: 'In-store', color: storeColor})]\n            : []),\n        ]}\n        legend={lesson !== 'legend'}\n        tooltip\n      />\n      {lesson === 'legend' && (\n        <HStack\n          gap={4}\n          wrap=\"wrap\"\n          vAlign=\"center\"\n          role=\"group\"\n          aria-label=\"Sales channels\">\n          <HStack gap={2} vAlign=\"center\">\n            <ChartSwatch color={onlineColor} />\n            <Text type=\"supporting\">Online</Text>\n          </HStack>\n          <HStack gap={2} vAlign=\"center\">\n            <ChartSwatch color={storeColor} />\n            <label>\n              <input\n                type=\"checkbox\"\n                checked={showStore}\n                onChange={event => setShowStore(event.target.checked)}\n              />{' '}\n              Show in-store orders\n            </label>\n          </HStack>\n        </HStack>\n      )}\n      <Text as=\"div\" type=\"supporting\">\n        {context} · {sum(rows, showStore)} orders across shown channels\n      </Text>\n      <details>\n        <summary>View order counts</summary>\n        <Table\n          aria-label={`Order counts · ${context}`}\n          density=\"compact\"\n          dividers=\"rows\"\n          columns={columns}\n          data={rows}\n        />\n      </details>\n    </VStack>\n  );\n}",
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
          type: 'prose',
          text: '**Example:** An incident timeline lets someone enter a start and end time instead of dragging a brush. Reset zoom restores the full time window while keeping the region filter.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Zoom range',
          code: '\'use client\';\n\n/**\n * @file Demonstrates zoom independent of filtering.\n * @input A region filter and visible date range.\n * @output A chart with a resettable view and a full-week total.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {useState} from \'react\';\nimport {Chart, ChartAxis, ChartGrid, line} from \'@astryxdesign/charts\';\nimport {Button} from \'@astryxdesign/core/Button\';\nimport {HStack, VStack} from \'@astryxdesign/core/Layout\';\nimport {Text} from \'@astryxdesign/core/Text\';\nimport {VisuallyHidden} from \'@astryxdesign/core/VisuallyHidden\';\n\nconst days = [1, 2, 3, 4, 5, 6, 7];\nconst ordersByRegion = {\n  West: [42, 54, 47, 82, 63, 73, 78],\n  East: [29, 40, 33, 41, 58, 45, 49],\n};\nconst firstDay = 1;\nconst lastDay = 7;\nconst dateLabel = (day: number) => `Jun ${day}`;\n\nexport default function OrderRange() {\n  const [region, setRegion] = useState<keyof typeof ordersByRegion>(\'West\');\n  const [start, setStart] = useState(firstDay);\n  const [end, setEnd] = useState(lastDay);\n  const orders = ordersByRegion[region];\n  const data = days.map((day, index) => ({day, orders: orders[index]}));\n  const total = orders.reduce((sum, value) => sum + value, 0);\n  // The status region mounts empty, so a screen reader announces each change.\n  const [announcement, setAnnouncement] = useState(\'\');\n  const announce = (from: number, to: number, place: string) =>\n    setAnnouncement(`Showing ${dateLabel(from)}–${to} · ${place}`);\n\n  return (\n    <VStack gap={3} width="min(520px, calc(100vw - 88px))">\n      <label>\n        Region{\' \'}\n        <select\n          value={region}\n          onChange={event => {\n            const next = event.target.value === \'East\' ? \'East\' : \'West\';\n            setRegion(next);\n            announce(start, end, next);\n          }}>\n          <option>West</option>\n          <option>East</option>\n        </select>\n      </label>\n      <HStack\n        gap={3}\n        wrap="wrap"\n        vAlign="center"\n        role="group"\n        aria-label="Visible date range">\n        <label>\n          Start{\' \'}\n          <select\n            value={start}\n            onChange={event => {\n              setStart(Number(event.target.value));\n              announce(Number(event.target.value), end, region);\n            }}>\n            {days\n              .filter(day => day < end)\n              .map(day => (\n                <option key={day} value={day}>\n                  {dateLabel(day)}\n                </option>\n              ))}\n          </select>\n        </label>\n        <label>\n          End{\' \'}\n          <select\n            value={end}\n            onChange={event => {\n              setEnd(Number(event.target.value));\n              announce(start, Number(event.target.value), region);\n            }}>\n            {days\n              .filter(day => day > start)\n              .map(day => (\n                <option key={day} value={day}>\n                  {dateLabel(day)}\n                </option>\n              ))}\n          </select>\n        </label>\n        <Button\n          variant="secondary"\n          size="sm"\n          label="Reset zoom"\n          onClick={() => {\n            setStart(firstDay);\n            setEnd(lastDay);\n            announce(firstDay, lastDay, region);\n          }}\n        />\n      </HStack>\n      <div>\n        <Text as="div" type="supporting">\n          Showing {dateLabel(start)}–{end} · {region}\n        </Text>\n        <Text as="div" type="supporting">\n          Full week: {total} orders ({dateLabel(firstDay)}–{lastDay})\n        </Text>\n      </div>\n      <VisuallyHidden role="status">{announcement}</VisuallyHidden>\n      <Chart\n        title="Daily orders"\n        subtitle="Sample order counts"\n        data={data}\n        xKey="day"\n        xDomain={[start, end]}\n        yDomain={[0, 100]}\n        formatXValue={value => dateLabel(Number(value))}\n        height={185}\n        margin={{left: 36, right: 24}}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position="left" tickCount={4} />\n            <ChartAxis\n              position="bottom"\n              tickCount={Math.min(4, end - start)}\n              formatTick={value => dateLabel(Number(value))}\n            />\n          </>\n        }\n        series={[line(\'orders\', {label: \'Orders\', dots: true})]}\n      />\n    </VStack>\n  );\n}',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Keyboard navigation',
        },
        {
          type: 'prose',
          text: 'For the keys that move through a chart and the focus order, follow {@link generic:chart-keyboard} in the Accessibility guidance.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartLegend, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {week: 'Jun 1', online: 42, store: 31},\n  {week: 'Jun 8', online: 55, store: 36},\n  {week: 'Jun 15', online: 69, store: 50},\n];\nconst blue = dataVars['--color-data-categorical-blue'];\nconst orange = dataVars['--color-data-categorical-orange'];\n\nexport default function LegendDirection({\n  rtl = false,\n  end = false,\n}: {rtl?: boolean; end?: boolean} = {}) {\n  const position = end ? 'end' : 'start';\n  const items = [\n    {label: rtl ? 'عبر الإنترنت' : 'Online', color: blue, type: 'line'},\n    {label: rtl ? 'في المتجر' : 'In-store', color: orange, type: 'line'},\n  ];\n  return (\n    <VStack gap={3} width=\"min(540px, calc(100vw - 80px))\">\n      <div dir={rtl ? 'rtl' : 'ltr'} lang={rtl ? 'ar' : 'en'}>\n        <p>\n          {rtl\n            ? 'الطلبات الأسبوعية حسب قناة البيع'\n            : 'Weekly orders by sales channel'}\n        </p>\n        <div\n          style={{\n            display: 'grid',\n            gridTemplateColumns: end\n              ? 'minmax(0, 1fr) auto'\n              : 'auto minmax(0, 1fr)',\n            gap: 12,\n            alignItems: 'center',\n          }}>\n          {!end && <ChartLegend position={position} items={items} />}\n          <div dir=\"ltr\" style={{minWidth: 0}}>\n            <Chart\n              title={rtl ? 'الطلبات الأسبوعية' : 'Weekly orders'}\n              data={data}\n              xKey=\"week\"\n              height={180}\n              yDomain={[0, 80]}\n              margin={{left: 32, right: 10}}\n              axes={\n                <>\n                  <ChartAxis position=\"left\" tickCount={3} />\n                  <ChartAxis position=\"bottom\" />\n                </>\n              }\n              series={[\n                line('online', {label: items[0].label, color: blue}),\n                line('store', {label: items[1].label, color: orange}),\n              ]}\n            />\n          </div>\n          {end && <ChartLegend position={position} items={items} />}\n        </div>\n      </div>\n    </VStack>\n  );\n}",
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
            'Do not place links or buttons inside a non-interactive tooltip. Use an appropriately named popover, dialog, bottom sheet, or detail panel for interactive content.',
            'When a modal sheet opens, manage focus within it and return focus to a usable trigger when it closes. A nonmodal detail panel should not trap focus.',
            'Use native controls where practical and expose the control’s name, state, and action. Do not add unsupported ARIA or keyboard handlers as cosmetic fixes.',
          ],
        },
      ],
    },
    {
      id: 'implementation-accessible-names-and-descriptions',
      title: 'Accessible names and descriptions',
      content: [
        {
          type: 'prose',
          text: "In a Vega or Vega-Lite spec, the top-level `description` gives the chart its accessible name: Vega sets it as the `aria-label` of the view's container element ([Vega specification](https://vega.github.io/vega/docs/specification/)).",
        },
        {
          type: 'prose',
          text: 'In other renderers, associate a visible title and a concise description through the supported semantic API. Describe the measure, period, relevant filters, and important finding or limitation, not merely the colors. Avoid making screen readers repeat the full data table as the chart’s description.',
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
              'Recharts animates by default. Turn it off, or connect it to the reduced-motion preference. For several series, add a legend with matching swatches and a second cue such as a line style or marker.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Disable nonessential motion for reduced-motion preferences and avoid animating every live update. Keep status changes understandable through text, not motion alone. Verify each renderer’s actual configuration rather than assuming one prop controls all transitions.',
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

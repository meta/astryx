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
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartLegend,\n  ChartSwatch,\n  line,\n  useChart,\n} from '@astryxdesign/charts';\nimport {useTranslator} from '@astryxdesign/core';\nimport {HoverCard} from '@astryxdesign/core/HoverCard';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {useState} from 'react';\nimport {createPortal} from 'react-dom';\n\nconst data = [\n  {\n    month: 'Apr',\n    sneakers: 420,\n    jackets: 360,\n    bags: 260,\n    hats: 36,\n    socks: 45,\n    belts: 24,\n    gloves: 36,\n    scarves: 29,\n    wallets: 32,\n    sunglasses: 26,\n  },\n  {\n    month: 'May',\n    sneakers: 390,\n    jackets: 330,\n    bags: 300,\n    hats: 46,\n    socks: 32,\n    belts: 39,\n    gloves: 25,\n    scarves: 37,\n    wallets: 26,\n    sunglasses: 33,\n  },\n  {\n    month: 'Jun',\n    sneakers: 510,\n    jackets: 370,\n    bags: 310,\n    hats: 34,\n    socks: 32,\n    belts: 31,\n    gloves: 30,\n    scarves: 29,\n    wallets: 28,\n    sunglasses: 26,\n  },\n];\n\nconst products = [\n  {\n    key: 'sneakers',\n    label: 'Sneakers',\n    color: dataVars['--color-data-categorical-blue'],\n  },\n  {\n    key: 'jackets',\n    label: 'Jackets',\n    color: dataVars['--color-data-categorical-orange'],\n  },\n  {\n    key: 'bags',\n    label: 'Bags',\n    color: dataVars['--color-data-categorical-purple'],\n  },\n  {\n    key: 'hats',\n    label: 'Hats',\n    color: dataVars['--color-data-categorical-green'],\n  },\n  {\n    key: 'socks',\n    label: 'Socks',\n    color: dataVars['--color-data-categorical-pink'],\n  },\n  {\n    key: 'belts',\n    label: 'Belts',\n    color: dataVars['--color-data-categorical-cyan'],\n  },\n  {\n    key: 'gloves',\n    label: 'Gloves',\n    color: dataVars['--color-data-categorical-red'],\n  },\n  {\n    key: 'scarves',\n    label: 'Scarves',\n    color: dataVars['--color-data-categorical-teal'],\n  },\n  {\n    key: 'wallets',\n    label: 'Wallets',\n    color: dataVars['--color-data-categorical-brown'],\n  },\n  {\n    key: 'sunglasses',\n    label: 'Sunglasses',\n    color: dataVars['--color-data-categorical-indigo'],\n  },\n] as const;\nconst leadingProducts = products.slice(0, 3);\nconst otherProducts = products\n  .slice(3)\n  .sort((a, b) => a.label.localeCompare(b.label));\nconst chartData = data.map(row => ({\n  ...row,\n  other: otherProducts.reduce((total, {key}) => total + row[key], 0),\n}));\nconst other = {\n  key: 'other',\n  label: `Other (${otherProducts.length} products)`,\n  color: dataVars['--color-data-neutral'],\n} as const;\n\nconst chartHeight = 220;\ntype VisibleProduct = (typeof products)[number] | typeof other;\nconst monthNames: Record<string, string> = {\n  Apr: 'April',\n  May: 'May',\n  Jun: 'June',\n};\n\nfunction MonthlySalesCards({\n  host,\n  visible,\n}: {\n  host: HTMLDivElement | null;\n  visible: readonly VisibleProduct[];\n}) {\n  const {resolved, width, height, margin} = useChart();\n  const points = [...(resolved.values().next().value ?? [])].sort(\n    (a, b) => a.px - b.px,\n  );\n  if (!host || height <= 0 || width <= 0) {\n    return null;\n  }\n\n  return createPortal(\n    points.map(({dataIndex, px}, index) => {\n      const row = chartData[dataIndex];\n      if (!row) {\n        return null;\n      }\n      const month = monthNames[row.month] ?? row.month;\n      const start = index === 0 ? 0 : (points[index - 1].px + px) / 2;\n      const end =\n        index === points.length - 1 ? width : (px + points[index + 1].px) / 2;\n      const breakdown = otherProducts.toSorted(\n        (a, b) => row[b.key] - row[a.key],\n      );\n      return (\n        <HoverCard\n          key={row.month}\n          placement=\"above\"\n          touchTrigger=\"tap\"\n          style={{pointerEvents: 'auto'}}\n          content={\n            <VStack gap={2}>\n              <Text weight=\"semibold\">{month} · Units sold</Text>\n              {visible.map(({key, label, color}) => (\n                <VStack key={key} gap={1}>\n                  <HStack gap={3} justify=\"between\">\n                    <HStack gap={2} vAlign=\"center\">\n                      <ChartSwatch color={color} variant=\"line\" />\n                      <Text type=\"supporting\">{label}</Text>\n                    </HStack>\n                    <Text type=\"supporting\" color=\"primary\" weight=\"semibold\">\n                      {row[key]}\n                    </Text>\n                  </HStack>\n                  {key === other.key && (\n                    <ul\n                      style={{\n                        listStyle: 'none',\n                        paddingInlineStart: 16,\n                        margin: 0,\n                      }}>\n                      {breakdown.map(({key: id, label: name}) => (\n                        <li key={id}>\n                          <HStack gap={3} justify=\"between\">\n                            <Text type=\"supporting\">{name}</Text>\n                            <Text type=\"supporting\" color=\"primary\">\n                              {row[id]}\n                            </Text>\n                          </HStack>\n                        </li>\n                      ))}\n                    </ul>\n                  )}\n                </VStack>\n              ))}\n            </VStack>\n          }>\n          <button\n            type=\"button\"\n            aria-label={`${month} sales details`}\n            style={{\n              position: 'absolute',\n              top: margin.top,\n              left: margin.left + start,\n              width: end - start,\n              height,\n              border: 0,\n              background: 'transparent',\n              cursor: 'default',\n              pointerEvents: 'auto',\n            }}\n          />\n        </HoverCard>\n      );\n    }),\n    host,\n  );\n}\n\nexport default function ProductSeries({\n  groupTail = false,\n}: {groupTail?: boolean} = {}) {\n  const t = useTranslator();\n  const visible = groupTail ? [...leadingProducts, other] : products;\n  const [cardHost, setCardHost] = useState<HTMLDivElement | null>(null);\n\n  return (\n    <VStack gap={3} width=\"min(560px, calc(100vw - 88px))\">\n      <div style={{position: 'relative', width: '100%'}}>\n        <Chart\n          title=\"Monthly product sales\"\n          subtitle=\"Sample units sold · Sorted by June sales, with Other last\"\n          data={chartData}\n          xKey=\"month\"\n          yDomain={[0, 600]}\n          height={chartHeight}\n          style={{lineHeight: 0}}\n          grid={<ChartGrid horizontal />}\n          axes={\n            <>\n              <ChartAxis position=\"left\" />\n              <ChartAxis position=\"bottom\" />\n            </>\n          }\n          series={visible.map(product =>\n            line(product.key, {\n              label: product.label,\n              color: product.color,\n            }),\n          )}>\n          <MonthlySalesCards host={cardHost} visible={visible} />\n        </Chart>\n        <div\n          ref={setCardHost}\n          style={{\n            position: 'absolute',\n            insetInline: 0,\n            bottom: 0,\n            height: chartHeight,\n            pointerEvents: 'none',\n          }}\n        />\n      </div>\n      {groupTail ? (\n        <HStack\n          gap={4}\n          vAlign=\"center\"\n          wrap=\"wrap\"\n          role=\"list\"\n          aria-label={t('@astryx.chartLegend.label')}>\n          {leadingProducts.map(({key, label, color}) => (\n            <HStack key={key} gap={2} vAlign=\"center\" role=\"listitem\">\n              <ChartSwatch color={color} variant=\"line\" />\n              <Text type=\"supporting\">{label}</Text>\n            </HStack>\n          ))}\n          <div role=\"listitem\">\n            <HoverCard\n              touchTrigger=\"tap\"\n              content={\n                <VStack gap={2}>\n                  <Text weight=\"semibold\">{other.label}</Text>\n                  <ul style={{listStyle: 'none', padding: 0, margin: 0}}>\n                    {otherProducts.map(({key, label}) => (\n                      <li key={key}>\n                        <Text type=\"supporting\">{label}</Text>\n                      </li>\n                    ))}\n                  </ul>\n                </VStack>\n              }>\n              <HStack gap={2} vAlign=\"center\" tabIndex={0}>\n                <ChartSwatch color={other.color} variant=\"line\" />\n                <Text type=\"supporting\">{other.label}</Text>\n              </HStack>\n            </HoverCard>\n          </div>\n        </HStack>\n      ) : (\n        <ChartLegend\n          items={products.map(({label, color}) => ({\n            label,\n            color,\n            type: 'line',\n          }))}\n        />\n      )}\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Table, type TableColumn} from '@astryxdesign/core/Table';\n\nconst data = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 0},\n  {day: 'Wed', orders: null},\n  {day: 'Thu', orders: 31},\n  {day: 'Fri', orders: 49},\n];\n\nconst columns: TableColumn<(typeof data)[number]>[] = [\n  {key: 'day', header: 'Day'},\n  {\n    key: 'orders',\n    header: 'Orders',\n    renderCell: row => row.orders ?? 'No report',\n  },\n];\n\nexport default function OrderValues() {\n  return (\n    <VStack gap={3} width=\"min(520px, calc(100vw - 80px))\">\n      <Chart\n        title=\"Daily orders\"\n        subtitle=\"Sample counts · Wednesday’s report is unavailable\"\n        data={data}\n        xKey=\"day\"\n        height={210}\n        yDomain={[0, 60]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[line('orders', {label: 'Orders', dots: true})]}\n        tooltip\n      />\n      <Table\n        aria-label=\"Daily order counts\"\n        columns={columns}\n        data={data}\n        density=\"compact\"\n        idKey=\"day\"\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport {useState} from 'react';\nimport * as stylex from '@stylexjs/stylex';\nimport {CircleX, Inbox} from 'lucide-react';\nimport {Chart, ChartAxis, ChartGrid, line} from '@astryxdesign/charts';\nimport {Banner} from '@astryxdesign/core/Banner';\nimport {Button} from '@astryxdesign/core/Button';\nimport {Card} from '@astryxdesign/core/Card';\nimport {Center} from '@astryxdesign/core/Center';\nimport {EmptyState} from '@astryxdesign/core/EmptyState';\nimport {Icon} from '@astryxdesign/core/Icon';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Spinner} from '@astryxdesign/core/Spinner';\nimport {Text} from '@astryxdesign/core/Text';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\n\nexport type OrderChartState =\n  | 'Initial loading'\n  | 'No data'\n  | 'No matching results'\n  | 'Error'\n  | 'Refreshing'\n  | 'Partial data';\nconst chartHeight = 175;\nconst styles = stylex.create({\n  plotPlaceholder: {flexGrow: 1},\n  status: {position: {default: 'static', ':empty': 'absolute'}},\n});\nconst orders = [\n  {day: 'Mon', orders: 42},\n  {day: 'Tue', orders: 58},\n  {day: 'Wed', orders: 64},\n  {day: 'Thu', orders: 61},\n  {day: 'Fri', orders: 76},\n];\n\nexport default function OrderStates({\n  initialState = 'Initial loading',\n  onRetry,\n}: {initialState?: OrderChartState; onRetry?: () => void} = {}) {\n  const [state, setState] = useState(initialState);\n  const [filtered, setFiltered] = useState(true);\n  const [retrying, setRetrying] = useState(false);\n  const noResults = state === 'No matching results' && filtered;\n  const chart =\n    state === 'Refreshing' ||\n    state === 'Partial data' ||\n    (state === 'No matching results' && !filtered);\n  const partial = state === 'Partial data';\n  const title = 'Weekly orders';\n  const subtitle = noResults\n    ? 'This view covers June 1–5 for the West region.'\n    : 'This view covers June 1–5 across all regions.';\n\n  return (\n    <VStack gap={3} width=\"min(560px, calc(100vw - 80px))\">\n      <Card padding={4}>\n        <VStack gap={4} minHeight={280}>\n          {chart ? (\n            <Chart\n              title={title}\n              subtitle={subtitle}\n              data={\n                partial\n                  ? orders.map(row =>\n                      row.day === 'Wed' ? {...row, orders: null} : row,\n                    )\n                  : orders\n              }\n              xKey=\"day\"\n              yDomain={[0, 100]}\n              height={chartHeight}\n              axes={\n                <>\n                  <ChartAxis position=\"left\" />\n                  <ChartAxis position=\"bottom\" />\n                </>\n              }\n              grid={<ChartGrid horizontal />}\n              series={[line('orders', {label: 'Orders', dots: true})]}\n            />\n          ) : (\n            <div>\n              <Text type=\"body\" weight=\"semibold\" display=\"block\">\n                {title}\n              </Text>\n              <Text type=\"supporting\" display=\"block\">\n                {subtitle}\n              </Text>\n            </div>\n          )}\n          {state === 'Initial loading' && (\n            <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>\n              <Spinner\n                label=\"Loading weekly orders…\"\n                aria-label=\"Loading weekly orders\"\n              />\n            </Center>\n          )}\n          {(state === 'No data' || noResults) && (\n            <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>\n              <EmptyState\n                icon={<Icon icon={Inbox} size=\"lg\" />}\n                title={noResults ? 'No matching orders' : 'No orders to show'}\n                description={\n                  noResults\n                    ? 'No orders match the West region filter.'\n                    : 'No orders were recorded during this period.'\n                }\n                isCompact\n                actions={\n                  noResults ? (\n                    <Button\n                      label=\"Clear filters\"\n                      onClick={() => setFiltered(false)}\n                    />\n                  ) : undefined\n                }\n              />\n            </Center>\n          )}\n          {state === 'Error' && (\n            <Center minHeight={chartHeight} xstyle={styles.plotPlaceholder}>\n              <EmptyState\n                icon={<Icon icon={CircleX} size=\"lg\" color=\"error\" />}\n                title=\"Couldn’t load weekly orders\"\n                description=\"Try loading the chart again.\"\n                isCompact\n                actions={\n                  <Button\n                    label=\"Retry\"\n                    onClick={() => {\n                      setState('Initial loading');\n                      setRetrying(true);\n                      onRetry?.();\n                    }}\n                  />\n                }\n              />\n            </Center>\n          )}\n          {state === 'Refreshing' && (\n            <Banner status=\"info\" title=\"Updating · last updated 3:42 PM UTC\" />\n          )}\n          {partial && (\n            <Banner\n              status=\"warning\"\n              title=\"Wednesday’s order data is unavailable.\"\n            />\n          )}\n          <Text as=\"div\" role=\"status\" type=\"supporting\" xstyle={styles.status}>\n            {state === 'No matching results' && !filtered ? (\n              'Showing all regions.'\n            ) : retrying ? (\n              <VisuallyHidden>Loading weekly orders…</VisuallyHidden>\n            ) : (\n              ''\n            )}\n          </Text>\n        </VStack>\n      </Card>\n    </VStack>\n  );\n}",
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
          type: 'code',
          lang: 'tsx',
          label: 'Keep a selection as data updates',
          code: "'use client';\n\n/**\n * @file Shows what happens to a selection as a chart receives new data.\n * @input An optional step in a simulated stream of order counts.\n * @output A chart and a summary of what changed and whether the selection stayed.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {useState} from 'react';\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n} from '@astryxdesign/charts';\nimport {Button} from '@astryxdesign/core/Button';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\n\nconst samples = [\n  {time: '9:00', orders: 33},\n  {time: '9:05', orders: 42},\n  {time: '9:10', orders: 36},\n  {time: '9:15', orders: 47},\n  {time: '9:20', orders: 51},\n  {time: '9:25', orders: 44},\n];\n\nexport type LiveOrdersStep = 0 | 1 | 2;\n\nexport default function LiveOrders({\n  step: controlledStep,\n}: {step?: LiveOrdersStep} = {}) {\n  const [localStep, setLocalStep] = useState<LiveOrdersStep>(0);\n  const step = controlledStep ?? localStep;\n  const rows = step === 2 ? samples.slice(1) : samples.slice(0, 5);\n  const data = rows.map(row =>\n    step > 0 && row.time === '9:20' ? {...row, orders: 57} : row,\n  );\n  const selected = data.find(row => row.time === '9:00');\n  const update =\n    step === 0\n      ? '9:00 is selected: 33 orders.'\n      : step === 1\n        ? 'The 9:20 count rose from 51 to 57 orders. 9:00 is still selected.'\n        : 'A 9:25 reading arrived. 9:00 is now outside the time window, so the selection cleared.';\n\n  return (\n    <VStack gap={3} width=\"min(520px, calc(100vw - 88px))\">\n      {controlledStep === undefined && (\n        <Button\n          label={step === 2 ? 'Start over' : 'Simulate update'}\n          variant=\"ghost\"\n          size=\"sm\"\n          onClick={() =>\n            setLocalStep(current => (current === 0 ? 1 : current === 1 ? 2 : 0))\n          }\n        />\n      )}\n      <Chart\n        title=\"Recent orders\"\n        subtitle={`West · ${data[0].time}–${data[data.length - 1].time} · Simulated order counts`}\n        data={data}\n        xKey=\"time\"\n        yDomain={[0, 60]}\n        height={185}\n        margin={{left: 36, right: 20}}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" tickCount={3} />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          line('orders', {label: 'Orders', dots: true}),\n          ...(selected\n            ? [\n                referenceLine({\n                  x: selected.time,\n                  color: 'var(--color-data-neutral)',\n                }),\n              ]\n            : []),\n        ]}\n      />\n      <Text as=\"div\" role=\"status\" type=\"supporting\">\n        {update}\n      </Text>\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport * as stylex from '@stylexjs/stylex';\nimport {\n  bar,\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartLegend,\n  ChartSwatch,\n  useChartColors,\n} from '@astryxdesign/charts';\nimport {HoverCard} from '@astryxdesign/core/HoverCard';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {focusVars} from '@astryxdesign/core/theme/tokens.stylex';\n\nconst data = [\n  {day: 'Mon', name: 'Monday', online: 42, store: 30},\n  {day: 'Tue', name: 'Tuesday', online: 58, store: 34},\n  {day: 'Wed', name: 'Wednesday', online: 64, store: 41},\n];\n\nconst height = 200;\nconst margin = {top: 24, right: 24, bottom: 32, left: 48};\n\nconst styles = stylex.create({\n  plotContainer: {position: 'relative', width: '100%'},\n  dayBands: {\n    position: 'absolute',\n    left: margin.left,\n    right: margin.right,\n    bottom: margin.bottom,\n    height: height - margin.top - margin.bottom,\n    display: 'grid',\n    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',\n    // Chart draws its x-axis from left to right, including on RTL pages.\n    direction: 'ltr',\n  },\n  day: {\n    appearance: 'none',\n    borderWidth: 0,\n    padding: 0,\n    minWidth: 0,\n    backgroundColor: {\n      default: 'transparent',\n      ':hover': 'color-mix(in srgb, currentColor 8%, transparent)',\n    },\n    outlineWidth: {\n      default: 0,\n      ':focus-visible': focusVars['--focus-outline-width'],\n    },\n    outlineStyle: {\n      default: 'none',\n      ':focus-visible': focusVars['--focus-outline-style'],\n    },\n    outlineColor: focusVars['--focus-outline-color'],\n    outlineOffset: -2,\n  },\n});\n\nexport default function InspectOrders() {\n  const [onlineColor, storeColor] = useChartColors().categorical(2);\n\n  return (\n    <VStack gap={3} width=\"min(540px, calc(100vw - 80px))\">\n      <div {...stylex.props(styles.plotContainer)}>\n        <Chart\n          title=\"Orders by sales channel\"\n          subtitle=\"Sample order counts\"\n          data={data}\n          xKey=\"day\"\n          height={height}\n          margin={margin}\n          yDomain={[0, 80]}\n          grid={<ChartGrid horizontal />}\n          axes={\n            <>\n              <ChartAxis position=\"left\" />\n              <ChartAxis position=\"bottom\" />\n            </>\n          }\n          series={[\n            bar('online', {\n              group: 'channels',\n              label: 'Online',\n              color: onlineColor,\n            }),\n            bar('store', {\n              group: 'channels',\n              label: 'In-store',\n              color: storeColor,\n            }),\n          ]}\n        />\n        <div {...stylex.props(styles.dayBands)}>\n          {data.map(row => (\n            <HoverCard\n              key={row.day}\n              placement=\"above\"\n              touchTrigger=\"tap\"\n              content={\n                <VStack gap={2}>\n                  <Text weight=\"semibold\">{row.name} · Orders</Text>\n                  <HStack gap={2} vAlign=\"center\">\n                    <ChartSwatch color={onlineColor} />\n                    <Text>Online: {row.online}</Text>\n                  </HStack>\n                  <HStack gap={2} vAlign=\"center\">\n                    <ChartSwatch color={storeColor} />\n                    <Text>In-store: {row.store}</Text>\n                  </HStack>\n                </VStack>\n              }>\n              <button\n                type=\"button\"\n                aria-label={`${row.name} orders`}\n                {...stylex.props(styles.day)}\n              />\n            </HoverCard>\n          ))}\n        </div>\n      </div>\n      <ChartLegend\n        items={[\n          {label: 'Online', color: onlineColor, type: 'bar'},\n          {label: 'In-store', color: storeColor, type: 'bar'},\n        ]}\n      />\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\n/**\n * @file Demonstrates selection, filtering, drill-down, and series visibility.\n * @input Sample orders by week, day, region, and sales channel.\n * @output A chart and details for its active view.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {useId, useState} from 'react';\nimport {SlidersHorizontal} from 'lucide-react';\nimport * as stylex from '@stylexjs/stylex';\nimport {\n  bar,\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartSwatch,\n  useChartColors,\n} from '@astryxdesign/charts';\nimport {Collapsible} from '@astryxdesign/core/Collapsible';\nimport {Icon} from '@astryxdesign/core/Icon';\nimport {IconButton} from '@astryxdesign/core/IconButton';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Popover} from '@astryxdesign/core/Popover';\nimport {Selector} from '@astryxdesign/core/Selector';\nimport {Table} from '@astryxdesign/core/Table';\nimport {Text} from '@astryxdesign/core/Text';\nimport {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';\nimport {ToggleButton} from '@astryxdesign/core/ToggleButton';\nimport {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';\n\nconst weeks = ['Jun 1–7', 'Jun 8–14', 'Jun 15–21'];\nconst regions = {\n  West: [\n    [15, 21, 17, 24, 23, 27, 21],\n    [22, 18, 26, 20, 25, 29, 24],\n    [26, 28, 30, 22, 24, 31, 28],\n  ],\n  East: [\n    [11, 14, 13, 17, 16, 20, 15],\n    [15, 17, 14, 18, 16, 22, 17],\n    [18, 21, 19, 17, 22, 25, 20],\n  ],\n};\ntype Region = keyof typeof regions;\n\nconst countColumns = [\n  {key: 'period', header: 'Period'},\n  {key: 'online', header: 'Online'},\n  {key: 'store', header: 'In-store'},\n];\n\nconst styles = stylex.create({\n  legendButton: {gap: 0, paddingInline: spacingVars['--spacing-1']},\n});\n\nfunction LegendToggle({\n  label,\n  color,\n  shown,\n  onToggle,\n}: {\n  label: string;\n  color: string;\n  shown: boolean;\n  onToggle: (shown: boolean) => void;\n}) {\n  return (\n    <ToggleButton\n      label={label}\n      isPressed={shown}\n      onPressedChange={onToggle}\n      size=\"sm\"\n      icon={<ChartSwatch color={color} />}\n      xstyle={styles.legendButton}>\n      <Text type=\"supporting\" color={shown ? 'inherit' : 'disabled'}>\n        {label}\n      </Text>\n    </ToggleButton>\n  );\n}\n\nfunction sum(\n  rows: {online: number; store: number}[],\n  showOnline: boolean,\n  showStore: boolean,\n) {\n  return rows.reduce(\n    (total, row) =>\n      total + (showOnline ? row.online : 0) + (showStore ? row.store : 0),\n    0,\n  );\n}\n\ntype Lesson = 'selection' | 'filter' | 'drill' | 'legend';\n\nexport default function ExploreOrders({\n  lesson = 'selection',\n}: {lesson?: Lesson} = {}) {\n  const titleId = useId();\n  const [onlineColor, storeColor] = useChartColors().categorical(2);\n  const [region, setRegion] = useState<Region>('West');\n  const [week, setWeek] = useState<number | null>(null);\n  const [daily, setDaily] = useState(false);\n  const [showOnline, setShowOnline] = useState(true);\n  const [showStore, setShowStore] = useState(true);\n  const [announcement, setAnnouncement] = useState('');\n  const dailyRows = regions[region].map((counts, index) =>\n    counts.map((online, day) => ({\n      period: `Jun ${1 + index * 7 + day}`,\n      online,\n      store: Math.round(online * 0.65),\n    })),\n  );\n  const weeklyRows = dailyRows.map((rows, index) => ({\n    period: weeks[index],\n    online: rows.reduce((total, row) => total + row.online, 0),\n    store: rows.reduce((total, row) => total + row.store, 0),\n  }));\n  const selectedWeek = week === null ? null : weeklyRows[week];\n  const isDaily = daily && week !== null;\n  const rows = daily && week !== null ? dailyRows[week] : weeklyRows;\n  const context =\n    isDaily && selectedWeek ? `${region} · ${selectedWeek.period}` : region;\n  const title = isDaily ? 'Daily orders' : 'Weekly orders';\n  const subtitle = `${context} · Sample order counts`;\n  const isDrill = lesson === 'drill';\n  const hasFilters = lesson !== 'legend';\n  return (\n    <VStack\n      gap={3}\n      width=\"min(520px, calc(100vw - 88px))\"\n      role={hasFilters ? 'group' : undefined}\n      aria-labelledby={hasFilters ? titleId : undefined}>\n      {hasFilters && (\n        <VStack gap={1}>\n          <HStack gap={3} wrap=\"wrap\" justify=\"between\" vAlign=\"center\">\n            <Text id={titleId} type=\"body\" weight=\"semibold\" role=\"status\">\n              {title}\n            </Text>\n            <Popover\n              label=\"Chart filters\"\n              alignment=\"end\"\n              presentation=\"adaptive\"\n              width={240}\n              content={\n                <VStack gap={3}>\n                  {lesson === 'filter' ? (\n                    <Selector\n                      label=\"Region\"\n                      options={['West', 'East']}\n                      value={region}\n                      onChange={value =>\n                        setRegion(value === 'East' ? 'East' : 'West')\n                      }\n                    />\n                  ) : (\n                    <Selector\n                      label=\"Week\"\n                      placeholder=\"Select week\"\n                      options={[\n                        ...(lesson === 'selection'\n                          ? [{label: 'No week selected', value: 'none'}]\n                          : []),\n                        ...weeks.map((label, index) => ({\n                          label,\n                          value: String(index),\n                        })),\n                      ]}\n                      value={\n                        week === null\n                          ? lesson === 'selection'\n                            ? 'none'\n                            : undefined\n                          : String(week)\n                      }\n                      onChange={value => {\n                        const index = value === 'none' ? null : Number(value);\n                        setWeek(index);\n                        if (lesson === 'selection') {\n                          const choice =\n                            index === null ? null : weeklyRows[index];\n                          setAnnouncement(\n                            choice\n                              ? `${choice.period.replace('Jun ', 'June ')} had ${sum([choice], showOnline, showStore)} orders in the ${region} region. The chart still shows all three weeks.`\n                              : 'No week selected.',\n                          );\n                        }\n                      }}\n                    />\n                  )}\n                  {isDrill && (\n                    <Selector\n                      label=\"Time breakdown\"\n                      options={[\n                        {value: 'weekly', label: 'Weekly'},\n                        {\n                          value: 'daily',\n                          label: 'Daily',\n                          disabled: week === null,\n                        },\n                      ]}\n                      value={isDaily ? 'daily' : 'weekly'}\n                      onChange={value => setDaily(value === 'daily')}\n                    />\n                  )}\n                </VStack>\n              }>\n              <IconButton\n                label=\"Filters\"\n                variant=\"ghost\"\n                size=\"sm\"\n                icon={<Icon icon={SlidersHorizontal} />}\n              />\n            </Popover>\n          </HStack>\n          {lesson === 'selection' ? (\n            <Text as=\"div\" type=\"supporting\">\n              {selectedWeek\n                ? `${selectedWeek.period.replace('Jun ', 'June ')} had ${sum([selectedWeek], showOnline, showStore)} orders in the ${region} region. The chart still shows all three weeks.`\n                : `Choose a week to see its total for the ${region} region without changing the chart.`}\n            </Text>\n          ) : (\n            <Text type=\"supporting\">{subtitle}</Text>\n          )}\n        </VStack>\n      )}\n      {lesson === 'selection' && (\n        <VisuallyHidden role=\"status\">{announcement}</VisuallyHidden>\n      )}\n      <Chart\n        title={hasFilters ? undefined : title}\n        subtitle={hasFilters ? undefined : subtitle}\n        data={rows}\n        xKey=\"period\"\n        height={175}\n        margin={{left: 35, right: 12}}\n        yDomain={isDaily ? [0, 40] : [0, 200]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" tickCount={4} />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          ...(showOnline\n            ? [\n                bar('online', {\n                  label: 'Online',\n                  color: onlineColor,\n                  group: lesson === 'legend' ? 'channels' : undefined,\n                }),\n              ]\n            : []),\n          ...(showStore\n            ? [\n                bar('store', {\n                  label: 'In-store',\n                  color: storeColor,\n                  group: lesson === 'legend' ? 'channels' : undefined,\n                }),\n              ]\n            : []),\n        ]}\n        legend={lesson !== 'legend'}\n        tooltip\n      />\n      {lesson === 'legend' && (\n        <HStack\n          gap={1}\n          wrap=\"wrap\"\n          vAlign=\"center\"\n          role=\"group\"\n          aria-label=\"Sales channels\">\n          <LegendToggle\n            label=\"Online\"\n            color={onlineColor}\n            shown={showOnline}\n            onToggle={setShowOnline}\n          />\n          <LegendToggle\n            label=\"In-store\"\n            color={storeColor}\n            shown={showStore}\n            onToggle={setShowStore}\n          />\n        </HStack>\n      )}\n      {lesson !== 'selection' && (\n        <Text\n          as=\"div\"\n          type=\"supporting\"\n          role={lesson === 'legend' ? 'status' : undefined}>\n          {showOnline || showStore\n            ? `${context} · ${sum(rows, showOnline, showStore)} orders across shown channels`\n            : 'No sales channels are shown.'}\n        </Text>\n      )}\n      {(showOnline || showStore) && (\n        <Collapsible defaultIsOpen={false} trigger=\"View order counts\">\n          <Table\n            aria-label={`Order counts · ${context}`}\n            columns={countColumns.filter(\n              ({key}) =>\n                key === 'period' || (key === 'online' ? showOnline : showStore),\n            )}\n            data={rows}\n            density=\"compact\"\n            idKey=\"period\"\n          />\n        </Collapsible>\n      )}\n    </VStack>\n  );\n}",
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
          code: '\'use client\';\n\n/**\n * @file Demonstrates zoom independent of the full-week order total.\n * @input Daily order counts.\n * @output A chart with a resettable view and a full-week total.\n * @position Live example in the Layout & interactions guide.\n */\n\nimport {useId, useState} from \'react\';\nimport {ZoomIn, ZoomOut} from \'lucide-react\';\nimport {Chart, ChartAxis, ChartGrid, line} from \'@astryxdesign/charts\';\nimport {Button} from \'@astryxdesign/core/Button\';\nimport {ButtonGroup} from \'@astryxdesign/core/ButtonGroup\';\nimport {Icon} from \'@astryxdesign/core/Icon\';\nimport {IconButton} from \'@astryxdesign/core/IconButton\';\nimport {HStack, VStack} from \'@astryxdesign/core/Layout\';\nimport {Text} from \'@astryxdesign/core/Text\';\nimport {VisuallyHidden} from \'@astryxdesign/core/VisuallyHidden\';\n\nconst days = [1, 2, 3, 4, 5, 6, 7];\nconst orders = [42, 54, 47, 82, 63, 73, 78];\nconst windows: [number, number][] = [\n  [1, 7],\n  [2, 6],\n  [3, 5],\n];\nconst lastLevel = windows.length - 1;\nconst dateLabel = (day: number) => `Jun ${day}`;\n\nfunction OrderZoomControls({\n  level,\n  onChange,\n}: {\n  level: number;\n  onChange: (level: number) => void;\n}) {\n  return (\n    <ButtonGroup label="Chart zoom" size="sm">\n      <IconButton\n        label="Zoom in"\n        icon={<Icon icon={ZoomIn} />}\n        isDisabled={level === lastLevel}\n        onClick={() => onChange(level + 1)}\n      />\n      <IconButton\n        label="Zoom out"\n        icon={<Icon icon={ZoomOut} />}\n        isDisabled={level === 0}\n        onClick={() => onChange(level - 1)}\n      />\n      <Button\n        label="Reset"\n        aria-label="Reset zoom"\n        isDisabled={level === 0}\n        onClick={() => onChange(0)}\n      />\n    </ButtonGroup>\n  );\n}\n\nexport default function OrderRange() {\n  const titleId = useId();\n  const [level, setLevel] = useState(0);\n  const [hasChanged, setHasChanged] = useState(false);\n  const [start, end] = windows[level];\n  const data = days.map((day, index) => ({day, orders: orders[index]}));\n  const total = orders.reduce((sum, value) => sum + value, 0);\n  const summary = `The chart shows June ${start}–${end}, and the full week had ${total} orders.`;\n\n  return (\n    <VStack\n      gap={3}\n      width="min(520px, calc(100vw - 88px))"\n      role="group"\n      aria-labelledby={titleId}>\n      <VStack gap={1}>\n        <HStack gap={3} wrap="wrap" justify="between" vAlign="center">\n          <Text id={titleId} type="body" weight="semibold" display="block">\n            Daily orders\n          </Text>\n          <OrderZoomControls\n            level={level}\n            onChange={next => {\n              setLevel(next);\n              setHasChanged(true);\n            }}\n          />\n        </HStack>\n        <Text as="div" type="supporting">\n          {summary}\n        </Text>\n        <VisuallyHidden role="status">\n          {hasChanged ? summary : \'\'}\n        </VisuallyHidden>\n      </VStack>\n      <Chart\n        data={data}\n        xKey="day"\n        xDomain={[start, end]}\n        yDomain={[0, 100]}\n        formatXValue={value => dateLabel(Number(value))}\n        height={185}\n        margin={{left: 36, right: 24}}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position="left" tickCount={4} />\n            <ChartAxis\n              position="bottom"\n              tickCount={Math.min(4, end - start)}\n              formatTick={value => dateLabel(Number(value))}\n            />\n          </>\n        }\n        series={[line(\'orders\', {label: \'Orders\', dots: true})]}\n      />\n    </VStack>\n  );\n}',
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

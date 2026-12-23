// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-color-guidance',
  title: 'Chart color and styling guidance',
  placement: {
    parent: 'namespace:chart-styling',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description: 'Choose data colors and style charts with Astryx’s tokens.',
  keywords: ['chart themes', 'palette choice', 'chart contrast'],
  sections: [
    {
      id: 'guidelines-use-colors-across-themes',
      title: 'Use theme colors in charts',
      content: [
        {
          type: 'prose',
          text: 'Use the app’s active theme and its data colors for the current light or dark mode.',
        },
        {
          type: 'prose',
          text: 'When the theme or mode changes, keep each category and value range tied to the same color role. Keep scale stops, numeric ranges, and legend order fixed. Use the colors for the new theme or mode rather than inverting the colors or reversing the scale.',
        },
        {
          type: 'prose',
          text: 'To use colors from your theme’s palette in charts, assign them to data tokens. The palette does not make those assignments for you. See "Use your own colors" in this guide for setup. {@link namespace:references} shows Astryx Neutral values for light and dark mode. Your chart’s values can differ if the active theme overrides those data tokens.',
        },
      ],
    },
    {
      id: 'guidelines-color-sets',
      title: 'Color sets',
      content: [
        {
          type: 'prose',
          text: 'Choose the color set by what the colors show: named categories, one measure from low to high, values on either side of a midpoint, or a status.',
        },
        {
          type: 'table',
          headers: ['What you want to show', 'Use'],
          rows: [
            ['Compare categories or named series', 'Categorical'],
            ['Show one measure from low to high', 'Sequential'],
            ['Compare values above and below a midpoint', 'Diverging'],
            [
              'Show a status, such as positive, warning, or negative',
              'Semantic',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Categorical',
        },
        {
          type: 'prose',
          text: 'Use different colors to compare categories or named series. Keep each category’s assigned color when sorting or filtering the chart.',
        },
        {
          type: 'prose',
          text: '**Legend:** Show one labeled legend key per category, matching its color and shape in the chart.',
        },
        {
          type: 'prose',
          text: '**Color:** Use the categorical colors: {@link generic:chart-categorical-colors}.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Compare revenue and costs',
        },
        {
          type: 'prose',
          text: 'Astryx Charts is canary-only: these examples need `@astryxdesign/charts@canary`, a matching Core canary, and `charts.css`. **Visualization** (see {@link generic:visualization-overview}) has the setup and a stable alternative.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Compare revenue and costs',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\n\nconst data = [\n  {quarter: 'Q1', revenue: 128, costs: 82},\n  {quarter: 'Q2', revenue: 156, costs: 94},\n  {quarter: 'Q3', revenue: 143, costs: 88},\n  {quarter: 'Q4', revenue: 184, costs: 102},\n];\n\nexport default function QuarterlyRevenueAndCosts() {\n  return (\n    <Chart\n      data={data}\n      xKey=\"quarter\"\n      title=\"Quarterly revenue and costs\"\n      height={240}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"bottom\" />\n          <ChartAxis position=\"left\" />\n        </>\n      }\n      legend\n      tooltip\n      // Slots 1 and 2: --color-data-categorical-blue, --color-data-categorical-orange.\n      series={[\n        bar('revenue', {group: 'finances', label: 'Revenue'}),\n        bar('costs', {group: 'finances', label: 'Costs'}),\n      ]}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Astryx Charts assigns a color from the theme’s categorical palette to each series. Revenue and costs appear side by side on the same baseline.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Sequential',
        },
        {
          type: 'prose',
          text: 'Use one sequential ramp, not separate categorical colors, to show one measure from low to high.',
        },
        {
          type: 'prose',
          text: '**Legend:** If colors encode values that are not already labeled on the chart, use an ordered color strip for a continuous scale or stepped bands for grouped ranges. Include the unit.',
        },
        {
          type: 'prose',
          text: '**Color:** Use the sequential colors: {@link generic:chart-sequential-colors}.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            '**Use the existing stops** when the five supplied colors give you enough levels.',
            '**Need more than five stops?** Use a ramp from the active theme’s palette if it has enough stops. Otherwise, use the Astryx palette generator (see "Assign colors to numeric ranges" in this guide) to add stops. If you’re extending an existing ramp, preserve its recipe and existing colors, not just the endpoints.',
          ],
        },
        {
          type: 'heading',
          level: 5,
          text: 'Median response time by hour and weekday',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Median response time by hour and weekday',
          code: "'use client';\n\nimport {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];\nconst rows = [\n  {hour: '06:00', times: [118, 124, 121, 130, 126]},\n  {hour: '09:00', times: [212, 236, 228, 241, 205]},\n  {hour: '12:00', times: [268, 284, 296, 302, 255]},\n  {hour: '15:00', times: [244, 251, 263, 278, 232]},\n  {hour: '18:00', times: [176, 182, 190, 198, 371]},\n];\nconst data = rows.flatMap(({hour, times}) =>\n  times.map((ms, index) => ({day: days[index], hour, ms})),\n);\nconst domain: [number, number] = [100, 400];\n\nexport default function ResponseTimeHeatmap() {\n  const {token} = useTheme();\n  // One hue for one measure: lighter is faster, darker is slower.\n  const colorRange = [\n    token('--color-data-blue-1'),\n    token('--color-data-blue-2'),\n    token('--color-data-blue-3'),\n    token('--color-data-blue-4'),\n    token('--color-data-blue-5'),\n  ];\n  const [min, max] = domain;\n\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Median response time by hour and weekday\"\n        subtitle=\"Milliseconds · Weekdays, 06:00 to 18:00\"\n        data={data}\n        xKey=\"day\"\n        height={260}\n        margin={{left: 64}}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        series={[\n          heatmapGL({\n            xKey: 'day',\n            yKey: 'hour',\n            valueKey: 'ms',\n            colorRange,\n            domain,\n          }),\n        ]}\n      />\n      {/* The plot keeps its left-to-right order in every reading direction, so its scale does too. */}\n      <div dir=\"ltr\">\n        <VStack gap={1}>\n          <div\n            aria-hidden=\"true\"\n            style={{\n              height: 12,\n              background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,\n            }}\n          />\n          <HStack justify=\"between\">\n            {[min, (min + max) / 2, max].map(ms => (\n              <Text key={ms} type=\"supporting\">\n                {ms} ms\n              </Text>\n            ))}\n          </HStack>\n        </VStack>\n      </div>\n      <details>\n        <summary>Show data</summary>\n        <table>\n          <caption>\n            Median response time by hour and weekday, in milliseconds\n          </caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Hour</th>\n              {days.map(day => (\n                <th key={day} scope=\"col\">\n                  {day}\n                </th>\n              ))}\n            </tr>\n          </thead>\n          <tbody>\n            {rows.map(({hour, times}) => (\n              <tr key={hour}>\n                <th scope=\"row\">{hour}</th>\n                {times.map((ms, index) => (\n                  <td key={days[index]}>{ms}</td>\n                ))}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each cell shows the median response time for one weekday at one hour. One measure across a narrow range needs only one hue: lighter cells are faster and darker cells are slower. The legend uses the same scale, and the table shows the exact times. For a wider range that needs more distinct steps, use a multi-hue ramp, as in the next example.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Multi-hue ramp',
        },
        {
          type: 'prose',
          text: 'Use a sequence of multiple hues to show values progressing from low to high.',
        },
        {
          type: 'prose',
          text: '**Legend:** Arrange the colors from low to high. Use a continuous color strip for a smooth scale or separate bands for grouped values. Label the strip with numeric values or each band with its range, and include the unit. Don’t label the hues themselves.',
        },
        {
          type: 'prose',
          text: '**Color:** Use the yellow–orange–red multi-hue ramp in {@link generic:chart-sequential-colors}.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Online orders by day and time of day',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Online orders by day and time of day',
          code: "'use client';\n\nimport {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];\nconst rows = [\n  {window: 'Morning', orders: [24, 32, 29, 39, 52]},\n  {window: 'Afternoon', orders: [48, 57, 51, 65, 84]},\n  {window: 'Evening', orders: [31, 38, 44, 59, 96]},\n];\nconst data = rows.flatMap(({window, orders}) =>\n  orders.map((count, index) => ({day: days[index], window, count})),\n);\nconst domain: [number, number] = [0, 100];\n\nexport default function OrdersHeatmap() {\n  const {token} = useTheme();\n  // Each stop is darker than the one before it in light and dark mode.\n  const colorRange = [\n    token('--color-data-yellow-1'),\n    token('--color-data-orange-2'),\n    token('--color-data-orange-3'),\n    token('--color-data-red-4'),\n    token('--color-data-red-5'),\n  ];\n  const [min, max] = domain;\n\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Online orders by day and time of day\"\n        subtitle=\"Orders per time window · Mon–Fri · Sample counts\"\n        data={data}\n        xKey=\"day\"\n        height={230}\n        margin={{left: 92}}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        series={[\n          heatmapGL({\n            xKey: 'day',\n            yKey: 'window',\n            valueKey: 'count',\n            colorRange,\n            domain,\n          }),\n        ]}\n      />\n      {/* The plot keeps its left-to-right order in every reading direction, so its scale does too. */}\n      <div dir=\"ltr\">\n        <VStack gap={1}>\n          <div\n            aria-hidden=\"true\"\n            style={{\n              height: 12,\n              background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,\n            }}\n          />\n          <HStack justify=\"between\">\n            {[min, (min + max) / 2, max].map(count => (\n              <Text key={count} type=\"supporting\">\n                {count} orders\n              </Text>\n            ))}\n          </HStack>\n        </VStack>\n      </div>\n      <details>\n        <summary>Show data</summary>\n        <table>\n          <caption>Online orders by day and time of day</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Time of day</th>\n              {days.map(day => (\n                <th key={day} scope=\"col\">\n                  {day}\n                </th>\n              ))}\n            </tr>\n          </thead>\n          <tbody>\n            {rows.map(({window, orders}) => (\n              <tr key={window}>\n                <th scope=\"row\">{window}</th>\n                {orders.map((count, index) => (\n                  <td key={days[index]}>{count}</td>\n                ))}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each cell shows online orders for a day and time window. Pale yellow marks fewer orders, and deep red marks more. The legend uses the same scale as the heatmap, and the table shows the exact sample counts.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Diverging',
        },
        {
          type: 'prose',
          text: 'Choose two distinct color families to show values on either side of a meaningful midpoint, such as zero or a target. In a graded ramp, use stronger colors farther from the midpoint.',
        },
        {
          type: 'prose',
          text: 'Use two colors when the distinction is about direction alone, such as a share price closing above or below its opening price. Use a graded ramp when the color also needs to show how far a value is from the midpoint.',
        },
        {
          type: 'prose',
          text: '**Legend:** For a graded ramp, label both sides, the midpoint, and the unit. When colors only show direction, explain what each color means.',
        },
        {
          type: 'prose',
          text: '**Color:** When values fall above and below a meaningful midpoint, such as no change, use the diverging colors: {@link generic:chart-diverging-colors}. Give each direction its own hue, make it stronger farther from the midpoint, and keep the midpoint neutral.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Daily share prices',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Daily share prices',
          code: "'use client';\n\nimport {candlestick, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\n\n// Fictional trading days.\nconst data = [\n  {day: 'Mar 3', open: 47.24, high: 47.48, low: 46.21, close: 46.58},\n  {day: 'Mar 4', open: 46.71, high: 46.98, low: 46.16, close: 46.45},\n  {day: 'Mar 5', open: 46.43, high: 47.38, low: 46.2, close: 47.16},\n  {day: 'Mar 6', open: 47.06, high: 47.22, low: 46.83, close: 46.97},\n  {day: 'Mar 7', open: 46.97, high: 47.18, low: 46.09, close: 46.4},\n  {day: 'Mar 10', open: 46.34, high: 46.44, low: 45.74, close: 45.95},\n  {day: 'Mar 11', open: 45.97, high: 46.59, low: 45.82, close: 46.42},\n  {day: 'Mar 12', open: 46.46, high: 46.88, low: 46.31, close: 46.57},\n  {day: 'Mar 13', open: 46.63, high: 46.94, low: 46.24, close: 46.61},\n  {day: 'Mar 14', open: 46.54, high: 47.08, low: 46.36, close: 46.94},\n  {day: 'Mar 17', open: 46.92, high: 47.06, low: 46.31, close: 46.61},\n  {day: 'Mar 18', open: 46.63, high: 46.8, low: 46.04, close: 46.15},\n  {day: 'Mar 19', open: 46.18, high: 46.89, low: 45.81, close: 46.73},\n  {day: 'Mar 20', open: 46.79, high: 46.97, low: 46.41, close: 46.69},\n  {day: 'Mar 21', open: 46.82, high: 47.75, low: 46.47, close: 47.46},\n  {day: 'Mar 24', open: 47.56, high: 48.35, low: 47.45, close: 48.22},\n  {day: 'Mar 25', open: 48.33, high: 48.68, low: 47.84, close: 48.08},\n  {day: 'Mar 26', open: 50.24, high: 51.26, low: 50.09, close: 50.94},\n  {day: 'Mar 27', open: 50.99, high: 51.86, low: 50.59, close: 51.72},\n  {day: 'Mar 28', open: 51.62, high: 51.76, low: 51.26, close: 51.49},\n  {day: 'Mar 31', open: 51.44, high: 51.99, low: 51.17, close: 51.73},\n  {day: 'Apr 1', open: 51.6, high: 52.49, low: 51.41, close: 52.12},\n  {day: 'Apr 2', open: 52.02, high: 52.4, low: 51.57, close: 51.76},\n  {day: 'Apr 3', open: 51.65, high: 52.21, low: 51.45, close: 51.94},\n  {day: 'Apr 4', open: 51.82, high: 51.94, low: 51.11, close: 51.31},\n];\n\nexport default function SharePriceCandlestick() {\n  return (\n    <Chart\n      data={data}\n      xKey=\"day\"\n      title=\"Example Co. share price\"\n      subtitle=\"US dollars per share, 25 trading days from Mar 3\"\n      series={[\n        candlestick({open: 'open', high: 'high', low: 'low', close: 'close'}),\n      ]}\n      grid={<ChartGrid />}\n      axes={\n        <>\n          <ChartAxis position=\"bottom\" />\n          <ChartAxis position=\"left\" />\n        </>\n      }\n      height={360}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each candle shows the opening, closing, high, and low share price on one trading day. Astryx uses the theme’s success color when the price closes at or above its open, and its error color when it closes below.',
        },
        {
          type: 'prose',
          text: 'Candles are always filled, so give each one a visible direction mark that doesn\'t depend on color: a small ▲ above a rising candle and a ▼ below a falling one, in `--color-text-secondary`. Also name each day Up or Down in text: in the table, and in the tooltip when your renderer lets you set its content. Label the legend Up and Down. Astryx Charts doesn\'t draw direction marks or name the direction in its tooltip or its automatic table yet, so show a visible table with a Direction column next to the chart, not behind "Show data". It is a fallback for the direction mark in the plot:',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Share price table with the direction',
          code: 'type Day = {day: string; open: number; high: number; low: number; close: number};\n\n// The same rule as the candle color: at or above the open is Up.\nconst direction = (d: Day) => (d.close >= d.open ? \'Up\' : \'Down\');\n\n// A visible table next to the chart: while the renderer can\'t draw a direction\n// mark, it is the only place where the direction doesn\'t depend on color.\nexport function SharePriceData({days}: {days: Day[]}) {\n  return (\n    <table>\n      <caption>Example Co. share price (US dollars per share)</caption>\n      <thead>\n        <tr>\n          <th scope="col">Day</th>\n          <th scope="col">Direction</th>\n          <th scope="col">Open</th>\n          <th scope="col">High</th>\n          <th scope="col">Low</th>\n          <th scope="col">Close</th>\n        </tr>\n      </thead>\n      <tbody>\n        {days.map(d => (\n          <tr key={d.day}>\n            <th scope="row">{d.day}</th>\n            <td>{direction(d)}</td>\n            <td>{d.open.toFixed(2)}</td>\n            <td>{d.high.toFixed(2)}</td>\n            <td>{d.low.toFixed(2)}</td>\n            <td>{d.close.toFixed(2)}</td>\n          </tr>\n        ))}\n      </tbody>\n    </table>\n  );\n}',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Direction mark on a candle',
          code: "import {scaleBand, scaleLinear} from 'd3-scale';\n\ntype Day = {day: string; open: number; high: number; low: number; close: number};\n\n// The direction mark for one candle, in renderers where you draw the marks:\n// ▲ above a rising candle's high, ▼ below a falling candle's low. Reserve room\n// for the marks at both ends of the y range, such as\n// `scaleLinear().domain([lowest, highest]).range([height - 14, 14])`, so a mark\n// at the highest high or the lowest low stays inside the SVG.\nexport function DirectionMark({\n  d,\n  x,\n  y,\n}: {\n  d: Day;\n  x: ReturnType<typeof scaleBand<string>>;\n  y: ReturnType<typeof scaleLinear<number, number>>;\n}) {\n  const up = d.close >= d.open;\n  const cx = (x(d.day) ?? 0) + x.bandwidth() / 2;\n  return (\n    <text\n      x={cx}\n      y={up ? y(d.high) - 4 : y(d.low) + 4}\n      textAnchor=\"middle\"\n      dominantBaseline={up ? 'auto' : 'hanging'}\n      fontSize={10}\n      fill=\"var(--color-text-secondary)\"\n      aria-hidden>\n      {up ? '▲' : '▼'}\n    </text>\n  );\n}",
        },
        {
          type: 'heading',
          level: 5,
          text: 'Change in online orders from last week',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Change in online orders from last week',
          code: "'use client';\n\nimport {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];\nconst rows = [\n  {window: 'Morning', change: [-24, -12, 0, 8, 18]},\n  {window: 'Afternoon', change: [-6, 4, 14, -18, 26]},\n  {window: 'Evening', change: [10, -28, -4, 22, 30]},\n];\nconst data = rows.flatMap(({window, change}) =>\n  change.map((percent, index) => ({day: days[index], window, percent})),\n);\nconst limit = 30;\nconst domain: [number, number] = [-limit, limit];\n\nfunction formatChange(percent: number) {\n  if (percent === 0) {\n    return '0%';\n  }\n  return percent > 0 ? `+${percent}%` : `−${-percent}%`;\n}\n\nexport default function OrderChangeHeatmap() {\n  const {token} = useTheme();\n  // Cold / Warm stops: blue for fewer orders, neutral for no change, red for more.\n  const colorRange = [\n    token('--color-data-blue-5'),\n    token('--color-data-blue-4'),\n    token('--color-data-blue-3'),\n    token('--color-data-blue-2'),\n    token('--color-data-blue-1'),\n    token('--color-data-gray-1'),\n    token('--color-data-red-1'),\n    token('--color-data-red-2'),\n    token('--color-data-red-3'),\n    token('--color-data-red-4'),\n    token('--color-data-red-5'),\n  ];\n\n  return (\n    <VStack gap={3}>\n      <Chart\n        title=\"Change in online orders from last week\"\n        subtitle=\"Percent change by day and time of day\"\n        data={data}\n        xKey=\"day\"\n        height={230}\n        margin={{left: 92}}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        series={[\n          heatmapGL({\n            xKey: 'day',\n            yKey: 'window',\n            valueKey: 'percent',\n            colorRange,\n            domain,\n          }),\n        ]}\n      />\n      {/* The plot keeps its left-to-right order in every reading direction, so its scale does too. */}\n      <div dir=\"ltr\">\n        <VStack gap={1}>\n          <div\n            aria-hidden=\"true\"\n            style={{\n              height: 12,\n              background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,\n            }}\n          />\n          <HStack justify=\"between\">\n            {[-limit, 0, limit].map(percent => (\n              <Text key={percent} type=\"supporting\">\n                {formatChange(percent)}\n              </Text>\n            ))}\n          </HStack>\n        </VStack>\n      </div>\n      <details>\n        <summary>Show data</summary>\n        <table>\n          <caption>Change in online orders from last week</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Time of day</th>\n              {days.map(day => (\n                <th key={day} scope=\"col\">\n                  {day}\n                </th>\n              ))}\n            </tr>\n          </thead>\n          <tbody>\n            {rows.map(({window, change}) => (\n              <tr key={window}>\n                <th scope=\"row\">{window}</th>\n                {change.map((percent, index) => (\n                  <td key={days[index]}>{formatChange(percent)}</td>\n                ))}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each cell shows how online orders changed from last week for one day and time of day. The scale is centered on no change: blue marks fewer orders, red marks more, and the colors get stronger farther from 0%. The legend labels both ends and the midpoint, and the table shows the exact changes.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Semantic',
        },
        {
          type: 'prose',
          text: 'Use semantic colors when a color stands for a status, such as on track, at risk, or failing, not for a series or a value.',
        },
        {
          type: 'prose',
          text: '**Legend:** Give each status a visible label.',
        },
        {
          type: 'prose',
          text: '**Color:** Use the semantic colors: {@link generic:chart-semantic-colors}.',
        },
      ],
    },
    {
      id: 'guidelines-chart-styling',
      title: 'Chart styling',
      content: [
        {
          type: 'prose',
          text: 'Style every chart type’s surface, text, axes, marks, legend, tooltip, and annotations with these tokens and sizes, in any renderer.',
        },
        {
          type: 'prose',
          text: 'The examples built with Astryx Charts install its canary package and load `charts.css`, as **Visualization** (see {@link generic:visualization-overview}) explains. The Recharts example in "Style a Recharts chart with theme tokens" in this guide needs only a stable Core.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Chart styling in practice',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Chart styling in practice',
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  percent,\n  referenceLine,\n} from '@astryxdesign/charts';\n\n// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.\nconst data = [\n  {quarter: 'Q1', share: 0.117},\n  {quarter: 'Q2', share: 0.16},\n  {quarter: 'Q3', share: 0.145},\n  {quarter: 'Q4', share: 0.147},\n];\n\nexport default function ChartStyling() {\n  return (\n    <Chart\n      title=\"U.S. retail sales: percent sold online\"\n      subtitle=\"2020 · Percentage of total retail sales\"\n      data={data}\n      xKey=\"quarter\"\n      yDomain={[0, 0.2]}\n      height={235}\n      grid={<ChartGrid horizontal />}\n      axes={\n        <>\n          <ChartAxis position=\"bottom\" />\n          <ChartAxis position=\"left\" formatTick={percent} />\n        </>\n      }\n      tooltip\n      series={[\n        line('share', {\n          label: 'Percent sold online',\n          formatValue: percent,\n        }),\n        referenceLine({y: 0.12, label: 'Example target: 12%'}),\n      ]}\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'In Q2 2020, online sales reached 16% of U.S. retail sales, according to [Census Bureau data published on FRED](https://fred.stlouisfed.org/series/ECOMPCTSA). The dashed reference line marks an example target of 12%.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Chart surface',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Spacing', 'Light / Dark'],
          rows: [
            [
              'Chart card',
              'Use `--color-background-card` and round the card with `--radius-container`.',
              'Use `--spacing-4` for inner padding.',
              '{@swatch --color-background-card light} / {@swatch --color-background-card dark}',
            ],
            [
              'Chart on an existing surface',
              'Use the surrounding background and corners.',
              'Follow the surrounding layout.',
              'Surrounding background',
            ],
            [
              'Plot area',
              'Keep it square-cornered (`--radius-none`) and transparent unless it needs its own background.',
              'Plot margins depend on the renderer and the space needed for axis labels.',
              'Transparent',
            ],
            [
              'Title and description',
              'See "Typography" under "Chart styling" in this guide for text styles.',
              'Keep the title and description together. Use `--spacing-1` between them and `--spacing-4` before the plot.',
              'See Typography',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Typography',
        },
        {
          type: 'table',
          headers: ['Chart text', 'Typography', 'Color', 'Light / Dark'],
          rows: [
            [
              'Chart title',
              'Choose an Astryx `Heading` style that fits the page hierarchy. It uses `--font-family-heading` and the selected style’s size, weight, and line-height tokens.',
              '`--color-text-primary`',
              '{@swatch --color-text-primary light} / {@swatch --color-text-primary dark}',
            ],
            [
              'Exact values',
              '`--font-family-body`, `--text-body-size`, `--text-body-weight`, `--text-body-leading`',
              '`--color-text-primary`',
              '{@swatch --color-text-primary light} / {@swatch --color-text-primary dark}',
            ],
            [
              'Tick labels, legend labels, and reference line labels',
              '`--font-family-body`, `--text-supporting-size`, `--text-supporting-weight`, `--text-supporting-leading`; at a 16px root this is the 12px Astryx Charts draws for tick and legend labels',
              '`--color-text-secondary`',
              '{@swatch --color-text-secondary light} / {@swatch --color-text-secondary dark}',
            ],
            [
              'Other supporting text: subtitles, axis titles, and other annotations',
              '`--font-family-body`, `--text-body-size`, `--text-body-weight`, `--text-body-leading`',
              '`--color-text-secondary`',
              '{@swatch --color-text-secondary light} / {@swatch --color-text-secondary dark}',
            ],
            [
              'Tooltips',
              '`--font-family-body`. Title: `--text-body-size` and `--font-weight-semibold`. Series labels: `--text-supporting-size` and `--text-supporting-weight`. Values: `--text-supporting-size` and `--font-weight-semibold`, as in the labeled rows of the Astryx Charts tooltip.',
              'Title: `--color-text-primary`. Series labels and values: `--color-text-secondary`.',
              'Light: {@swatch --color-text-primary light} and {@swatch --color-text-secondary light}. Dark: {@swatch --color-text-primary dark} and {@swatch --color-text-secondary dark}.',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Axes and gridlines',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Spacing', 'Light / Dark'],
          rows: [
            [
              'Axis line and zero line',
              'A 1px (`--border-width`) line in `--color-border-emphasized`, so the axis stands out from the grid. Draw it at the bottom, or at zero when the scale crosses zero. Draw side axes only if they show ticks.',
              'Follow the chart scale.',
              '{@swatch --color-border-emphasized light} / {@swatch --color-border-emphasized dark}',
            ],
            [
              'Tick labels and axis titles',
              'Use `--color-text-secondary`. See "Typography" under "Chart styling" in this guide.',
              '`--spacing-2` between the label and axis.',
              '{@swatch --color-text-secondary light} / {@swatch --color-text-secondary dark}',
            ],
            [
              'Gridlines',
              'A 1px (`--border-width`) line in `--color-border`, so the grid stays quieter than the axis. `--color-border` is translucent: use the value with its alpha, not an opaque copy.',
              'Follow the data scale.',
              '{@swatch --color-border light} / {@swatch --color-border dark}',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Chart marks',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Size', 'Light / Dark'],
          rows: [
            [
              'Line',
              'Draw the stroke in the series color. For dots, see "Dots and value labels" in {@link generic:chart-defaults}.',
              '2px stroke',
              'Series color',
            ],
            [
              'Dots on a line',
              'Use circular dots filled with the series color.',
              '3px radius',
              'Series color',
            ],
            [
              'Hovered point',
              'Fill the dot with `--color-background-surface` and outline it in the series color.',
              '4px radius, 2px outline',
              '{@swatch --color-background-surface light} / {@swatch --color-background-surface dark}',
            ],
            [
              'Bar',
              'Fill with the series color. Use `--radius-inner` (6px in Neutral, 4px in the base theme, before the cap) on the end away from the baseline and apply the shared corner limit ("Corner radius limits" under "Chart styling" in this guide). Keep the baseline square and the bar length unchanged.',
              '`--radius-inner` corners, within the corner limit',
              'Series color',
            ],
            [
              'Area',
              'Fill with the series color at 30% opacity, or fade from 30% at the top to transparent at the baseline. Outline the top edge only in the series color.',
              '2px top edge',
              'Series color',
            ],
            [
              'Hover region on bar charts',
              'Use `--color-overlay-hover` to highlight the band without changing the series color. Round all four of its corners with `--radius-inner`, within the shared corner limit.',
              'The hovered category’s band',
              '{@swatch --color-overlay-hover light} / {@swatch --color-overlay-hover dark}',
            ],
            [
              'Crosshair on line charts',
              'Draw a vertical line using `--color-text-primary` at the hovered x value.',
              '1px (`--border-width`)',
              '{@swatch --color-text-primary light} / {@swatch --color-text-primary dark}',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Legends',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Light / Dark'],
          rows: [
            [
              'Legend labels',
              'Use `--color-text-secondary` at `--text-supporting-size`. See "Typography" under "Chart styling" in this guide.',
              '{@swatch --color-text-secondary light} / {@swatch --color-text-secondary dark}',
            ],
            [
              'Filled keys',
              "Match the series color and any non-color cue. Draw an 8 × 8 px square with fixed 2px corners, so the key stays a rounded square in every theme, never a circle. Use the same key in the legend and the tooltip. No radius token in Core fits today: `--radius-inner` is 4px in the default theme, half the key's width, which makes a circle, and `--radius-inner` through `--radius-page` scale with the theme's radius multiplier. `--radius-data-key` is the token for these corners, fixed at 2px, but Core doesn't define it yet, so use 2px until it does. Astryx Charts uses these dimensions for its filled bar keys in legends and tooltips.",
              'Series color',
            ],
            [
              'Line and point keys',
              'Match the plotted mark’s color, line, dash pattern, or point shape.',
              'Series color',
            ],
            [
              'Dimmed items',
              'While another series is highlighted, dim the key to 20% opacity and keep the label in `--color-text-secondary`, so it stays readable, as "Non-color cues" in {@link generic:chart-defaults} says.',
              '{@swatch --color-text-secondary light} / {@swatch --color-text-secondary dark}',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Spacing: `--spacing-1` between a key and its label, `--spacing-3` between legend items, and `--spacing-4` between the legend and plot.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Tooltips',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Light / Dark'],
          rows: [
            [
              'Surface',
              'Draw the tooltip on `--color-background-surface` with the `--shadow-med` shadow and `--radius-container` corners, like the tooltip in "Build a themed Recharts tooltip" under "Style a Recharts chart with theme tokens" in this guide. Open it on pointer hover and on keyboard focus, and on tap. It never takes focus.',
              '{@swatch --color-background-surface light} / {@swatch --color-background-surface dark}',
            ],
            [
              'Text',
              'Show exact values and units. Use `--color-text-primary` for the title and `--color-text-secondary` for series labels and values. See "Typography" under "Chart styling" in this guide.',
              'Light: {@swatch --color-text-primary light} and {@swatch --color-text-secondary light}. Dark: {@swatch --color-text-primary dark} and {@swatch --color-text-secondary dark}.',
            ],
            [
              'Keys',
              'Match the plotted mark’s shape, series color, and any non-color cue. Use the same keys as the legend, at the same size: filled keys are 8 × 8 px with fixed 2px corners (see "Legends" under "Chart styling" in this guide).',
              'Series color',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Spacing: `--spacing-3` for inner padding and `--spacing-2` between rows.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Annotations',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Size', 'Light / Dark'],
          rows: [
            [
              'Annotation labels',
              'Use `--color-text-secondary`. Keep reference, target, and trend line labels on the chart, at the end of their line. When a label would cover a mark, draw a `--color-background-surface` backing behind it with small padding, and check the label\'s contrast against the backing. For a vertical line or a range, also stop the dashed line short of the label. See "Typography" under "Chart styling" in this guide.',
              'Supporting text for reference line labels; body text for other annotations',
              '{@swatch --color-text-secondary light} / {@swatch --color-text-secondary dark}',
            ],
            [
              'Reference line',
              'Use a dashed line for a target, threshold, or comparison value. Default to `--color-data-neutral`, or choose another color from the active theme’s data palette. Make sure the line stands out against the chart background in light and dark mode and is distinct from the plotted series. Label it with its name and value. If it appears in a legend, match the line style.',
              '1px (`--border-width`), dashed 6px on and 3px off',
              '{@swatch --color-data-neutral light} / {@swatch --color-data-neutral dark}',
            ],
            [
              'Error bars',
              'Use `--color-text-primary`.',
              '1.5px stroke, 8px caps',
              '{@swatch --color-text-primary light} / {@swatch --color-text-primary dark}',
            ],
            [
              'Confidence band',
              'Use the series color at 15% opacity.',
              'No outline',
              'Series color',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Layer order, bottom to top: bars, reference ranges, confidence bands, reference and target lines, lines, then error bars.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Corner radius limits',
        },
        {
          type: 'prose',
          text: 'For bars, cap the radius at the smallest of `--radius-inner`, half the rendered width, and half the rendered height. On a stacked bar, use the height of the segment that carries the rounded end. Round that final bounded radius down to a whole CSS pixel, and draw the corner as a circular arc. Read the radius from the token in the chart, as the hidden probe in "Build a themed Recharts bar chart" under "Style a Recharts chart with theme tokens" in this guide does: `useTheme().token()` returns the CSS value, such as `0.375rem`, not pixels. To check the result, with a 16px root font size `--radius-inner` is 6px in Neutral and 4px in the base theme. Never round data values, bar dimensions, scales, or baselines as part of this rule. The half-size cap is a geometric ceiling, not a guarantee that the mark keeps a square shape.',
        },
      ],
    },
    {
      id: 'implementation-assign-colors-to-series',
      title: 'Assign colors to series',
      content: [
        {
          type: 'prose',
          text: 'Give each series a categorical token in the order {@link generic:tokens-data} lists them: blue, orange, purple, green, and so on.',
        },
        {
          type: 'prose',
          text: 'Apply these rules in your chart code; the renderer does not apply them for you. A series you color yourself still takes its slot, so the next series skips that token. From the eleventh series, the colors repeat from the first; report a warning when that happens.',
        },
      ],
    },
    {
      id: 'implementation-use-your-own-colors',
      title: 'Use your own colors',
      content: [
        {
          type: 'prose',
          text: 'To use a theme’s palette or brand colors in charts, assign them to the data tokens with `defineTheme()`, with separate light and dark values.',
        },
        {
          type: 'prose',
          text: 'Reading a data token uses that assignment, not the theme’s tonal palette automatically. Tokens the theme does not set keep Core’s defaults. {@link generic:author-a-theme} shows how to define a theme.',
        },
        {
          type: 'prose',
          text: 'Check custom colors against the same [contrast guidance for chart marks](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) as the supplied colors.',
        },
      ],
    },
    {
      id: 'implementation-assign-colors-to-numeric-ranges',
      title: 'Assign colors to numeric ranges',
      content: [
        {
          type: 'prose',
          text: 'Map each numeric range to one stop of a sequential ramp, and give unavailable data its own label, not a color.',
        },
        {
          type: 'code',
          label: 'Assign the blue stops to request-count ranges',
          lang: 'ts',
          code: "import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst countColors = [\n  dataVars['--color-data-blue-1'],\n  dataVars['--color-data-blue-2'],\n  dataVars['--color-data-blue-3'],\n  dataVars['--color-data-blue-4'],\n  dataVars['--color-data-blue-5'],\n];\n\nexport function requestCellColor(count: number | null): string | null {\n  if (count === null || !Number.isFinite(count) || count < 0) return null;\n  const bin =\n    count < 10 ? 0 : count < 20 ? 1 : count < 30 ? 2 : count < 40 ? 3 : 4;\n  return countColors[bin];\n}",
        },
        {
          type: 'prose',
          text: 'The example maps 0-9, 10-19, 20-29, 30-39, and 40+ requests to the five stops. A null result means unavailable data, not zero, and needs its own label. For Canvas or a configuration object, resolve the same token names with `useTheme().token()` instead of passing CSS references.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Generate additional stops',
        },
        {
          type: 'prose',
          text: 'Use `generateTonalPalette()` from the [Astryx CLI](https://github.com/meta/astryx/tree/main/packages/cli#readme) API in a Node authoring script only when additional stops are needed. Start from the selected theme’s palette-generation config, preserving its recipe, seeds, vibrancy, dark-mode settings, and anchors. The generator takes opaque 3- or 6-digit hex colors. Resolving inherited data tokens alone does not read the theme’s tonal palette.',
        },
        {
          type: 'prose',
          text: 'This helper generates paired light and dark colors using the theme’s recorded config. It retains the original generation stops so anchors and dark-mode taper settings still have their required positions, adds the requested stops, and returns both modes with the same chart stop list. Choose those chart positions once, not separately for each mode.',
        },
        {
          type: 'code',
          lang: 'js',
          code: "import {generateTonalPalette} from '@astryxdesign/cli/api';\n\nexport function generateSequentialScale({paletteConfig, familyId, stops}) {\n  if (!paletteConfig.recipe) {\n    throw new Error('Use the selected theme’s recorded recipe.');\n  }\n  if (!Array.isArray(paletteConfig.stops)) {\n    throw new Error('Keep the selected theme’s recorded stop layout.');\n  }\n  const generationStops = [...new Set([...paletteConfig.stops, ...stops])]\n    .sort((a, b) => a - b);\n  const candidate = generateTonalPalette({\n    ...paletteConfig,\n    modeStrategy: 'light-and-dark',\n    stops: generationStops,\n  });\n  const family = candidate.palette[familyId];\n  if (!family?.light || !family.dark) {\n    throw new Error('Choose a family with light and dark palettes.');\n  }\n  return {\n    stops: [...stops],\n    light: family.light,\n    dark: family.dark,\n  };\n}\n",
        },
        {
          type: 'prose',
          text: 'The generator uses 0–100 tonal positions; these are not the data-token suffixes 1–5. Keep the theme’s existing positions and anchors when adding stops. Positions 0 and 100 are reserved for black and white. If the theme was authored without this generator, an explicit generation config is needed; the helper cannot infer it from token values.',
        },
        {
          type: 'prose',
          text: 'Review generated colors on the intended chart surface; a generated candidate is not a contrast guarantee. Generate again when the theme’s palette inputs change. At runtime, select the matching light or dark result without changing the chart’s stops or value ranges. Keep the Node CLI out of browser code. To consume theme palette colors through `dataVars`, explicitly assign their light and dark values to the chart’s data tokens; a mode switch does not create that mapping automatically.',
        },
        {
          type: 'code',
          label: 'Select colors for the current mode',
          lang: 'js',
          code: "// scale contains the selected theme's paired palettes.\n// mode is the app's current 'light' or 'dark' mode.\nconst colors = scale.stops.map(stop => scale[mode][stop]);\n",
        },
      ],
    },
    {
      id: 'implementation-apply-the-same-roles-in-other-renderers',
      title: 'Apply the same roles in other renderers',
      content: [
        {
          type: 'prose',
          text: 'Use the same tokens in every renderer: CSS references for SVG and DOM, and resolved values for Canvas and Vega-Lite config.',
        },
        {
          type: 'prose',
          text: '"Style a Recharts chart with theme tokens" in this guide applies them to a complete Recharts chart and tooltip.',
        },
        {
          type: 'table',
          headers: ['Renderer', 'Apply the roles', 'On theme or mode change'],
          rows: [
            [
              'Direct D3 SVG',
              'Set `fill` on text and `stroke` on lines through `colorVars` or `dataVars`.',
              'CSS references repaint; color math still needs a concrete, parseable value.',
            ],
            [
              'Canvas',
              'Resolve text, surface, grid, and data tokens with `token()`, then paint the background and the chart.',
              'Draw the bitmap again, including labels and background.',
            ],
            [
              'Vega-Lite',
              'Resolve axis `labelColor`, `titleColor`, `domainColor`, and `gridColor`, legend `labelColor` and `titleColor`, and `background` in the config.',
              'Use the compile and view lifecycle in "Give configuration-driven renderers resolved colors" in {@link generic:data-colors-in-renderers}.',
            ],
          ],
        },
        {
          type: 'prose',
          text: "Vega-Lite tooltip fields describe the data, not the HTML tooltip surface. If your integration adds an HTML tooltip, give it the same surface and text roles. The [Vega-Lite config reference](https://vega.github.io/vega-lite/docs/config.html) owns the config keys; a wrapper's update and tooltip behavior belongs to the wrapper.",
        },
        {
          type: 'prose',
          text: "A tooltip rendered in a portal must receive the chart's theme and stylesheets: a different root does not always have the same tokens. {@link generic:data-colors-in-renderers} describes these delivery boundaries.",
        },
      ],
    },
    {
      id: 'implementation-style-a-recharts-chart-with-theme-tokens',
      title: 'Style a Recharts chart with theme tokens',
      content: [
        {
          type: 'prose',
          text: 'Apply the Chart styling tokens to a Recharts bar chart and its tooltip.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Build a themed Recharts bar chart',
        },
        {
          type: 'prose',
          text: 'This bar chart applies the tokens from "Chart styling" in this guide: secondary labels, a quiet grid under a strong axis, a dashed neutral target above rounded bars, a hover band with the same corners, and a themed tooltip. It needs React, Recharts 3.8 or later, and Astryx Core with the prebuilt `astryx.css` and your theme\'s CSS, rendered inside the active `Theme`. All three files style with inline token references, so they need no StyleX compiler. The chart is one Tab stop with the `group` role, and a status line above the plot names the quarter that pointer or keyboard inspection reaches. The target label stays on the chart at the end of its line, on a backing in the surface color, so it stays readable where it crosses a bar. It keeps its series assignment when the theme changes, and the resolved colors follow the theme.',
        },
        {
          type: 'prose',
          text: 'Some renderer props, such as a Recharts bar `radius`, take a number of pixels, while a token length such as `--radius-inner` can be in rem or another CSS unit. Let the browser lay out the length in the chart instead of converting it by hand, as "Build a themed Recharts bar chart" under "Style a Recharts chart with theme tokens" in this guide shows.',
        },
        {
          type: 'prose',
          text: 'For a dashed reference key in Recharts, use a `Curve` with the same stroke and dash pattern as the reference line.',
        },
        {
          type: 'code',
          label: 'RevenueChart.tsx: a themed Recharts bar chart',
          lang: 'tsx',
          code: "'use client';\n\nimport {useLayoutEffect, useRef, useState} from 'react';\nimport {\n  Bar,\n  BarChart,\n  CartesianGrid,\n  ReferenceLine,\n  ResponsiveContainer,\n  Rectangle,\n  type RectangleProps,\n  Tooltip,\n  XAxis,\n  YAxis,\n  useActiveTooltipLabel,\n} from 'recharts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {\n  colorVars,\n  radiusVars,\n  spacingVars,\n  typographyVars,\n  typeScaleVars,\n} from '@astryxdesign/core/theme/tokens.stylex';\nimport {RevenueTooltip} from './RevenueTooltip';\n\nfunction boundedChartRadius(radius: number, width: number, height: number) {\n  if (![radius, width, height].every(Number.isFinite)) return 0;\n  return Math.floor(Math.max(0, Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2)));\n}\n\ntype Quarter = {quarter: string; revenue: number};\n\nconst series = dataVars['--color-data-categorical-blue'];\nconst statusHeight = 24;\n// The status line uses body text. Tick and reference line labels use the\n// smaller supporting size.\nconst annotation = {\n  fill: colorVars['--color-text-secondary'],\n  fontFamily: typographyVars['--font-family-body'],\n  fontSize: typeScaleVars['--text-body-size'],\n};\nconst tick = {...annotation, fontSize: typeScaleVars['--text-supporting-size']};\n\n// The target label stays on the chart at the end of its line. Where it crosses\n// a bar, its backing in the surface color keeps it readable.\nfunction TargetLabel({viewBox, value}: {viewBox?: {x?: number; y?: number; width?: number}; value?: string}) {\n  const width = 120;\n  const height = 20;\n  return (\n    <foreignObject\n      x={(viewBox?.x ?? 0) + (viewBox?.width ?? 0) - width}\n      y={(viewBox?.y ?? 0) - height - 2}\n      width={width}\n      height={height}\n      pointerEvents=\"none\">\n      <div style={{display: 'flex', justifyContent: 'flex-end'}}>\n        <span\n          style={{\n            color: colorVars['--color-text-secondary'],\n            fontFamily: typographyVars['--font-family-body'],\n            fontSize: typeScaleVars['--text-supporting-size'],\n            lineHeight: `${height}px`,\n            padding: `0 ${spacingVars['--spacing-1']}`,\n            borderRadius: 2,\n            background: colorVars['--color-background-surface'],\n          }}>\n          {value}\n        </span>\n      </div>\n    </foreignObject>\n  );\n}\n\n// A status line above the plot, across the full chart width, that names the\n// inspected quarter. It stays mounted, so a screen reader hears each change\n// once, politely.\nfunction InspectedQuarter({data}: {data: Quarter[]}) {\n  const label = useActiveTooltipLabel();\n  const row = data.find(d => d.quarter === label);\n  return (\n    <foreignObject x={0} y={0} width=\"100%\" height={statusHeight}>\n      <p role=\"status\" style={{margin: 0, ...annotation, color: colorVars['--color-text-primary']}}>\n        {row ? `${row.quarter}: revenue ${row.revenue} thousand dollars` : ''}\n      </p>\n    </foreignObject>\n  );\n}\n\n// The hover band takes the same corner as the bars, within the same limit.\nfunction HoverBand({corner = 0, ...props}: RectangleProps & {corner?: number}) {\n  const r = boundedChartRadius(corner, Number(props.width ?? 0), Number(props.height ?? 0));\n  return <Rectangle {...props} fill={colorVars['--color-overlay-hover']} stroke=\"none\" radius={r} />;\n}\n\nexport function RevenueChart({data}: {data: Quarter[]}) {\n  const probe = useRef<HTMLSpanElement>(null);\n  const [radius, setRadius] = useState(0);\n  // Synchronizes with the browser's layout through a ResizeObserver: the probe\n  // is as wide as --radius-inner, so a theme, mode, or font-size change\n  // resizes it.\n  useLayoutEffect(() => {\n    const observer = new ResizeObserver(([entry]) =>\n      setRadius(entry.contentRect.width),\n    );\n    observer.observe(probe.current!);\n    return () => observer.disconnect();\n  }, []);\n  const roundedBar = (props: RectangleProps) => {\n    const r = boundedChartRadius(radius, Number(props.width ?? 0), Number(props.height ?? 0));\n    return <Rectangle {...props} radius={[r, r, 0, 0]} />;\n  };\n  return (\n    <div style={{position: 'relative', height: 280}}>\n      <span\n        ref={probe}\n        aria-hidden\n        style={{\n          position: 'absolute',\n          visibility: 'hidden',\n          width: radiusVars['--radius-inner'],\n        }}\n      />\n      <ResponsiveContainer>\n        <BarChart\n          data={data}\n          accessibilityLayer\n          role=\"group\"\n          margin={{top: statusHeight + 8, right: 16, bottom: 0, left: 0}}\n          title=\"Quarterly revenue\"\n          desc=\"Revenue by quarter in thousands of dollars\">\n          <CartesianGrid\n            stroke={colorVars['--color-border']}\n            vertical={false}\n          />\n          <ReferenceLine\n            y={150}\n            stroke={dataVars['--color-data-neutral']}\n            strokeWidth={1}\n            strokeDasharray=\"6 3\"\n            label={<TargetLabel value=\"Target 150\" />}\n          />\n          <XAxis\n            dataKey=\"quarter\"\n            tick={tick}\n            tickLine={false}\n            axisLine={{stroke: colorVars['--color-border-emphasized']}}\n          />\n          <YAxis tick={tick} tickLine={false} axisLine={false} />\n          <Tooltip\n            isAnimationActive={false}\n            cursor={<HoverBand corner={radius} />}\n            content={RevenueTooltip}\n          />\n          <Bar\n            dataKey=\"revenue\"\n            fill={series}\n            shape={roundedBar}\n            isAnimationActive={false}\n          />\n          <InspectedQuarter data={data} />\n        </BarChart>\n      </ResponsiveContainer>\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The figure below applies the title and value text roles. See "Data content" in {@link generic:layout-and-interactions-about} for summaries and exact-value alternatives.',
        },
        {
          type: 'code',
          label:
            'RevenueFigure.tsx: the chart with its title, summary, and values',
          lang: 'tsx',
          code: "import {Heading, Text} from '@astryxdesign/core';\nimport {VStack} from '@astryxdesign/core/VStack';\nimport {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';\nimport {RevenueChart} from './RevenueChart';\n\nconst quarters = [\n  {quarter: 'Q1', revenue: 128},\n  {quarter: 'Q2', revenue: 156},\n  {quarter: 'Q3', revenue: 143},\n  {quarter: 'Q4', revenue: 184},\n];\n\nexport function RevenueFigure() {\n  return (\n    <figure\n      style={{\n        margin: 0,\n        padding: spacingVars['--spacing-4'],\n        background: colorVars['--color-background-card'],\n      }}>\n      <figcaption style={{marginBottom: spacingVars['--spacing-4']}}>\n        <VStack gap={1}>\n          <Heading level={3}>\n            Quarterly revenue ($ thousands)\n          </Heading>\n          <Text color=\"secondary\">\n            Revenue is highest in Q4 at 184. The target is 150.\n          </Text>\n        </VStack>\n      </figcaption>\n      <RevenueChart data={quarters} />\n      <table>\n        <caption>Revenue ($ thousands); target 150 in each quarter</caption>\n        <thead>\n          <tr>\n            <th scope=\"col\">Quarter</th>\n            <th scope=\"col\">Revenue ($ thousands)</th>\n          </tr>\n        </thead>\n        <tbody>\n          {quarters.map(row => (\n            <tr key={row.quarter}>\n              <th scope=\"row\">{row.quarter}</th>\n              <td>{row.revenue}</td>\n            </tr>\n          ))}\n        </tbody>\n      </table>\n    </figure>\n  );\n}",
        },
        {
          type: 'heading',
          level: 4,
          text: 'Build a themed Recharts tooltip',
        },
        {
          type: 'prose',
          text: "Pass a component as the [Recharts Tooltip](https://recharts.github.io/en-US/api/Tooltip/) `content` to give the tooltip Astryx's surface, type, and spacing. Give a `div` the surface, border, container radius, and shadow tokens as inline styles, and use `Text` for the text roles and `VStack` for the gap between rows. Inline styles work with the prebuilt CSS; an `xstyle` with `stylex.create` needs your app's StyleX compiler.",
        },
        {
          type: 'prose',
          text: 'When rendering chart labels with Astryx `Text`, set `--color-text-secondary` explicitly where needed: `type="label"` defaults to primary text, while `type="supporting"` defaults to secondary. Use primary text for titles and for exact values outside the tooltip.',
        },
        {
          type: 'code',
          label:
            'RevenueTooltip.tsx: a tooltip card with a title, label, and value',
          lang: 'tsx',
          code: "import type {TooltipContentProps} from 'recharts';\nimport {HStack, Text, VStack} from '@astryxdesign/core';\nimport {\n  colorVars,\n  radiusVars,\n  shadowVars,\n  spacingVars,\n} from '@astryxdesign/core/theme/tokens.stylex';\n\n// Inline token references, so the tooltip works with prebuilt Astryx CSS and\n// needs no StyleX compiler.\nconst surface = {\n  padding: spacingVars['--spacing-3'],\n  backgroundColor: colorVars['--color-background-surface'],\n  border: `1px solid ${colorVars['--color-border']}`,\n  borderRadius: radiusVars['--radius-container'],\n  boxShadow: shadowVars['--shadow-med'],\n};\n\nexport function RevenueTooltip({active, payload, label}: TooltipContentProps) {\n  if (!active || !payload?.length) return null;\n  return (\n    <div style={surface}>\n      <VStack gap={2}>\n        <Text weight=\"semibold\">{String(label)}</Text>\n        <HStack gap={4} hAlign=\"between\">\n          <Text type=\"supporting\">Revenue ($ thousands)</Text>\n          <Text type=\"supporting\" weight=\"semibold\" hasTabularNumbers>\n            {String(payload[0].value)}\n          </Text>\n        </HStack>\n      </VStack>\n    </div>\n  );\n}",
        },
        {
          type: 'heading',
          level: 4,
          text: 'Check the Recharts props that need care',
        },
        {
          type: 'prose',
          text: 'A few Recharts props need a value that a token cannot give directly, or have a default outside the theme.',
        },
        {
          type: 'table',
          headers: ['Prop', 'What to do'],
          rows: [
            [
              'Bar `radius`',
              'It takes a number of pixels, and `--radius-inner` is a CSS length. Resolve the token as the hidden probe does, cap it at half the rendered width or height, then round the final radius down to a whole CSS pixel. Keep the baseline square and leave data values and bar dimensions unchanged.',
            ],
            [
              'Tooltip `cursor`',
              "Recharts outlines the hover region in a fixed gray by default. Set `stroke: 'none'` next to the `--color-overlay-hover` fill.",
            ],
            [
              'ReferenceLine `label`',
              'Keep the label at the end of the line. Where it would cover a bar, render it through `content` with a `--color-background-surface` backing, as the `TargetLabel` in the example above does, instead of moving it off the line.',
            ],
            [
              'ReferenceLine layer',
              'By default, Recharts 3 draws reference lines above bars, whatever their order in the JSX, which matches the layer order ("Annotations" under "Chart styling" in this guide). A `zIndex` prop changes this.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'The [Recharts XAxis](https://recharts.github.io/en-US/api/XAxis/), [CartesianGrid](https://recharts.github.io/en-US/api/CartesianGrid/), [ReferenceLine](https://recharts.github.io/en-US/api/ReferenceLine/), and [Bar](https://recharts.github.io/en-US/api/Bar/) APIs own these props. {@link generic:data-colors-in-renderers} covers how data colors reach Recharts.',
        },
      ],
    },
  ],
};

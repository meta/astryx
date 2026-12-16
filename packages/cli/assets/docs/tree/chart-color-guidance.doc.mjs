// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-color-guidance',
  title: 'Chart color and styling guidance',
  placement: {
    parent: 'namespace:foundations',
    slot: 'guides',
    order: 20,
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
          text: 'To use colors from your theme’s palette in charts, assign them to data tokens. The palette does not make those assignments for you. See Use your own colors, in this guide, for setup. {@link namespace:references} shows Astryx Neutral values for light and dark mode. Your chart’s values can differ if the active theme overrides those data tokens.',
        },
      ],
    },
    {
      id: 'guidelines-color-sets',
      title: 'Color sets',
      content: [
        {
          type: 'table',
          headers: ['What you want to show', 'Use'],
          rows: [
            ['Compare categories or named series', 'Categorical'],
            ['Show one measure from low to high', 'Sequential'],
            ['Compare values above and below a midpoint', 'Diverging'],
            ['Show values across a table or grid', 'Heatmap'],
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
          type: 'code',
          lang: 'tsx',
          label: 'Compare revenue and costs',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Heading} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {quarter: 'Q1', revenue: 128, costs: 82},\n  {quarter: 'Q2', revenue: 156, costs: 94},\n  {quarter: 'Q3', revenue: 143, costs: 88},\n  {quarter: 'Q4', revenue: 184, costs: 102},\n];\n\nexport default function FoundationsRevenueExample() {\n  return (\n    <VStack gap={3} width=\"min(400px, calc(100vw - 64px))\">\n      <Heading level={3}>Quarterly revenue and costs</Heading>\n      <Chart\n        data={data}\n        xKey=\"quarter\"\n        aria-label=\"Quarterly revenue and costs\"\n        height={240}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        legend\n        series={[\n          bar('revenue', {\n            group: 'quarterly-finances',\n            label: 'Revenue',\n            color: dataVars['--color-data-categorical-blue'],\n          }),\n          bar('costs', {\n            group: 'quarterly-finances',\n            label: 'Costs',\n            color: dataVars['--color-data-categorical-pink'],\n          }),\n        ]}\n      />\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Use different colors to tell the series apart. Here, blue shows revenue and pink shows costs, side by side on the same baseline.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Sequential',
        },
        {
          type: 'prose',
          text: 'Use one sequential ramp, not separate categorical colors, to show one measure from low to high, such as age groups ordered from youngest to oldest.',
        },
        {
          type: 'prose',
          text: '**Legend:** Use an ordered color strip for a continuous scale, or stepped bands for grouped ranges. Label values or ranges and the unit.',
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
            '**Need more than five stops?** Use a ramp from the active theme’s palette if it has enough stops. Otherwise, use the Astryx palette generator (see Assign colors to numeric ranges, in this guide) to add stops. If you’re extending an existing ramp, preserve its recipe and existing colors, not just the endpoints.',
          ],
        },
        {
          type: 'heading',
          level: 5,
          text: 'Sequential colors by age',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Sequential colors by age',
          code: "'use client';\n\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Heading, Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {\n  Bar,\n  BarChart,\n  Rectangle,\n  ResponsiveContainer,\n  XAxis,\n  YAxis,\n} from 'recharts';\n\n// The percentages are illustrative sample data.\nconst ageGroups = [\n  {range: '18–24', percent: 5, color: dataVars['--color-data-blue-1']},\n  {range: '25–34', percent: 21, color: dataVars['--color-data-blue-2']},\n  {range: '35–44', percent: 48, color: dataVars['--color-data-blue-3']},\n  {range: '45–54', percent: 21, color: dataVars['--color-data-blue-4']},\n  {range: '55–64', percent: 5, color: dataVars['--color-data-blue-5']},\n];\n\nconst data = [\n  {\n    group: 'People by age group',\n    ...Object.fromEntries(\n      ageGroups.map(({range, percent}) => [range, percent]),\n    ),\n  },\n];\n\nexport default function AgeDistribution() {\n  return (\n    <VStack gap={3} width=\"min(640px, calc(100vw - 72px))\">\n      <Heading level={3}>People by age group</Heading>\n      <div aria-hidden=\"true\" style={{width: '100%', minWidth: 0}}>\n        <ResponsiveContainer width=\"100%\" height={40}>\n          <BarChart\n            data={data}\n            layout=\"vertical\"\n            margin={{top: 0, right: 0, bottom: 0, left: 0}}\n            accessibilityLayer={false}>\n            <XAxis type=\"number\" domain={[0, 100]} hide />\n            <YAxis type=\"category\" dataKey=\"group\" hide />\n            {ageGroups.map(({range, color}, index) => {\n              const first = index === 0;\n              const last = index === ageGroups.length - 1;\n              return (\n                <Bar\n                  key={range}\n                  dataKey={range}\n                  stackId=\"ages\"\n                  fill={color}\n                  barSize={40}\n                  isAnimationActive={false}\n                  shape={({x = 0, y = 0, width = 0, height = 0}) => (\n                    <Rectangle\n                      x={x + (first ? 0 : 1)}\n                      y={y}\n                      width={Math.max(0, width - (first || last ? 1 : 2))}\n                      height={height}\n                      fill={color}\n                      radius={first ? [6, 0, 0, 6] : last ? [0, 6, 6, 0] : 0}\n                    />\n                  )}\n                />\n              );\n            })}\n          </BarChart>\n        </ResponsiveContainer>\n      </div>\n      <ul\n        aria-label=\"Approximate percentages by age group\"\n        style={{\n          display: 'flex',\n          flexWrap: 'wrap',\n          gap: '8px 16px',\n          listStyle: 'none',\n          margin: 0,\n          padding: 0,\n        }}>\n        {ageGroups.map(({range, percent, color}) => (\n          <li key={range}>\n            <HStack gap={1} vAlign=\"center\">\n              <span\n                aria-hidden=\"true\"\n                style={{width: 12, height: 12, backgroundColor: color}}\n              />\n              <Text type=\"supporting\">\n                {range} · {percent}%\n              </Text>\n            </HStack>\n          </li>\n        ))}\n      </ul>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Wider segments represent more people. Darker blue marks older age groups. The percentages are approximate.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Multi-hue ramps',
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
          text: 'Store sales by state',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Store sales by state',
          code: "'use client';\n\nimport * as stylex from '@stylexjs/stylex';\nimport {useCallback, useState} from 'react';\nimport {Layer, Surface} from 'recharts';\nimport {ChartLegend} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {Heading, Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {colorVars, focusVars} from '@astryxdesign/core/theme/tokens.stylex';\n\n// Serve the companion U.S. Atlas geometry at this URL in your app.\n// The Styling guide links to the exact JSON file with its attribution.\nconst boundaryPath = '/images/styling-us-states.json';\ntype StateBoundary = {id: string; name: string; d: string};\n\n// Illustrative average weekly sales per store, keyed by state FIPS code.\nconst weeklySales = {\n  '01': 12_500,\n  '02': 12_000,\n  '04': 20_000,\n  '05': 11_500,\n  '06': 28_400,\n  '08': 22_500,\n  '09': 21_100,\n  '10': 15_500,\n  '12': 23_100,\n  '13': 20_400,\n  '15': 17_300,\n  '16': 8_400,\n  '17': 19_900,\n  '18': 14_400,\n  '19': 9_800,\n  '20': 13_800,\n  '21': 12_400,\n  '22': 13_000,\n  '24': 18_600,\n  '25': 26_100,\n  '26': 21_000,\n  '27': 17_800,\n  '28': 8_900,\n  '29': 15_800,\n  '30': 8_500,\n  '31': 10_200,\n  '32': 24_600,\n  '33': 12_700,\n  '34': 26_400,\n  '35': 9_600,\n  '36': 27_600,\n  '37': 22_200,\n  '39': 18_700,\n  '40': 14_400,\n  '41': 18_800,\n  '42': 21_800,\n  '44': 16_700,\n  '45': 16_700,\n  '47': 19_000,\n  '48': 27_200,\n  '49': 16_000,\n  '51': 24_700,\n  '53': 26_000,\n  '54': 9_400,\n  '55': 18_100,\n};\n\nconst ranges = [\n  {upper: 10000, label: 'Under $10k', color: dataVars['--color-data-yellow-1']},\n  {\n    upper: 12500,\n    label: '$10k to <$12.5k',\n    color: dataVars['--color-data-yellow-2'],\n  },\n  {\n    upper: 15000,\n    label: '$12.5k to <$15k',\n    color: dataVars['--color-data-orange-2'],\n  },\n  {\n    upper: 17500,\n    label: '$15k to <$17.5k',\n    color: dataVars['--color-data-orange-3'],\n  },\n  {\n    upper: 20000,\n    label: '$17.5k to <$20k',\n    color: dataVars['--color-data-categorical-orange'],\n  },\n  {\n    upper: 22500,\n    label: '$20k to <$22.5k',\n    color: dataVars['--color-data-orange-4'],\n  },\n  {\n    upper: 25000,\n    label: '$22.5k to <$25k',\n    color: dataVars['--color-data-red-4'],\n  },\n  {\n    upper: Infinity,\n    label: '$25k or more',\n    color: dataVars['--color-data-red-5'],\n  },\n] as const;\nconst noData = {label: 'No data', color: dataVars['--color-data-neutral']};\nconst dollars = new Intl.NumberFormat('en-US', {\n  style: 'currency',\n  currency: 'USD',\n  maximumFractionDigits: 0,\n});\nconst styles = stylex.create({\n  map: {display: 'block', maxWidth: '100%', height: 'auto'},\n  state: {\n    cursor: 'pointer',\n    outlineStyle: 'none',\n    strokeWidth: {default: 0.75, ':focus-visible': 2, ':hover': 2},\n    stroke: {\n      default: colorVars['--color-text-secondary'],\n      ':focus-visible': focusVars['--focus-outline-color'],\n    },\n  },\n});\n\nexport default function StoreSalesMap() {\n  const [states, setStates] = useState<StateBoundary[]>([]);\n  const [failed, setFailed] = useState(false);\n  const [active, setActive] = useState<string | null>(null);\n\n  // Load the public geometry when this map mounts, including in Playground.\n  const loadBoundaries = useCallback((element: HTMLDivElement | null) => {\n    if (element === null) {\n      return;\n    }\n    const abort = new AbortController();\n    void fetch(boundaryPath, {signal: abort.signal, credentials: 'omit'})\n      .then(response => {\n        if (!response.ok) {\n          throw new Error('State boundaries unavailable');\n        }\n        return response.json() as Promise<{states: StateBoundary[]}>;\n      })\n      .then(({states: boundaries}) => {\n        if (!abort.signal.aborted) {\n          setStates(boundaries);\n        }\n      })\n      .catch(() => {\n        if (!abort.signal.aborted) {\n          setFailed(true);\n        }\n      });\n    return () => abort.abort();\n  }, []);\n\n  return (\n    <VStack gap={3} width=\"min(640px, calc(100vw - 72px))\">\n      <Heading level={3}>Average weekly sales per store by state</Heading>\n      <div ref={loadBoundaries}>\n        {failed ? (\n          <Text color=\"secondary\">\n            The map could not load its state boundaries.\n          </Text>\n        ) : states.length === 0 ? (\n          <Text color=\"secondary\">Loading state boundaries…</Text>\n        ) : (\n          <Surface\n            width=\"100%\"\n            height={320}\n            viewBox={{x: 0, y: 0, width: 640, height: 320}}\n            role=\"group\"\n            aria-label=\"Average weekly sales per store by state\"\n            {...stylex.props(styles.map)}>\n            <Layer>\n              {states.map(({id, name, d}) => {\n                const amount: number | undefined =\n                  weeklySales[id as keyof typeof weeklySales];\n                const range =\n                  amount === undefined\n                    ? noData\n                    : (ranges.find(({upper}) => amount < upper) ?? noData);\n                const label = `${name}: ${amount === undefined ? 'No data' : dollars.format(amount)}`;\n                return (\n                  <path\n                    key={id}\n                    d={d}\n                    fill={range.color}\n                    aria-label={label}\n                    role=\"button\"\n                    tabIndex={0}\n                    onPointerEnter={() => setActive(label)}\n                    onFocus={() => setActive(label)}\n                    onClick={() => setActive(label)}\n                    onKeyDown={event => {\n                      if (event.key === 'Enter' || event.key === ' ') {\n                        event.preventDefault();\n                        setActive(label);\n                      }\n                    }}\n                    {...stylex.props(styles.state)}>\n                    <title>{label}</title>\n                  </path>\n                );\n              })}\n            </Layer>\n          </Surface>\n        )}\n      </div>\n      <ChartLegend\n        items={[...ranges, noData].map(({label, color}) => ({\n          label,\n          color,\n          type: 'bar',\n        }))}\n      />\n      <Text type=\"supporting\" color=\"secondary\">\n        {active ?? 'Choose a state to see its average weekly sales.'}\n      </Text>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each state’s color shows fictional average weekly sales per store, not total sales across the state. Colors run from pale yellow for lower sales through orange to deep red for higher sales. Gray means no data. The map uses state boundaries from [U.S. Atlas](https://github.com/topojson/us-atlas). To run the copied example, [download the projected state boundaries](https://raw.githubusercontent.com/meta/astryx/68f8f638bff0e6249844c860714127a3f25df858/apps/docsite/public/images/styling-us-states.json) and serve the file at `/images/styling-us-states.json` in your app. In Next.js, save it as `public/images/styling-us-states.json`.',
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
          text: 'Use red and green when they reinforce a meaningful distinction, such as over and under budget. Show that distinction through position or labels as well as color. The meaning of the outcome matters more than the sign: a positive budget variance can mean overspending.',
        },
        {
          type: 'prose',
          text: '**Legend:** Show both color directions in one ordered legend. Label the midpoint, both sides, and the unit.',
        },
        {
          type: 'prose',
          text: '**Color:** Use the diverging colors: {@link generic:chart-diverging-colors}.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Compare temperatures with the historical average',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Compare temperatures with the historical average',
          code: "'use client';\n\nimport {\n  bar,\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartLegend,\n  referenceLine,\n} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\n// NOAA Climate at a Glance: contiguous U.S. February departures from 1901–2000.\nconst data = [\n  {year: '2019', departure: -1.98},\n  {year: '2020', departure: 2.34},\n  {year: '2021', departure: -3.21},\n  {year: '2022', departure: -0.16},\n  {year: '2023', departure: 2.52},\n  {year: '2024', departure: 6.96},\n  {year: '2025', departure: 0.9},\n];\n\nconst cooler = dataVars['--color-data-categorical-blue'];\nconst warmer = dataVars['--color-data-categorical-red'];\nconst neutral = dataVars['--color-data-neutral'];\n\nfunction formatDeparture(value: number, decimals = 0) {\n  const sign = value < 0 ? '−' : value > 0 ? '+' : '';\n  return `${sign}${Math.abs(value).toFixed(decimals)}°F`;\n}\n\nexport default function DivergingTarget() {\n  return (\n    <VStack gap={3} width=\"min(640px, calc(100vw - 72px))\">\n      <Chart\n        title=\"February temperatures in the contiguous U.S.\"\n        subtitle=\"Change from the 1901–2000 February average of 33.82°F\"\n        data={data}\n        xKey=\"year\"\n        height={240}\n        yDomain={[-8, 8]}\n        margin={{left: 94, right: 16}}\n        grid={<ChartGrid />}\n        axes={\n          <>\n            <ChartAxis\n              position=\"left\"\n              formatTick={value =>\n                value === 0 ? '33.82°F avg.' : formatDeparture(Number(value))\n              }\n            />\n            <ChartAxis position=\"bottom\" showAxisLine={false} />\n          </>\n        }\n        tooltip\n        series={[\n          bar('departure', {\n            label: 'Difference from average',\n            color: datum => (Number(datum.departure) < 0 ? cooler : warmer),\n            formatValue: value => formatDeparture(Number(value), 2),\n          }),\n          referenceLine({y: 0, color: neutral}),\n        ]}\n      />\n      <ChartLegend\n        items={[\n          {label: 'Cooler than average', color: cooler, type: 'bar'},\n          {label: 'Warmer than average', color: warmer, type: 'bar'},\n        ]}\n      />\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The dashed line marks the 1901–2000 February average of 33.82°F. Blue bars show cooler Februaries and red bars show warmer ones. Source: [NOAA Climate at a Glance](https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/national/time-series/110/tavg/1/2/2019-2025?base_prd=true&begbaseyear=1901&endbaseyear=2000).',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Heatmap',
        },
        {
          type: 'prose',
          text: 'Use a heatmap to show how values vary across a table or grid.',
        },
        {
          type: 'prose',
          text: '**Color:** For values that run from low to high, use one ordered ramp. For values above and below a meaningful midpoint, such as zero or a target, use a different hue on each side and a neutral color at the midpoint. Choose the value ranges you need, then use an existing theme ramp or the Astryx palette generator (see Assign colors to numeric ranges, in this guide) if you need more stops.',
        },
        {
          type: 'prose',
          text: '**Legend:** Show one key for the scale, not one per cell. Label the ranges and unit, and make sure the legend uses the same colors and boundaries as the grid.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Heading, Text} from '@astryxdesign/core/Text';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];\nconst rows = [\n  {window: 'Morning', orders: [24, 32, 29, 39, 52]},\n  {window: 'Afternoon', orders: [48, 57, 51, 65, 84]},\n  {window: 'Evening', orders: [31, 38, 44, 59, 96]},\n];\nconst data = rows.flatMap(({window, orders}) =>\n  orders.map((count, index) => ({day: days[index], window, count})),\n);\nconst domain: [number, number] = [0, 100];\n\nexport default function OrdersHeatmap() {\n  const {token} = useTheme();\n  const colorRange = [\n    token('--color-data-blue-1'),\n    token('--color-data-blue-2'),\n    token('--color-data-blue-3'),\n    token('--color-data-blue-4'),\n    token('--color-data-blue-5'),\n  ];\n\n  return (\n    <VStack gap={3} width=\"min(560px, calc(100vw - 72px))\">\n      <Heading level={3}>Online orders by day and time of day</Heading>\n      <Chart\n        aria-label=\"Online orders by day and time of day\"\n        data={data}\n        xKey=\"day\"\n        height={230}\n        margin={{left: 92}}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        series={[\n          heatmapGL({\n            xKey: 'day',\n            yKey: 'window',\n            valueKey: 'count',\n            colorRange,\n            domain,\n          }),\n        ]}\n      />\n      <VStack gap={1}>\n        <div\n          aria-hidden=\"true\"\n          style={{\n            height: 12,\n            background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`,\n          }}\n        />\n        <HStack justify=\"between\">\n          <Text type=\"supporting\">0 orders</Text>\n          <Text type=\"supporting\">50 orders</Text>\n          <Text type=\"supporting\">100 orders</Text>\n        </HStack>\n      </VStack>\n      <details>\n        <summary>View exact order counts</summary>\n        <table>\n          <caption>Sample online orders by day and time of day</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Time of day</th>\n              {days.map(day => (\n                <th key={day} scope=\"col\">\n                  {day}\n                </th>\n              ))}\n            </tr>\n          </thead>\n          <tbody>\n            {rows.map(({window, orders}) => (\n              <tr key={window}>\n                <th scope=\"row\">{window}</th>\n                {orders.map((count, index) => (\n                  <td key={days[index]}>{count}</td>\n                ))}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each cell shows the number of online orders in a time window. Darker blue means more orders. The legend and the heatmap share the same scale, and the table lists the exact sample counts.',
        },
      ],
    },
    {
      id: 'guidelines-chart-styling',
      title: 'Chart styling',
      content: [
        {
          type: 'prose',
          text: 'Apply these shared visual treatments across chart types. Keep their purpose and behavior in the chart usage guidance.',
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
          code: "'use client';\n\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  line,\n  referenceLine,\n} from '@astryxdesign/charts';\nimport {Card} from '@astryxdesign/core/Card';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Heading, Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\n// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.\nconst data = [\n  {quarter: 'Q1', share: 11.7},\n  {quarter: 'Q2', share: 16},\n  {quarter: 'Q3', share: 14.5},\n  {quarter: 'Q4', share: 14.7},\n];\nconst target = 12;\n\nexport default function ChartStyling() {\n  return (\n    <VStack width=\"min(560px, calc(100vw - 72px))\">\n      <Card padding={4}>\n        <VStack gap={4}>\n          <VStack gap={1}>\n            <Heading level={3}>U.S. retail sales: percent sold online</Heading>\n            <Text color=\"secondary\">\n              2020 · Percentage of total retail sales\n            </Text>\n          </VStack>\n          <Chart\n            data={data}\n            xKey=\"quarter\"\n            yDomain={[0, 20]}\n            height={235}\n            margin={{left: 56}}\n            grid={<ChartGrid horizontal />}\n            axes={\n              <>\n                <ChartAxis position=\"bottom\" />\n                <ChartAxis position=\"left\" formatTick={value => `${value}%`} />\n              </>\n            }\n            legend\n            tooltip={{\n              render: (quarter, values) => (\n                <VStack gap={2}>\n                  <Text weight=\"semibold\">{String(quarter)} 2020</Text>\n                  {values.map(({label, formattedValue}) => (\n                    <HStack key={label} gap={3} justify=\"between\">\n                      <Text color=\"secondary\">{label}</Text>\n                      <Text weight=\"semibold\">{formattedValue}</Text>\n                    </HStack>\n                  ))}\n                </VStack>\n              ),\n            }}\n            series={[\n              line('share', {\n                label: 'Percent sold online',\n                color: dataVars['--color-data-categorical-blue'],\n                dots: true,\n                formatValue: value => `${Number(value).toFixed(1)}%`,\n              }),\n              referenceLine({\n                y: target,\n                label: 'Example target: 12%',\n                color: dataVars['--color-data-purple-3'],\n                strokeDasharray: '6 3',\n              }),\n            ]}\n          />\n        </VStack>\n      </Card>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'In Q2 2020, online sales reached 16% of U.S. retail sales, according to [Census Bureau data published on FRED](https://fred.stlouisfed.org/series/ECOMPCTSA). Dots mark the quarterly readings. The purple dashed line marks an example target of 12%.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Daily share prices',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Daily share prices',
          code: "'use client';\n\nimport {candlestick, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {VStack} from '@astryxdesign/core/Layout';\n\n// The same fictional trading days as the Basic Candlestick story.\nconst data = [\n  {day: 'Mar 3', open: 47.24, high: 47.48, low: 46.21, close: 46.58},\n  {day: 'Mar 4', open: 46.71, high: 46.98, low: 46.16, close: 46.45},\n  {day: 'Mar 5', open: 46.43, high: 47.38, low: 46.2, close: 47.16},\n  {day: 'Mar 6', open: 47.06, high: 47.22, low: 46.83, close: 46.97},\n  {day: 'Mar 7', open: 46.97, high: 47.18, low: 46.09, close: 46.4},\n  {day: 'Mar 10', open: 46.34, high: 46.44, low: 45.74, close: 45.95},\n  {day: 'Mar 11', open: 45.97, high: 46.59, low: 45.82, close: 46.42},\n  {day: 'Mar 12', open: 46.46, high: 46.88, low: 46.31, close: 46.57},\n  {day: 'Mar 13', open: 46.63, high: 46.94, low: 46.24, close: 46.61},\n  {day: 'Mar 14', open: 46.54, high: 47.08, low: 46.36, close: 46.94},\n  {day: 'Mar 17', open: 46.92, high: 47.06, low: 46.31, close: 46.61},\n  {day: 'Mar 18', open: 46.63, high: 46.8, low: 46.04, close: 46.15},\n  {day: 'Mar 19', open: 46.18, high: 46.89, low: 45.81, close: 46.73},\n  {day: 'Mar 20', open: 46.79, high: 46.97, low: 46.41, close: 46.69},\n  {day: 'Mar 21', open: 46.82, high: 47.75, low: 46.47, close: 47.46},\n  {day: 'Mar 24', open: 47.56, high: 48.35, low: 47.45, close: 48.22},\n  {day: 'Mar 25', open: 48.33, high: 48.68, low: 47.84, close: 48.08},\n  {day: 'Mar 26', open: 50.24, high: 51.26, low: 50.09, close: 50.94},\n  {day: 'Mar 27', open: 50.99, high: 51.86, low: 50.59, close: 51.72},\n  {day: 'Mar 28', open: 51.62, high: 51.76, low: 51.26, close: 51.49},\n  {day: 'Mar 31', open: 51.44, high: 51.99, low: 51.17, close: 51.73},\n  {day: 'Apr 1', open: 51.6, high: 52.49, low: 51.41, close: 52.12},\n  {day: 'Apr 2', open: 52.02, high: 52.4, low: 51.57, close: 51.76},\n  {day: 'Apr 3', open: 51.65, high: 52.21, low: 51.45, close: 51.94},\n  {day: 'Apr 4', open: 51.82, high: 51.94, low: 51.11, close: 51.31},\n  {day: 'Apr 7', open: 51.36, high: 51.78, low: 51.1, close: 51.64},\n  {day: 'Apr 8', open: 51.65, high: 52, low: 51.07, close: 51.25},\n  {day: 'Apr 9', open: 51.4, high: 52.53, low: 51.3, close: 52.15},\n  {day: 'Apr 10', open: 52.05, high: 52.46, low: 51.16, close: 51.36},\n  {day: 'Apr 11', open: 51.43, high: 52.17, low: 51.25, close: 52.04},\n];\n\nexport default function SharePriceCandlestick() {\n  return (\n    <VStack width=\"min(640px, calc(100vw - 72px))\">\n      <Chart\n        data={data}\n        xKey=\"day\"\n        title=\"Example Co. share price\"\n        subtitle=\"US dollars per share, 30 trading days from Mar 3\"\n        series={[\n          candlestick({open: 'open', high: 'high', low: 'low', close: 'close'}),\n        ]}\n        grid={<ChartGrid />}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        height={360}\n      />\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each candle shows the opening, closing, high, and low share price on one trading day. Astryx uses the theme’s success color when the price closes at or above its open, and its error color when it closes below.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Chart surface',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance', 'Spacing'],
          rows: [
            [
              'Chart card',
              'Use `--color-background-card` and round the card with `--radius-container`.',
              'Use `--spacing-4` for inner padding.',
            ],
            [
              'Chart on an existing surface',
              'Use the surrounding background and corners.',
              'Follow the surrounding layout.',
            ],
            [
              'Plot area',
              'Keep it square-cornered (`--radius-none`) and transparent unless it needs its own background.',
              'Plot margins depend on the renderer and the space needed for axis labels.',
            ],
            [
              'Title and description',
              'See Typography, under Chart styling for text styles.',
              'Keep the title and description together. Use `--spacing-1` between them and `--spacing-4` before the plot.',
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
          headers: ['Chart text', 'Typography', 'Color'],
          rows: [
            [
              'Chart title',
              'Choose an Astryx `Heading` style that fits the page hierarchy. It uses `--font-family-heading` and the selected style’s size, weight, and line-height tokens.',
              '`--color-text-primary`',
            ],
            [
              'Exact values',
              '`--font-family-body`, `--text-body-size`, `--text-body-weight`, `--text-body-leading`',
              '`--color-text-primary`',
            ],
            [
              'Supporting text: subtitles, axis titles and tick labels, legend labels, reference line labels, and annotations',
              '`--font-family-body`, `--text-body-size`, `--text-body-weight`, `--text-body-leading`',
              '`--color-text-secondary`',
            ],
            [
              'Tooltips',
              '`--font-family-body`, `--text-body-size`, `--text-body-leading`. Use `--font-weight-semibold` for the title and key values, and `--text-body-weight` for other text.',
              'Title and values: `--color-text-primary`. Series labels: `--color-text-secondary`.',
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
          headers: ['Part', 'Appearance', 'Spacing'],
          rows: [
            [
              'Axis line and zero line',
              'Use `--color-border-emphasized` so the axis stands out from the grid. Draw it at the bottom, or at zero when the scale crosses zero. Draw side axes only if they show ticks.',
              'Follow the chart scale.',
            ],
            [
              'Tick labels and axis titles',
              'Use `--color-text-secondary`. See Typography, under Chart styling.',
              '`--spacing-2` between the label and axis.',
            ],
            [
              'Gridlines',
              'Use `--color-border` so the grid stays quieter than the axis.',
              'Follow the data scale.',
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
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Line',
              'Draw the stroke in the series color. Show dots only when individual points matter.',
            ],
            [
              'Dots on a line',
              'Use circular dots filled with the series color.',
            ],
            [
              'Hovered point',
              'Fill the dot with `--color-background-surface` and outline it in the series color.',
            ],
            [
              'Bar',
              'Fill with the series color. Use `--radius-element` on the end away from the baseline and apply the shared corner limit (Corner radius limits, under Chart styling). Keep the baseline square and the bar length unchanged.',
            ],
            [
              'Area',
              'Fill with the series color at 30% opacity, or fade from 30% at the top to transparent at the baseline. Outline the top edge only in the series color.',
            ],
            [
              'Reference line',
              'Use a dashed line for a target, threshold, or comparison value. Default to `--color-data-neutral`, or choose another color from the active theme’s data palette. Make sure the line stands out against the chart background in light and dark mode and is distinct from the plotted series. Label it with its name and value. If it appears in a legend, match the line style. Default in light mode: {@swatch --color-data-neutral light}. Default in dark mode: {@swatch --color-data-neutral dark}.',
            ],
            [
              'Hover region on bar charts',
              'Use `--color-overlay-hover` and `--radius-none` to highlight the band without changing the series color.',
            ],
            [
              'Crosshair on line charts',
              'Draw a vertical line using `--color-text-primary` and `--border-width` at the hovered x value.',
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
          text: 'Legends',
        },
        {
          type: 'table',
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Legend labels',
              'Use `--color-text-secondary`. See Typography, under Chart styling.',
            ],
            [
              'Filled keys',
              'Match the series color and any non-color cue. Use `--radius-element` within the shared corner limit (Corner radius limits, under Chart styling). An 8 × 8 px key with 4 px corners becomes a circle. To keep it a rounded square, use a radius below half its width.',
            ],
            [
              'Line and point keys',
              'Match the plotted mark’s color, line, dash pattern, or point shape.',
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
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Hover card',
              'Use an Astryx `HoverCard` for chart details. Open it above the chart on hover or keyboard focus, and make it available on tap.',
            ],
            [
              'Text',
              'Show exact values and units. Use `--color-text-primary` for the title and values and `--color-text-secondary` for series labels. See Typography, under Chart styling.',
            ],
            [
              'Keys',
              'Match the plotted mark’s shape, series color, and any non-color cue.',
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
          headers: ['Part', 'Appearance'],
          rows: [
            [
              'Annotation labels',
              'Use `--color-text-secondary`. Put reference line labels inside the plot at the end of the line. See Typography, under Chart styling.',
            ],
            ['Error bars', 'Use `--color-text-primary`.'],
            ['Confidence band', 'Use the series color at 15% opacity.'],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: 'Corner radius limits',
        },
        {
          type: 'prose',
          text: 'For bars and filled legend keys, cap the radius at the smaller of the theme’s element radius, half the rendered width, and half the rendered height. Round that final bounded radius down to a whole CSS pixel. Never round data values, bar dimensions, scales, or baselines as part of this rule. The half-size cap is a geometric ceiling, not a guarantee that the mark keeps a square shape.',
        },
      ],
    },
    {
      id: 'implementation-assign-colors-to-series',
      title: 'Assign colors to series',
      content: [
        {
          type: 'prose',
          text: 'Give each series a categorical token in the order `tokens-data` lists them: blue, orange, purple, green, and so on. Apply these rules in your chart code; the renderer does not apply them for you. A series you color yourself still takes its slot, so the next series skips that token. From the eleventh series, the colors repeat from the first; report a warning when that happens.',
        },
      ],
    },
    {
      id: 'implementation-use-your-own-colors',
      title: 'Use your own colors',
      content: [
        {
          type: 'prose',
          text: 'To use a theme’s palette or brand colors in charts, assign them to the data tokens with `defineTheme()`, with separate light and dark values. Reading a data token uses that assignment, not the theme’s tonal palette automatically. Tokens the theme does not set keep Core’s defaults. `author-a-theme` shows how to define a theme.',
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
          text: 'Use the same tokens in every renderer: CSS references for SVG and DOM, and resolved values for Canvas and Vega-Lite config. Style a Recharts chart with theme tokens, in this guide, applies them to a complete Recharts chart and tooltip.',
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
              'Use the compile and view lifecycle in the renderer guide.',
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
          text: '*A Recharts bar chart and tooltip that use theme tokens for labels, grid, axis, target line, bars, hover states, and the tooltip card.*',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Build a themed Recharts bar chart',
        },
        {
          type: 'prose',
          text: 'This bar chart applies the tokens from Chart styling, in this guide: secondary labels, a quiet grid under a strong axis, a dashed neutral target above rounded bars, a hover band, and a themed tooltip. Render it inside the active `Theme` after your Astryx and Recharts setup. It keeps its series assignment when the theme changes, and the resolved colors follow the theme.',
        },
        {
          type: 'prose',
          text: 'Some renderer props, such as a Recharts bar `radius`, take a number of pixels, while a token length such as `--radius-element` can be in rem or another CSS unit. Let the browser lay out the length in the chart, as the Style a Recharts chart with theme tokens example shows, instead of converting it by hand.',
        },
        {
          type: 'prose',
          text: 'For a dashed reference key in Recharts, use a `Curve` with the same stroke and dash pattern as the reference line.',
        },
        {
          type: 'code',
          label: 'RevenueChart.tsx: a themed Recharts bar chart',
          lang: 'tsx',
          code: "'use client';\n\nimport {useLayoutEffect, useRef, useState} from 'react';\nimport {\n  Bar,\n  BarChart,\n  CartesianGrid,\n  ReferenceLine,\n  ResponsiveContainer,\n  Rectangle,\n  type RectangleProps,\n  Tooltip,\n  XAxis,\n  YAxis,\n} from 'recharts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {\n  colorVars,\n  radiusVars,\n  typographyVars,\n  typeScaleVars,\n} from '@astryxdesign/core/theme/tokens.stylex';\nimport {RevenueTooltip} from './RevenueTooltip';\n\nfunction boundedChartRadius(radius: number, width: number, height: number) {\n  if (![radius, width, height].every(Number.isFinite)) return 0;\n  return Math.floor(Math.max(0, Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2)));\n}\n\ntype Quarter = {quarter: string; revenue: number};\n\nconst series = dataVars['--color-data-categorical-blue'];\nconst tick = {\n  fill: colorVars['--color-text-secondary'],\n  fontFamily: typographyVars['--font-family-body'],\n  fontSize: typeScaleVars['--text-body-size'],\n};\n\nexport function RevenueChart({data}: {data: Quarter[]}) {\n  const probe = useRef<HTMLSpanElement>(null);\n  const [radius, setRadius] = useState(0);\n  // Synchronize with the probe's layout. It is as wide as --radius-element,\n  // so a theme, mode, or font-size change resizes it.\n  useLayoutEffect(() => {\n    const observer = new ResizeObserver(([entry]) =>\n      setRadius(entry.contentRect.width),\n    );\n    observer.observe(probe.current!);\n    return () => observer.disconnect();\n  }, []);\n  const roundedBar = (props: RectangleProps) => {\n    const r = boundedChartRadius(radius, Number(props.width ?? 0), Number(props.height ?? 0));\n    return <Rectangle {...props} radius={[r, r, 0, 0]} />;\n  };\n  return (\n    <div style={{position: 'relative', height: 280}}>\n      <span\n        ref={probe}\n        aria-hidden\n        style={{\n          position: 'absolute',\n          visibility: 'hidden',\n          width: radiusVars['--radius-element'],\n        }}\n      />\n      <ResponsiveContainer>\n        <BarChart\n          data={data}\n          accessibilityLayer\n          title=\"Quarterly revenue\"\n          desc=\"Revenue by quarter in thousands of dollars\">\n          <CartesianGrid\n            stroke={colorVars['--color-border']}\n            vertical={false}\n          />\n          <ReferenceLine\n            y={150}\n            stroke={dataVars['--color-data-neutral']}\n            strokeWidth={2}\n            strokeDasharray=\"6 4\"\n            label={{value: 'Target 150', position: 'insideTopRight', ...tick}}\n          />\n          <XAxis\n            dataKey=\"quarter\"\n            tick={tick}\n            tickLine={false}\n            axisLine={{stroke: colorVars['--color-border-emphasized']}}\n          />\n          <YAxis tick={tick} tickLine={false} axisLine={false} />\n          <Tooltip\n            isAnimationActive={false}\n            cursor={{fill: colorVars['--color-overlay-hover'], stroke: 'none', radius: 0}}\n            content={RevenueTooltip}\n          />\n          <Bar\n            dataKey=\"revenue\"\n            fill={series}\n            shape={roundedBar}\n            isAnimationActive={false}\n          />\n        </BarChart>\n      </ResponsiveContainer>\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The figure below applies the title and value text roles. See Data content in {@link generic:layout-and-interactions-about} for summaries and exact-value alternatives.',
        },
        {
          type: 'code',
          label:
            'RevenueFigure.tsx: the chart with its title, summary, and values',
          lang: 'tsx',
          code: "import {Heading, Text} from '@astryxdesign/core';\nimport {VStack} from '@astryxdesign/core/VStack';\nimport {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';\nimport {RevenueChart} from './RevenueChart';\n\nconst quarters = [\n  {quarter: 'Q1', revenue: 128},\n  {quarter: 'Q2', revenue: 156},\n  {quarter: 'Q3', revenue: 143},\n  {quarter: 'Q4', revenue: 184},\n];\n\nexport function RevenueFigure() {\n  return (\n    <figure\n      style={{\n        margin: 0,\n        padding: spacingVars['--spacing-4'],\n        background: colorVars['--color-background-card'],\n      }}>\n      <figcaption style={{marginBottom: spacingVars['--spacing-4']}}>\n        <VStack gap={1}>\n          <Heading level={3}>\n            Quarterly revenue ($ thousands)\n          </Heading>\n          <Text color=\"secondary\">\n            Revenue is highest in Q4 at 184. The target is 150.\n          </Text>\n        </VStack>\n      </figcaption>\n      <RevenueChart data={quarters} />\n      <table>\n        <caption>Revenue ($ thousands); target 150 in each quarter</caption>\n        <tbody>\n          {quarters.map(row => (\n            <tr key={row.quarter}>\n              <th scope=\"row\">{row.quarter}</th>\n              <td>{row.revenue}</td>\n            </tr>\n          ))}\n        </tbody>\n      </table>\n    </figure>\n  );\n}",
        },
        {
          type: 'heading',
          level: 4,
          text: 'Build a themed Recharts tooltip',
        },
        {
          type: 'prose',
          text: "Pass a component as the [Recharts Tooltip](https://recharts.github.io/en-US/api/Tooltip/) `content` to give the tooltip Astryx's surface, type, and spacing. Use an Astryx `Card` for the surface and container radius, `Text` for the text roles, and `VStack` for the gap between rows.",
        },
        {
          type: 'prose',
          text: 'When rendering chart labels with Astryx `Text`, set `--color-text-secondary` explicitly where needed: `type="label"` defaults to primary text, while `type="supporting"` defaults to secondary. Use primary text for titles and exact values.',
        },
        {
          type: 'code',
          label:
            'RevenueTooltip.tsx: a tooltip card with a title, label, and value',
          lang: 'tsx',
          code: "import * as stylex from '@stylexjs/stylex';\nimport type {TooltipContentProps} from 'recharts';\nimport {Card, HStack, Text, VStack} from '@astryxdesign/core';\nimport {colorVars, shadowVars} from '@astryxdesign/core/theme/tokens.stylex';\n\nconst styles = stylex.create({\n  tooltip: {\n    backgroundColor: colorVars['--color-background-surface'],\n    boxShadow: shadowVars['--shadow-med'],\n  },\n});\n\nexport function RevenueTooltip({active, payload, label}: TooltipContentProps) {\n  if (!active || !payload?.length) return null;\n  return (\n    <Card padding={3} xstyle={styles.tooltip}>\n      <VStack gap={2}>\n        <Text weight=\"semibold\">{String(label)}</Text>\n        <HStack gap={4} hAlign=\"between\">\n          <Text color=\"secondary\">Revenue ($ thousands)</Text>\n          <Text hasTabularNumbers>{String(payload[0].value)}</Text>\n        </HStack>\n      </VStack>\n    </Card>\n  );\n}",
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
              'It takes a number of pixels, and `--radius-element` is a CSS length. Resolve the token as the hidden probe does, cap it at half the rendered width or height, then round the final radius down to a whole CSS pixel. Keep the baseline square and leave data values and bar dimensions unchanged.',
            ],
            [
              'Tooltip `cursor`',
              "Recharts outlines the hover region in a fixed gray by default. Set `stroke: 'none'` next to the `--color-overlay-hover` fill.",
            ],
            [
              'ReferenceLine `label`',
              "`position: 'insideTopRight'` can overlap a tall bar. Set another `position`, such as `'insideBottomRight'`, or add an `offset`.",
            ],
            [
              'ReferenceLine layer',
              'By default, Recharts 3 draws reference lines above bars, whatever their order in the JSX, which matches the layer order in chart chrome. A `zIndex` prop changes this.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'The [Recharts XAxis](https://recharts.github.io/en-US/api/XAxis/), [CartesianGrid](https://recharts.github.io/en-US/api/CartesianGrid/), [ReferenceLine](https://recharts.github.io/en-US/api/ReferenceLine/), and [Bar](https://recharts.github.io/en-US/api/Bar/) APIs own these props. `data-colors-in-renderers` covers how data colors reach Recharts.',
        },
      ],
    },
  ],
};

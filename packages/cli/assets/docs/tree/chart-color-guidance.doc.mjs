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
          text: 'To use colors from your theme’s palette in charts, assign them to data tokens. The palette does not make those assignments for you. See [Use your own colors](/docs/visualization-foundations?tab=implementation#use-your-own-colors) for setup and [Token reference](/docs/visualization-references) for light and dark values.',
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
            [
              'Compare categories or named series',
              '[Categorical](/docs/visualization-foundations?tab=guidelines#color-sets-categorical)',
            ],
            [
              'Show one measure from low to high',
              '[Sequential](/docs/visualization-foundations?tab=guidelines#color-sets-sequential)',
            ],
            [
              'Compare values above and below a midpoint',
              '[Diverging](/docs/visualization-foundations?tab=guidelines#color-sets-diverging)',
            ],
            [
              'Show a target, threshold, or comparison value',
              '[Reference color](/docs/visualization-foundations?tab=guidelines#color-sets-reference-color)',
            ],
            [
              'Show an ordered range using multiple hues',
              '[Spectrum](/docs/visualization-foundations?tab=guidelines#color-sets-spectrum)',
            ],
            [
              'Show values across a table or grid',
              '[Heatmap](/docs/visualization-foundations?tab=guidelines#color-sets-heatmap)',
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
          text: '**Color:** Use [categorical colors](/docs/visualization-references#categorical).',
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
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst data = [\n  {quarter: 'Q1', revenue: 128, costs: 82},\n  {quarter: 'Q2', revenue: 156, costs: 94},\n  {quarter: 'Q3', revenue: 143, costs: 88},\n  {quarter: 'Q4', revenue: 184, costs: 102},\n];\n\nexport default function FoundationsRevenueExample() {\n  return (\n    <div style={{width: 'min(400px, calc(100vw - 64px))'}}>\n      <Chart\n        data={data}\n        xKey=\"quarter\"\n        title=\"Quarterly revenue and costs\"\n        height={240}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        legend\n        series={[\n          bar('revenue', {\n            label: 'Revenue',\n            color: dataVars['--color-data-categorical-blue'],\n          }),\n          bar('costs', {\n            label: 'Costs',\n            color: dataVars['--color-data-categorical-orange'],\n          }),\n        ]}\n      />\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Revenue and costs keep their assigned colors across charts, filtering, and reordering.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Sequential',
        },
        {
          type: 'prose',
          text: 'Use one sequential ramp, not separate categorical colors, to show one measure from low to high, such as page-load times or the share of retail sales made online.',
        },
        {
          type: 'prose',
          text: '**Legend:** Use an ordered color strip for a continuous scale, or stepped bands for grouped ranges. Label values or ranges and the unit.',
        },
        {
          type: 'prose',
          text: '**Color:** Use [sequential colors](/docs/visualization-references#sequential).',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            '**Use the existing stops** when the five supplied colors give you enough levels.',
            '**Need more than five stops?** Use a ramp from the active theme’s palette if it has enough stops. Otherwise, use the [Astryx palette generator](/docs/visualization-foundations?tab=implementation#assign-colors-to-numeric-ranges-generate-additional-stops) to add stops. If you’re extending an existing ramp, preserve its recipe and existing colors, not just the endpoints.',
          ],
        },
        {
          type: 'heading',
          level: 5,
          text: 'Performance table',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Performance table',
          code: '\'use client\';\n\nimport {Table, proportional} from \'@astryxdesign/core/Table\';\nimport {HStack, VStack} from \'@astryxdesign/core/Layout\';\nimport {Text} from \'@astryxdesign/core/Text\';\nimport {dataVars} from \'@astryxdesign/core/theme/dataTokens.stylex\';\n\nconst colors = [dataVars[\'--color-data-blue-1\'], dataVars[\'--color-data-blue-2\'], dataVars[\'--color-data-blue-3\'], dataVars[\'--color-data-blue-4\'], dataVars[\'--color-data-blue-5\']];\nconst boundaries = [\n  500,\n  1000,\n  1500,\n  2000\n];\nconst ranges = [\n  "0–500",\n  "500–1000",\n  "1000–1500",\n  "1500–2000",\n  "2000+"\n];\nconst data = [\n  {\n    "name": "Homepage",\n    "p75": 320\n  },\n  {\n    "name": "Search",\n    "p75": 1100\n  },\n  {\n    "name": "Details",\n    "p75": 1850\n  },\n  {\n    "name": "Checkout",\n    "p75": 2400\n  }\n];\nconst measures = [\n  "p75"\n] as const;\n\nexport default function Example() {\n  return (\n    <VStack gap={3} width="min(640px, calc(100vw - 72px))">\n      <Table\n        aria-label="Performance table"\n        data={data}\n        columns={[\n          {key: \'name\', header: \'Page\', width: proportional(1), renderCell: row => row.name},\n          ...measures.map(key => ({\n            key,\n            header: key,\n            width: proportional(1),\n            renderCell: (row: (typeof data)[number]) => {\n              const value = row[key];\n              const bin = boundaries.findIndex(boundary => value < boundary);\n              return <HStack gap={2} vAlign="center">\n                <span aria-hidden="true" style={{display: \'inline-block\', flexShrink: 0, width: 14, height: 14, backgroundColor: colors[bin < 0 ? colors.length - 1 : bin]}} />\n                <Text>{value} ms</Text>\n              </HStack>;\n            },\n          })),\n        ]}\n      />\n      <div aria-label="Color ranges in ms" style={{display: \'flex\', flexWrap: \'wrap\', gap: \'0.5rem 1rem\'}}>\n        {ranges.map((range, i) => (\n          <HStack key={range} gap={1} vAlign="center">\n            <span aria-hidden="true" style={{display: \'inline-block\', width: 14, height: 14, backgroundColor: colors[i]}} />\n            <Text type="supporting">{range}</Text>\n          </HStack>\n        ))}\n      </div>\n    </VStack>\n  );\n}',
        },
        {
          type: 'prose',
          text: 'Color shows page-load time, with larger values in later bins. Show the time and unit. Slower is a numeric direction, not a pass/fail color.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Share of U.S. retail sales online',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Share of U.S. retail sales online',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\n// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.\nconst data = [\n  {quarter: '2019 Q1', share: 9.9},\n  {quarter: '2019 Q2', share: 10.1},\n  {quarter: '2019 Q3', share: 10.6},\n  {quarter: '2019 Q4', share: 10.9},\n  {quarter: '2020 Q1', share: 11.7},\n  {quarter: '2020 Q2', share: 16.0},\n  {quarter: '2020 Q3', share: 14.5},\n  {quarter: '2020 Q4', share: 14.7},\n];\n\nconst ranges = [\n  {upper: 10, label: 'Under 10%', color: dataVars['--color-data-blue-2']},\n  {upper: 12, label: '10% to <12%', color: dataVars['--color-data-blue-3']},\n  {upper: 15, label: '12% to <15%', color: dataVars['--color-data-blue-4']},\n  {upper: Infinity, label: '15% or more', color: dataVars['--color-data-blue-5']},\n];\n\nexport default function OnlineRetailShare() {\n  return (\n    <VStack gap={3} width=\"min(640px, calc(100vw - 72px))\">\n      <Chart\n        aria-label=\"Online share of U.S. retail sales by quarter, 2019–2020\"\n        data={data}\n        xKey=\"quarter\"\n        yDomain={[0, 20]}\n        height={240}\n        margin={{left: 64}}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" formatTick={value => `${value}%`} />\n          </>\n        }\n        tooltip\n        series={[\n          bar('share', {\n            label: 'Share of retail sales online',\n            formatValue: value => `${Number(value).toFixed(1)}%`,\n            color: row => ranges.find(range => Number(row.share) < range.upper)?.color ?? ranges[0].color,\n          }),\n        ]}\n      />\n      <div style={{display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 8}}>\n        {ranges.map(({label, color}) => (\n          <HStack key={label} gap={1} vAlign=\"center\">\n            <span aria-hidden=\"true\" style={{width: 12, height: 12, backgroundColor: color}} />\n            <Text type=\"supporting\">{label}</Text>\n          </HStack>\n        ))}\n      </div>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Each bar shows the percentage of U.S. retail sales made online in one quarter. Darker blue marks a higher share. In Q2 2020, online sales accounted for 16% of retail sales. Source: [U.S. Census Bureau, via FRED](https://fred.stlouisfed.org/series/ECOMPCTSA), seasonally adjusted.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Reference color',
        },
        {
          type: 'prose',
          text: 'Draw reference lines dashed and label their values.',
        },
        {
          type: 'prose',
          text: '**Legend:** Label a reference line directly with its name and value. If it appears in a legend, use a key with the same line treatment.',
        },
        {
          type: 'prose',
          text: '**Color:** Use [`--color-data-neutral`](/docs/visualization-references#reference) for a target, threshold, or comparison value.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Compare revenue with a target',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Compare revenue with a target',
          code: '\'use client\';\n\nimport {bar, Chart, ChartAxis, ChartGrid, referenceLine} from \'@astryxdesign/charts\';\nimport {dataVars} from \'@astryxdesign/core/theme/dataTokens.stylex\';\n\nconst data = [\n  {\n    "quarter": "Q1",\n    "revenue": 128\n  },\n  {\n    "quarter": "Q2",\n    "revenue": 156\n  },\n  {\n    "quarter": "Q3",\n    "revenue": 143\n  },\n  {\n    "quarter": "Q4",\n    "revenue": 184\n  }\n];\n\nexport default function Example() {\n  return (\n    <div style={{width: \'min(560px, calc(100vw - 72px))\'}}>\n      <Chart\n        data={data}\n        xKey="quarter"\n        title="Compare revenue with a target"\n        height={260}\n        grid={<ChartGrid horizontal />}\n        axes={<><ChartAxis position="bottom" /><ChartAxis position="left" /></>}\n        series={[\n          bar(\'revenue\', {label: \'Revenue\', color: dataVars[\'--color-data-categorical-blue\']}),\n          referenceLine({y: 150, label: \'Target 150\', color: dataVars[\'--color-data-neutral\']}),\n        ]}\n      />\n    </div>\n  );\n}',
        },
        {
          type: 'prose',
          text: 'A dashed neutral line reads “Target 150” beside the revenue bars.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Diverging',
        },
        {
          type: 'prose',
          text: 'Choose two distinct color families to show values on either side of a meaningful midpoint, such as zero or a target. Use stronger colors farther from the midpoint.',
        },
        {
          type: 'prose',
          text: '**Legend:** Show both color directions in one ordered legend. Label the midpoint, both sides, and the unit.',
        },
        {
          type: 'prose',
          text: '**Color:** Use [diverging colors](/docs/visualization-references#diverging).',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Global temperature above and below average',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Global temperature above and below average',
          code: "'use client';\n\nimport {bar, Chart, ChartAxis, ChartGrid, referenceLine} from '@astryxdesign/charts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\n// NASA GISTEMP v4, annual global land–ocean temperature anomalies (°C).\nconst data = [\n  {year: '1971', anomaly: -0.08},\n  {year: '1972', anomaly: 0.01},\n  {year: '1973', anomaly: 0.16},\n  {year: '1974', anomaly: -0.07},\n  {year: '1975', anomaly: -0.01},\n  {year: '1976', anomaly: -0.10},\n  {year: '1977', anomaly: 0.18},\n  {year: '1978', anomaly: 0.07},\n  {year: '1979', anomaly: 0.16},\n  {year: '1980', anomaly: 0.26},\n];\n\nfunction formatAnomaly(value: unknown) {\n  const n = Number(value);\n  return `${n < 0 ? '−' : n > 0 ? '+' : ''}${Math.abs(n).toFixed(2)} °C`;\n}\n\nexport default function GlobalTemperatureExample() {\n  return (\n    <div style={{width: 'min(650px, calc(100vw - 72px))'}}>\n      <Chart\n        data={data}\n        xKey=\"year\"\n        title=\"Global temperature compared with the 1951–1980 average\"\n        height={280}\n        margin={{left: 82}}\n        yDomain={[-0.3, 0.3]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" formatTick={formatAnomaly} />\n          </>\n        }\n        tooltip\n        series={[\n          bar('anomaly', {\n            label: 'Temperature difference',\n            formatValue: formatAnomaly,\n            color: ({anomaly}) => {\n              const n = Number(anomaly);\n              if (n === 0) return dataVars['--color-data-neutral'];\n              if (n < 0) {\n                return n <= -0.1 ? dataVars['--color-data-blue-4'] : dataVars['--color-data-blue-3'];\n              }\n              return n >= 0.1 ? dataVars['--color-data-red-4'] : dataVars['--color-data-red-3'];\n            },\n          }),\n          referenceLine({\n            y: 0,\n            color: dataVars['--color-data-neutral'],\n            strokeDasharray: 'none',\n          }),\n        ]}\n      />\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Blue bars extend below zero for cooler years; red bars extend above zero for warmer years. Zero is the 1951–1980 global average. Source: [NASA GISTEMP v4](https://data.giss.nasa.gov/gistemp/data_v4.html), annual global land–ocean temperatures for 1971–1980.',
        },
        {
          type: 'heading',
          level: 3,
          text: 'Spectrum',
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
          text: '**Color:** Use a [multi-hue sequential ramp](/docs/visualization-references#sequential).',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Hourly electricity use by building',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Hourly electricity use by building',
          code: '\'use client\';\n\nimport {Table, proportional} from \'@astryxdesign/core/Table\';\nimport {HStack, VStack} from \'@astryxdesign/core/Layout\';\nimport {Text} from \'@astryxdesign/core/Text\';\nimport {dataVars} from \'@astryxdesign/core/theme/dataTokens.stylex\';\n\nconst colors = [dataVars[\'--color-data-yellow-1\'], dataVars[\'--color-data-yellow-2\'], dataVars[\'--color-data-orange-2\'], dataVars[\'--color-data-orange-3\'], dataVars[\'--color-data-categorical-orange\'], dataVars[\'--color-data-orange-4\'], dataVars[\'--color-data-red-4\'], dataVars[\'--color-data-red-5\']];\nconst boundaries = [\n  10,\n  20,\n  30,\n  40,\n  50,\n  60,\n  70\n];\nconst ranges = [\n  "0–10",\n  "10–20",\n  "20–30",\n  "30–40",\n  "40–50",\n  "50–60",\n  "60–70",\n  "70+"\n];\nconst data = [\n  {\n    "name": "North",\n    "08:00": 8,\n    "09:00": 14,\n    "10:00": 28,\n    "11:00": 36,\n    "12:00": 44,\n    "13:00": 55,\n    "14:00": 64,\n    "15:00": 74\n  },\n  {\n    "name": "South",\n    "08:00": 6,\n    "09:00": 12,\n    "10:00": 23,\n    "11:00": 39,\n    "12:00": 48,\n    "13:00": 54,\n    "14:00": 61,\n    "15:00": 68\n  }\n];\nconst measures = [\n  "08:00",\n  "09:00",\n  "10:00",\n  "11:00",\n  "12:00",\n  "13:00",\n  "14:00",\n  "15:00"\n] as const;\n\nexport default function Example() {\n  return (\n    <VStack gap={3} width="min(640px, calc(100vw - 72px))">\n      <Table\n        aria-label="Hourly electricity use by building"\n        data={data}\n        columns={[\n          {key: \'name\', header: \'Building\', width: proportional(1), renderCell: row => row.name},\n          ...measures.map(key => ({\n            key,\n            header: key,\n            width: proportional(1),\n            renderCell: (row: (typeof data)[number]) => {\n              const value = row[key];\n              const bin = boundaries.findIndex(boundary => value < boundary);\n              return <HStack gap={2} vAlign="center">\n                <span aria-hidden="true" style={{display: \'inline-block\', flexShrink: 0, width: 14, height: 14, backgroundColor: colors[bin < 0 ? colors.length - 1 : bin]}} />\n                <Text>{value} kWh</Text>\n              </HStack>;\n            },\n          })),\n        ]}\n      />\n      <div aria-label="Color ranges in kWh" style={{display: \'flex\', flexWrap: \'wrap\', gap: \'0.5rem 1rem\'}}>\n        {ranges.map((range, i) => (\n          <HStack key={range} gap={1} vAlign="center">\n            <span aria-hidden="true" style={{display: \'inline-block\', width: 14, height: 14, backgroundColor: colors[i]}} />\n            <Text type="supporting">{range}</Text>\n          </HStack>\n        ))}\n      </div>\n    </VStack>\n  );\n}',
        },
        {
          type: 'prose',
          text: 'A grid compares hourly electricity use across office buildings during one day. Yellow–orange–red bands show energy use in kilowatt-hours. The stepped legend labels eight ranges: 0–10, 10–20, 20–30, 30–40, 40–50, 50–60, 60–70, and 70+ kWh. Each boundary starts the next range.',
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
          text: '**Color:** For values that run from low to high, use one ordered ramp. For values above and below a meaningful midpoint, such as zero or a target, use a different hue on each side and a neutral color at the midpoint. Choose the value ranges you need, then use an existing theme ramp or the [Astryx palette generator](/docs/visualization-foundations?tab=implementation#assign-colors-to-numeric-ranges-generate-additional-stops) if you need more stops.',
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
          code: "'use client';\n\nimport {Chart, ChartAxis, heatmapGL} from '@astryxdesign/charts';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];\nconst rows = [\n  {window: 'Morning', orders: [24, 32, 29, 39, 52]},\n  {window: 'Afternoon', orders: [48, 57, 51, 65, 84]},\n  {window: 'Evening', orders: [31, 38, 44, 59, 96]},\n];\nconst data = rows.flatMap(({window, orders}) =>\n  orders.map((count, index) => ({day: days[index], window, count})),\n);\nconst domain: [number, number] = [0, 100];\n\nexport default function OrdersHeatmap() {\n  const {token} = useTheme();\n  const colorRange = [\n    token('--color-data-blue-1'),\n    token('--color-data-blue-2'),\n    token('--color-data-blue-3'),\n    token('--color-data-blue-4'),\n    token('--color-data-blue-5'),\n  ];\n\n  return (\n    <VStack gap={3} width=\"min(560px, calc(100vw - 72px))\">\n      <Chart\n        title=\"Online orders by day and time of day\"\n        data={data}\n        xKey=\"day\"\n        height={230}\n        margin={{left: 92}}\n        axes={\n          <>\n            <ChartAxis position=\"bottom\" />\n            <ChartAxis position=\"left\" />\n          </>\n        }\n        series={[\n          heatmapGL({xKey: 'day', yKey: 'window', valueKey: 'count', colorRange, domain}),\n        ]}\n      />\n      <VStack gap={1}>\n        <div aria-hidden=\"true\" style={{height: 12, background: `linear-gradient(90deg in srgb, ${colorRange.join(', ')})`}} />\n        <HStack justify=\"between\">\n          <Text type=\"supporting\">0 orders</Text>\n          <Text type=\"supporting\">50 orders</Text>\n          <Text type=\"supporting\">100 orders</Text>\n        </HStack>\n      </VStack>\n      <details>\n        <summary>View exact order counts</summary>\n        <table>\n          <caption>Sample online orders by day and time of day</caption>\n          <thead>\n            <tr>\n              <th scope=\"col\">Time of day</th>\n              {days.map(day => <th key={day} scope=\"col\">{day}</th>)}\n            </tr>\n          </thead>\n          <tbody>\n            {rows.map(({window, orders}) => (\n              <tr key={window}>\n                <th scope=\"row\">{window}</th>\n                {orders.map((count, index) => <td key={days[index]}>{count}</td>)}\n              </tr>\n            ))}\n          </tbody>\n        </table>\n      </details>\n    </VStack>\n  );\n}",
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
          code: "'use client';\n\nimport * as stylex from '@stylexjs/stylex';\nimport {\n  bar,\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  referenceLine,\n} from '@astryxdesign/charts';\nimport {Card} from '@astryxdesign/core/Card';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Heading, Text} from '@astryxdesign/core/Text';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {\n  colorVars,\n  radiusVars,\n  shadowVars,\n} from '@astryxdesign/core/theme/tokens.stylex';\n\nconst styles = stylex.create({\n  tooltip: {\n    backgroundColor: colorVars['--color-background-surface'],\n    borderWidth: 'var(--border-width)',\n    borderStyle: 'solid',\n    borderColor: colorVars['--color-border'],\n    borderRadius: radiusVars['--radius-container'],\n    boxShadow: shadowVars['--shadow-med'],\n  },\n});\n\n// U.S. Census Bureau, via FRED (ECOMPCTSA), seasonally adjusted.\nconst data = [\n  {quarter: 'Q1', share: 11.7},\n  {quarter: 'Q2', share: 16},\n  {quarter: 'Q3', share: 14.5},\n  {quarter: 'Q4', share: 14.7},\n];\nconst target = 12;\n\nexport default function ChartStyling() {\n  return (\n    <VStack width=\"min(560px, calc(100vw - 72px))\">\n      <Card padding={4}>\n        <VStack gap={4}>\n          <VStack gap={1}>\n            <Heading level={3}>Share of U.S. retail sales online</Heading>\n            <Text color=\"secondary\">\n              2020 · Percentage of total retail sales\n            </Text>\n          </VStack>\n          <Chart\n            data={data}\n            xKey=\"quarter\"\n            yDomain={[0, 20]}\n            height={235}\n            margin={{left: 56}}\n            grid={<ChartGrid horizontal />}\n            axes={\n              <>\n                <ChartAxis position=\"bottom\" />\n                <ChartAxis position=\"left\" formatTick={value => `${value}%`} />\n              </>\n            }\n            legend\n            tooltip={{\n              render: (quarter, values) => (\n                <Card padding={3} xstyle={styles.tooltip}>\n                  <VStack gap={2}>\n                    <Text weight=\"semibold\">{String(quarter)} 2020</Text>\n                    {values.map(({label, formattedValue}) => (\n                      <HStack key={label} gap={3} justify=\"between\">\n                        <Text color=\"secondary\">{label}</Text>\n                        <Text weight=\"semibold\">{formattedValue}</Text>\n                      </HStack>\n                    ))}\n                  </VStack>\n                </Card>\n              ),\n            }}\n            series={[\n              bar('share', {\n                label: 'Online share',\n                color: dataVars['--color-data-categorical-blue'],\n                formatValue: value => `${Number(value).toFixed(1)}%`,\n              }),\n              referenceLine({\n                y: target,\n                label: 'Example target: 12%',\n                color: dataVars['--color-data-neutral'],\n              }),\n            ]}\n          />\n        </VStack>\n      </Card>\n    </VStack>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'U.S. online retail sales reached 16% of total retail sales in Q2 2020, the highest share that year. The dashed line marks a sample 12% target. Source: [U.S. Census Bureau, via FRED](https://fred.stlouisfed.org/series/ECOMPCTSA).',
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
              'See [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography) for text styles.',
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
              'Use `--color-text-secondary`. See [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography).',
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
              'Fill with the series color. Use `--radius-element` on the end away from the baseline and apply [shared corner limit](/docs/visualization-foundations?tab=guidelines#chart-styling-corner-radius-limits). Keep the baseline square and the bar length unchanged.',
            ],
            [
              'Area',
              'Fill with the series color at 30% opacity, or fade from 30% at the top to transparent at the baseline. Outline the top edge only in the series color.',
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
              'Use `--color-text-secondary`. See [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography).',
            ],
            [
              'Filled keys',
              'Match the series color and any non-color cue. Use `--radius-element` within [shared corner limit](/docs/visualization-foundations?tab=guidelines#chart-styling-corner-radius-limits). An 8 × 8 px key with 4 px corners becomes a circle. To keep it a rounded square, use a radius below half its width.',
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
              'Tooltip card',
              'Show the tooltip as a card above the chart. Use an Astryx `Card` with `--color-background-surface`, `--color-border`, `--radius-container`, and `--shadow-med` for the same surface treatment as `HoverCard`.',
            ],
            [
              'Text',
              'Show exact values and units. Use `--color-text-primary` for the title and values and `--color-text-secondary` for series labels. See [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography).',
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
              'Target, threshold, or reference line',
              'Use `--color-data-neutral` and a distinct line style. Label the target or threshold value. See [Reference guidance](/docs/visualization-foundations?tab=guidelines#color-sets-reference-color) for usage and [Reference colors](/docs/visualization-references#reference) for the token.',
            ],
            [
              'Annotation labels',
              'Use `--color-text-secondary`. Put reference line labels inside the plot at the end of the line. See [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography).',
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
      id: 'implementation-use-astryx-data-colors-in-chart-renderers',
      title: 'Use Astryx data colors in chart renderers',
      content: [
        {
          type: 'prose',
          text: '*Give chart renderers the Astryx data colors: *`*dataVars*`* or raw CSS variables for SVG and DOM renderers such as Recharts and D3, and resolved values from *`*useTheme().token()*`* for Canvas and configuration-driven renderers such as Vega-Lite.*',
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
          text: 'Check custom colors with the same [Accessibility](/docs/visualization-foundations?tab=accessibility) guidance as the supplied colors.',
        },
      ],
    },
    {
      id: 'implementation-assign-colors-to-numeric-ranges',
      title: 'Assign colors to numeric ranges',
      content: [
        {
          type: 'prose',
          text: '**Assign the blue stops to request-count ranges**',
        },
        {
          type: 'code',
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
          type: 'prose',
          text: '**Select colors for the current mode**',
        },
        {
          type: 'code',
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
          text: 'Use the same tokens in every renderer: CSS references for SVG and DOM, and resolved values for Canvas and Vega-Lite config. `recharts-chart-styling` applies them to a complete Recharts chart and tooltip.',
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
          text: "A tooltip rendered in a portal must receive the chart's theme and stylesheets: a different root does not always have the same tokens. `data-colors-in-renderers` describes these delivery boundaries.",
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
          text: 'This bar chart applies the tokens from [Chart styling](/docs/visualization-foundations?tab=guidelines#chart-styling): secondary labels, a quiet grid under a strong axis, a dashed neutral target above rounded bars, a hover band, and a themed tooltip. Render it inside the active `Theme` after your Astryx and Recharts setup. It keeps its series assignment when the theme changes, and the resolved colors follow the theme.',
        },
        {
          type: 'prose',
          text: 'Some renderer props, such as a Recharts bar `radius`, take a number of pixels, while a token length such as `--radius-element` can be in rem or another CSS unit. Let the browser lay out the length in the chart, as `recharts-chart-styling` shows, instead of converting it by hand.',
        },
        {
          type: 'prose',
          text: 'For a dashed reference key in Recharts, use a `Curve` with the same stroke and dash pattern as the reference line.',
        },
        {
          type: 'prose',
          text: '**RevenueChart.tsx: a themed Recharts bar chart**',
        },
        {
          type: 'code',
          lang: 'tsx',
          code: "'use client';\n\nimport {useLayoutEffect, useRef, useState} from 'react';\nimport {\n  Bar,\n  BarChart,\n  CartesianGrid,\n  ReferenceLine,\n  ResponsiveContainer,\n  Rectangle,\n  type RectangleProps,\n  Tooltip,\n  XAxis,\n  YAxis,\n} from 'recharts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\nimport {\n  colorVars,\n  radiusVars,\n  typographyVars,\n  typeScaleVars,\n} from '@astryxdesign/core/theme/tokens.stylex';\nimport {RevenueTooltip} from './RevenueTooltip';\n\nfunction boundedChartRadius(radius: number, width: number, height: number) {\n  if (![radius, width, height].every(Number.isFinite)) return 0;\n  return Math.floor(Math.max(0, Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2)));\n}\n\ntype Quarter = {quarter: string; revenue: number};\n\nconst series = dataVars['--color-data-categorical-blue'];\nconst tick = {\n  fill: colorVars['--color-text-secondary'],\n  fontFamily: typographyVars['--font-family-body'],\n  fontSize: typeScaleVars['--text-body-size'],\n};\n\nexport function RevenueChart({data}: {data: Quarter[]}) {\n  const probe = useRef<HTMLSpanElement>(null);\n  const [radius, setRadius] = useState(0);\n  // Synchronize with the probe's layout. It is as wide as --radius-element,\n  // so a theme, mode, or font-size change resizes it.\n  useLayoutEffect(() => {\n    const observer = new ResizeObserver(([entry]) =>\n      setRadius(entry.contentRect.width),\n    );\n    observer.observe(probe.current!);\n    return () => observer.disconnect();\n  }, []);\n  const roundedBar = (props: RectangleProps) => {\n    const r = boundedChartRadius(radius, Number(props.width ?? 0), Number(props.height ?? 0));\n    return <Rectangle {...props} radius={[r, r, 0, 0]} />;\n  };\n  return (\n    <div style={{position: 'relative', height: 280}}>\n      <span\n        ref={probe}\n        aria-hidden\n        style={{\n          position: 'absolute',\n          visibility: 'hidden',\n          width: radiusVars['--radius-element'],\n        }}\n      />\n      <ResponsiveContainer>\n        <BarChart\n          data={data}\n          accessibilityLayer\n          title=\"Quarterly revenue\"\n          desc=\"Revenue by quarter in thousands of dollars\">\n          <CartesianGrid\n            stroke={colorVars['--color-border']}\n            vertical={false}\n          />\n          <ReferenceLine\n            y={150}\n            stroke={dataVars['--color-data-neutral']}\n            strokeWidth={2}\n            strokeDasharray=\"6 4\"\n            label={{value: 'Target 150', position: 'insideTopRight', ...tick}}\n          />\n          <XAxis\n            dataKey=\"quarter\"\n            tick={tick}\n            tickLine={false}\n            axisLine={{stroke: colorVars['--color-border-emphasized']}}\n          />\n          <YAxis tick={tick} tickLine={false} axisLine={false} />\n          <Tooltip\n            isAnimationActive={false}\n            cursor={{fill: colorVars['--color-overlay-hover'], stroke: 'none', radius: 0}}\n            content={RevenueTooltip}\n          />\n          <Bar\n            dataKey=\"revenue\"\n            fill={series}\n            shape={roundedBar}\n            isAnimationActive={false}\n          />\n        </BarChart>\n      </ResponsiveContainer>\n    </div>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'The figure below applies the title and value text roles. See [Data content](/docs/visualization-layout-and-interactions) for summaries and exact-value alternatives.',
        },
        {
          type: 'prose',
          text: '**RevenueFigure.tsx: the chart with its title, summary, and values**',
        },
        {
          type: 'code',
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
          text: "Pass a component as the [Recharts Tooltip](https://recharts.github.io/en-US/api/Tooltip/) `content` to give the tooltip Astryx's surface, type, and spacing. `Use an Astryx Card for the surface and container radius, Text for the text roles, and VStack for` the gap between rows.",
        },
        {
          type: 'prose',
          text: 'When rendering chart labels with Astryx `Text`, set `--color-text-secondary` explicitly where needed: `type="label"` defaults to primary text, while `type="supporting"` defaults to secondary. Use primary text for titles and exact values.',
        },
        {
          type: 'prose',
          text: '**RevenueTooltip.tsx: a tooltip card with a title, label, and value**',
        },
        {
          type: 'code',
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
    {
      id: 'accessibility-never-rely-on-color-alone',
      title: 'Never rely on color alone',
      content: [
        {
          type: 'prose',
          text: 'Pair color with a label, pattern, line style, or marker shape. Use the same cue for the category in the chart, legend, and detail view.',
        },
        {
          type: 'prose',
          text: 'For colors that represent numeric ranges, show the ranges in a legend.',
        },
      ],
    },
    {
      id: 'accessibility-check-color-contrast',
      title: 'Check color contrast',
      content: [
        {
          type: 'prose',
          text: 'Check colors against the chart’s actual background. Very light colors can blend into a light background, and very dark colors can blend into a dark background. More colors do not guarantee more visibly distinguishable levels.',
        },
        {
          type: 'prose',
          text: 'Check text against its actual surface, and meaningful marks against adjacent colors, in each mode you support. [WCAG non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) asks for 3:1 on parts of a graphic needed to understand it, not on every decorative grid line. A tooltip does not excuse an unreadable default view.',
        },
        {
          type: 'prose',
          text: 'Do not use color alone to distinguish zero, unavailable data, or disabled content. See [Data content](/docs/visualization-layout-and-interactions) for labels and exact-value alternatives.',
        },
      ],
    },
    {
      id: 'accessibility-keep-chart-text-readable',
      title: 'Keep chart text readable',
      content: [
        {
          type: 'prose',
          text: "Check primary and secondary text against the actual surface at the smallest chart size you support. Token names do not guarantee the finished chart's contrast.",
        },
        {
          type: 'prose',
          text: 'Do not color tooltip text with the series fill, even when the library does by default. Use a readable text role and a separate swatch.',
        },
      ],
    },
  ],
};

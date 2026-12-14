// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/foundations/data-colors-in-renderers`: pass Astryx
 * data-color tokens to chart renderers by rendering model: SVG and DOM
 * renderers such as Recharts and D3, Canvas, and configuration-driven
 * renderers such as Vega-Lite.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */

export const docs = {
  type: 'generic',
  name: 'data-colors-in-renderers',
  title: 'Use Astryx data colors in chart renderers',
  placement: {parent: 'namespace:foundations', slot: 'guides', order: 10},
  category: 'guide',
  description:
    'Give chart renderers the Astryx data colors: `dataVars` or raw CSS variables for SVG and DOM renderers such as Recharts and D3, and resolved values from `useTheme().token()` for Canvas and configuration-driven renderers such as Vega-Lite.',
  keywords: [
    'dataVars',
    'data tokens',
    'chart colors',
    'dark mode',
    'tree-shaking',
    'recharts theme',
    'd3 color',
    'canvas chart colors',
    'vega-lite colors',
    'chart theme colors',
    'configuration-driven renderer',
    'third-party charts',
  ],

  sections: [
    {
      id: 'choose-a-path',
      title: 'Choose how your chart renderer reads data colors',
      content: [
        {
          type: 'prose',
          text: 'SVG and DOM renderers, such as Recharts and D3, read CSS variables: `dataVars`, or raw `var(--color-data-*)` with prebuilt `astryx.css`. Canvas and configuration-driven renderers, such as Vega-Lite, need concrete colors from `useTheme().token()`.',
        },
        {
          type: 'prose',
          text: 'Astryx has three groups of data colors: 10 categorical colors, 1 neutral, and 9 sequential ramps with 5 steps each. `tokens-data` lists every name and its current value.',
        },
        {
          type: 'table',
          headers: ['Rendering model', 'Read data colors with', 'Section'],
          rows: [
            [
              'SVG and DOM renderers (for example Recharts and D3), in an app that compiles StyleX from source',
              '`dataVars`',
              '[SVG with dataVars](/docs/visualization-foundations?tab=implementation#color-svg-charts-with-datavars)',
            ],
            [
              'SVG and DOM renderers, in an app that loads prebuilt `@astryxdesign/core/astryx.css`',
              '`dataVars`, or raw `var(--color-data-*)` in CSS',
              '[SVG with CSS variables](/docs/visualization-foundations?tab=implementation#color-svg-charts-with-raw-css-variables-and-prebuilt-css)',
            ],
            [
              'Canvas (the Canvas 2D API)',
              '`useTheme().token()` in React, `resolveThemeTokens()` outside React',
              '[Canvas with resolved colors](/docs/visualization-foundations?tab=implementation#color-canvas-charts-in-light-and-dark-mode)',
            ],
            [
              'Configuration-driven renderers: libraries that take colors in a config or spec object (for example Vega-Lite)',
              '`useTheme().token()` in React, `resolveThemeTokens()` outside React',
              '[Configuration-driven renderers](/docs/visualization-foundations?tab=implementation#give-configuration-driven-renderers-resolved-colors)',
            ],
            ['WebGL or another GPU color input', 'Not covered yet', ''],
          ],
        },
        {
          type: 'prose',
          text: 'The browser resolves a CSS variable only where it applies CSS to an element. A string that you give to the [Canvas 2D API](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/fillStyle), put in a config object, or pass to code that computes with colors in JavaScript stays the text `var(...)`, which is not a color.',
        },
        {
          type: 'prose',
          text: 'These examples show how colors reach the renderer, with its default axes and labels. See [Color sets](/docs/visualization-foundations?tab=guidelines#color-sets) for palette choice and [Chart styling](/docs/visualization-foundations?tab=guidelines#chart-styling) for styling.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            "❌ Don't: Give a `dataVars` value or a `var()` string to an API that needs a concrete color. It does not paint the token color.",
            "❌ Don't: Expect a theme stylesheet to define the data-color defaults. A theme emits only the data colors it sets, and every other data color comes from Core.",
          ],
        },
      ],
    },
    {
      id: 'use-datavars',
      title: 'Color SVG charts with dataVars',
      content: [
        {
          type: 'prose',
          text: 'Import `dataVars` from `@astryxdesign/core/theme/dataTokens.stylex` and pass a key to the prop or attribute that sets an SVG or DOM color, such as `fill` on a Recharts `Bar`. Each value is the `var(--color-data-*)` reference for that token.',
        },
        {
          type: 'prose',
          text: '**Recharts bars that use dataVars**',
        },
        {
          type: 'code',
          lang: 'tsx',
          code: "import {Bar, BarChart, XAxis, YAxis} from 'recharts';\nimport {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';\n\nconst quarters = [\n  {quarter: 'Q1', revenue: 128, costs: 82, other: 40},\n  {quarter: 'Q2', revenue: 156, costs: 94, other: 52},\n  {quarter: 'Q3', revenue: 143, costs: 101, other: 47},\n  {quarter: 'Q4', revenue: 184, costs: 112, other: 61},\n];\n\nexport function QuarterlyRechartsChart() {\n  return (\n    <BarChart width={480} height={240} data={quarters}>\n      <XAxis dataKey=\"quarter\" />\n      <YAxis />\n      <Bar dataKey=\"revenue\" fill={dataVars['--color-data-categorical-blue']} />\n      <Bar dataKey=\"costs\" fill={dataVars['--color-data-categorical-orange']} />\n      <Bar dataKey=\"other\" fill={dataVars['--color-data-categorical-purple']} />\n    </BarChart>\n  );\n}",
        },
        {
          type: 'prose',
          text: 'Where the data-color definitions come from depends on how your app builds Astryx:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Prebuilt `astryx.css` defines the full data color group. This is also the setup when StyleX compiles only your own code.',
            'Next.js with `withAstryx()` from `@astryxdesign/build`, under webpack or Turbopack, and the `@astryxdesign/build` PostCSS plugin always define the full group, inside `@layer astryx-base`, below theme overrides.',
            'A graph-based source build, such as the `@astryxdesign/build` Vite plugin or a bare StyleX transform, gets the data colors only from a `dataVars` import. StyleX keeps them as one group: when your code imports any `dataVars` key, the build includes the full group, and when it imports none, the build includes none. It does not keep only the keys you use. The Vite plugin puts the group in `@layer astryx-base`.',
            "A bare StyleX transform with no layer wrapper emits the group with no layer. On the document root, that unlayered default beats a theme's data-color override, so content that inherits from the root, such as a portal, shows the default color instead of the theme's.",
          ],
        },
        {
          type: 'prose',
          text: 'For a source build, use the supported setup in `styling-overview` and the [`@astryxdesign/build` README](https://github.com/meta/astryx/tree/main/packages/build#readme).',
        },
        {
          type: 'prose',
          text: 'The browser resolves each reference for the current theme and color mode, so the chart follows a theme or mode change with no update code.',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            "❌ Don't: Write a `var(--color-data-*)` string by hand in a graph-based source build. Without a `dataVars` import, that build does not define the variable.",
          ],
        },
      ],
    },
    {
      id: 'use-raw-css-variables',
      title: 'Color SVG charts with raw CSS variables and prebuilt CSS',
      content: [
        {
          type: 'prose',
          text: 'When the app loads prebuilt `@astryxdesign/core/astryx.css`, CSS can read `var(--color-data-*)` with no fallback, because that stylesheet defines the full data color group. In any other setup, give each reference an explicit fallback.',
        },
        {
          type: 'prose',
          text: '**chart.css: series colors for D3 bars**',
        },
        {
          type: 'code',
          lang: 'css',
          code: '/* The app loads @astryxdesign/core/astryx.css. */\n.bar-revenue {\n  fill: var(--color-data-categorical-blue);\n}\n.bar-costs {\n  fill: var(--color-data-categorical-orange);\n}\n.bar-other {\n  fill: var(--color-data-categorical-purple);\n}',
        },
        {
          type: 'prose',
          text: '**A reference with a fallback, for apps without astryx.css**',
        },
        {
          type: 'code',
          lang: 'css',
          code: '.bar-revenue {\n  fill: var(--color-data-categorical-blue, <your fallback color>);\n}',
        },
        {
          type: 'prose',
          text: 'Replace the placeholder with a color of your own, or with the current default from `tokens-data`.',
        },
        {
          type: 'prose',
          text: '**D3 bars that use the CSS classes**',
        },
        {
          type: 'code',
          lang: 'ts',
          code: "import {select} from 'd3-selection';\nimport {scaleBand, scaleLinear} from 'd3-scale';\n\ntype Row = {\n  quarter: string;\n  series: 'revenue' | 'costs' | 'other';\n  value: number;\n};\n\nexport function drawQuarterlyBars(svg: SVGSVGElement, rows: Row[]) {\n  const width = 480;\n  const height = 240;\n  const x = scaleBand()\n    .domain(['Q1', 'Q2', 'Q3', 'Q4'])\n    .range([0, width])\n    .padding(0.2);\n  const series = scaleBand()\n    .domain(['revenue', 'costs', 'other'])\n    .range([0, x.bandwidth()]);\n  const y = scaleLinear().domain([0, 200]).range([height, 0]);\n\n  select(svg)\n    .attr('viewBox', `0 0 ${width} ${height}`)\n    .attr('role', 'img')\n    .attr('aria-label', 'Revenue, costs, and other spending by quarter')\n    .selectAll('rect')\n    .data(rows)\n    .join('rect')\n    .attr('class', row => `bar-${row.series}`)\n    .attr('x', row => (x(row.quarter) ?? 0) + (series(row.series) ?? 0))\n    .attr('width', series.bandwidth())\n    .attr('y', row => y(row.value))\n    .attr('height', row => height - y(row.value));\n}",
        },
        {
          type: 'prose',
          text: 'Like `dataVars`, these references follow theme and mode changes in the browser. When D3 must compute with a color, for example with `d3-interpolate` or `color()` from `d3-color`, it needs a color string that `d3-color` can parse.',
        },
        {
          type: 'prose',
          text: '[`d3-color`](https://d3js.org/d3-color) reads CSS Color Module Level 3 strings, such as hex, comma-separated `rgb(r, g, b)`, and named colors. It returns `null` for `var(...)` and for newer syntax, such as `oklch(...)` or `rgb(0 90 78)`. A resolved value from `useTheme().token()` keeps the syntax the theme wrote, so check that `color()` does not return `null` before D3 computes with it.',
        },
      ],
    },
    {
      id: 'draw-canvas-with-resolved-colors',
      title: 'Color Canvas charts in light and dark mode',
      content: [
        {
          type: 'prose',
          text: 'In a React component, call `useTheme()` and read each data color with `token()`. It returns the concrete value for the nearest `Theme` and its color mode. Draw again when that value changes.',
        },
        {
          type: 'prose',
          text: '**Canvas bars that use resolved colors**',
        },
        {
          type: 'code',
          lang: 'tsx',
          code: "'use client';\n\nimport {useEffect, useRef} from 'react';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst revenue = [128, 156, 143, 184];\nconst target = 150;\n\nexport function QuarterlyCanvasChart() {\n  const canvasRef = useRef<HTMLCanvasElement>(null);\n  const {token} = useTheme();\n  const barColor = token('--color-data-categorical-blue');\n  const targetColor = token('--color-data-neutral');\n\n  // Synchronize the canvas bitmap with the resolved colors.\n  useEffect(() => {\n    const context = canvasRef.current?.getContext('2d');\n    if (!context) {\n      return;\n    }\n    context.clearRect(0, 0, 480, 240);\n    context.fillStyle = barColor;\n    revenue.forEach((value, index) => {\n      context.fillRect(40 + index * 110, 240 - value, 60, value);\n    });\n    context.strokeStyle = targetColor;\n    context.lineWidth = 2;\n    context.setLineDash([6, 4]);\n    context.beginPath();\n    context.moveTo(0, 240 - target);\n    context.lineTo(480, 240 - target);\n    context.stroke();\n  }, [barColor, targetColor]);\n\n  return (\n    <canvas\n      ref={canvasRef}\n      width={480}\n      height={240}\n      role=\"img\"\n      aria-label=\"Revenue by quarter: Q1 128, Q2 156, Q3 143, Q4 184. Target 150.\"\n    />\n  );\n}",
        },
        {
          type: 'prose',
          text: 'A resolved value is a copy for one theme and one mode. `useTheme()` returns a new `token` function and `tokens` object when the theme or mode changes, so an effect that depends on the colors runs again. A canvas keeps its old pixels until you draw again ([Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)).',
        },
        {
          type: 'prose',
          text: "Resolved values are the theme's root values: the theme's `adaptations` (rules for viewport width, pointer, contrast, or motion) do not change them. Outside React, call `resolveThemeTokens()` with the theme and the mode, and call it again when the mode changes. `non-css-processing` shows both resolvers.",
        },
      ],
    },
    {
      id: 'configure-vega-lite',
      title: 'Give configuration-driven renderers resolved colors',
      content: [
        {
          type: 'prose',
          text: 'A configuration-driven renderer takes colors as strings in a config or spec object, where the browser does not resolve CSS variables. Give it resolved values from `useTheme().token()`, as this Vega-Lite example does in `config.range.category`.',
        },
        {
          type: 'prose',
          text: 'How a renderer applies changed colors depends on the library. Vega-Lite reads `config` when it compiles a spec, so the example compiles again and creates a new Vega `View` when the colors change.',
        },
        {
          type: 'prose',
          text: '**Vega-Lite bars that use resolved colors**',
        },
        {
          type: 'code',
          lang: 'tsx',
          code: "'use client';\n\nimport {useEffect, useMemo, useRef} from 'react';\nimport {parse, View} from 'vega';\nimport {compile, type TopLevelSpec} from 'vega-lite';\nimport {useTheme} from '@astryxdesign/core/theme';\n\nconst spec: TopLevelSpec = {\n  $schema: 'https://vega.github.io/schema/vega-lite/v6.json',\n  description: 'Revenue, costs, and other spending for Q1 and Q2',\n  width: 400,\n  height: 200,\n  data: {\n    values: [\n      {quarter: 'Q1', series: 'revenue', value: 128},\n      {quarter: 'Q1', series: 'costs', value: 82},\n      {quarter: 'Q1', series: 'other', value: 40},\n      {quarter: 'Q2', series: 'revenue', value: 156},\n      {quarter: 'Q2', series: 'costs', value: 94},\n      {quarter: 'Q2', series: 'other', value: 52},\n    ],\n  },\n  mark: 'bar',\n  encoding: {\n    x: {field: 'quarter', type: 'nominal'},\n    xOffset: {field: 'series', sort: ['revenue', 'costs', 'other']},\n    y: {field: 'value', type: 'quantitative'},\n    color: {\n      field: 'series',\n      type: 'nominal',\n      sort: ['revenue', 'costs', 'other'],\n    },\n  },\n};\n\nexport function QuarterlyVegaChart() {\n  const containerRef = useRef<HTMLDivElement>(null);\n  const {token} = useTheme();\n  const config = useMemo(\n    () => ({\n      range: {\n        category: [\n          token('--color-data-categorical-blue'),\n          token('--color-data-categorical-orange'),\n          token('--color-data-categorical-purple'),\n        ],\n      },\n    }),\n    [token],\n  );\n\n  // Synchronize the Vega view with the compiled spec and its colors.\n  useEffect(() => {\n    if (!containerRef.current) {\n      return;\n    }\n    const view = new View(parse(compile(spec, {config}).spec), {\n      container: containerRef.current,\n      renderer: 'canvas',\n    });\n    view.runAsync();\n    return () => {\n      view.finalize();\n    };\n  }, [config]);\n\n  return <div ref={containerRef} />;\n}",
        },
        {
          type: 'prose',
          text: "Vega-Lite merges `config` into the Vega spec that [`compile()`](https://vega.github.io/vega-lite/usage/compile.html) returns, and a running `View` has no call to replace it. Call [`view.finalize()`](https://vega.github.io/vega/docs/api/view/#view_finalize) on the old view. A new view starts with new signal values, so restore any zoom or selection your product keeps in Vega signals. As with Canvas, the colors are the theme's root values.",
        },
      ],
    },
  ],
};

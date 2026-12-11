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
      id: 'guidelines-overview',
      title: 'Overview',
      content: [
        {
          type: 'prose',
          text: 'Choose data colors and style charts with Astryx’s tokens.',
        },
        {
          type: 'prose',
          text: 'See [Data Visualization - Reference](/docs/visualization-references) for token details.',
        },
        {
          type: 'prose',
          text: 'See [Anatomy](/docs/visualization-chart-types-and-anatomy) for chart-part usage and [Layouts & Interactions](/docs/visualization-layout-and-interactions) for behavior and data presentation.',
        },
      ],
    },
    {
      id: 'guidelines-use-colors-across-themes',
      title: 'Use colors across themes',
      content: [
        {
          type: 'prose',
          text: 'Use the app’s selected theme and its colors for the current light or dark mode. A mode change should not change which category or value range a color represents.',
        },
        {
          type: 'prose',
          text: 'For a scale, keep the same stop positions, numeric ranges, and legend order in both modes. Switch to the corresponding colors; do not automatically invert them or reverse the scale.',
        },
        {
          type: 'prose',
          text: 'In Core’s default data colors, the colored ramps use the same hex values in light and dark mode. The gray ramp and neutral reference color use different values. Themes can override these defaults; the data-color tokens do not automatically use a theme’s separate tonal palette.',
        },
      ],
    },
    {
      id: 'guidelines-custom-colors',
      title: 'Custom colors',
      content: [
        {
          type: 'prose',
          text: 'To customize your chart colors, choose from the selected theme’s color palette. Keep each color’s meaning consistent, and use the corresponding light or dark palette colors when the mode changes.',
        },
        {
          type: 'prose',
          text: 'Follow the [Accessibility](/docs/visualization-foundations?tab=accessibility) guidance when choosing colors. See [Use your own colors](/docs/visualization-foundations?tab=implementation#use-your-own-colors) for implementation.',
        },
        {
          type: 'prose',
          text: 'Use the table below to help you choose the right color set for your data.',
        },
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
              'Show a status',
              '[Semantic](/docs/visualization-foundations?tab=guidelines#color-sets-semantic)',
            ],
            [
              'Show a target, threshold, or comparison value',
              '[Reference](/docs/visualization-foundations?tab=guidelines#color-sets-reference)',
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
      ],
    },
    {
      id: 'guidelines-color-sets',
      title: 'Color sets',
      content: [
        {
          type: 'heading',
          level: 4,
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
          text: 'See [Categorical token reference](/docs/visualization-references#categorical) for the colors.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Compare revenue and costs',
        },
        {
          type: 'prose',
          text: '![](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Revenue and costs keep their assigned colors across charts, filtering, and reordering.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Sequential',
        },
        {
          type: 'prose',
          text: 'Use a sequential palette to show how values vary from low to high.',
        },
        {
          type: 'prose',
          text: '**Legend:** Use an ordered color strip for a continuous scale, or stepped bands for grouped ranges. Label values or ranges and the unit.',
        },
        {
          type: 'prose',
          text: '**Use the existing stops** when the five supplied colors give you enough levels.',
        },
        {
          type: 'prose',
          text: '**Generate additional stops** when you need more levels between the existing colors. Extend the selected theme’s palette using its recorded recipe and colors. Matching endpoints alone does not preserve existing middle colors. See [Generate additional stops](/docs/visualization-foundations?tab=implementation#assign-colors-to-numeric-ranges-generate-additional-stops) for setup and code.',
        },
        {
          type: 'prose',
          text: 'See [Sequential token reference](/docs/visualization-references#sequential) for the nine color ramps.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'prose',
          text: 'Use a sequential ramp whenever color shows one measure from less to more, such as a rate on a map or a count in a grid.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Geographic map',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Geographic map](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Color shows a rate or percentage for each area. Compare standardized rates, not raw totals that follow population. About five bands is typical.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Performance table',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Performance table](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Color shows page-load time, with larger values in later bins. Show the time and unit. Slower is a numeric direction, not a pass/fail color.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Click-density grid',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Click-density grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Color shows number of clicks in each equally sized region. Use the same observation window and cell size. Show the count ranges.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Ordered usage tiers',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Ordered usage tiers](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Color shows very low through very high usage. If bars show team counts, color shows only the tier. Label both measures.',
        },
        {
          type: 'prose',
          text: 'When the series are ordered steps of one measure, such as usage tiers, use one sequential ramp instead of several categorical colors.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Resource-utilization table',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Resource-utilization table](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Color shows percent of available CPU, storage, or memory used. Use a consistent 0-100% range. A separate threshold decides whether action is needed.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Request counts',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Request counts](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Cell shading shows request counts, with labeled numeric ranges and exact counts available.',
        },
        {
          type: 'prose',
          text: 'A heatmap is a display method: its data calls for a sequential or diverging scale, not a separate set of opacity tokens.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Reference',
        },
        {
          type: 'prose',
          text: 'Use `--color-data-neutral` for a target, threshold, or comparison value. Draw reference lines dashed and label their values. Gray 1–5 belong to the sequential gray ramp, not a separate reference palette.',
        },
        {
          type: 'prose',
          text: '**Legend:** Label a reference line directly with its name and value. If it appears in a legend, use a key with the same line treatment.',
        },
        {
          type: 'prose',
          text: 'See [Reference token](/docs/visualization-references#reference) for the comparison color.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Compare revenue with a target',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Compare revenue with a target](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'A dashed neutral line reads “Target 150” beside the revenue bars.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Semantic',
        },
        {
          type: 'prose',
          text: 'Use color to show a status, such as positive, warning, or negative, and state the status in text.',
        },
        {
          type: 'prose',
          text: '**Legend:** Use a labeled legend key for each status, such as “On track,” “Needs attention,” or “Over budget.”',
        },
        {
          type: 'prose',
          text: 'See [Status color examples](/docs/visualization-foundations?tab=guidelines#color-sets-semantic) for token choices.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Show budget status',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show budget status](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'A bar labeled “Over budget” uses the negative color; labels make the status clear.',
        },
        {
          type: 'heading',
          level: 4,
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
          text: 'See [Diverging color examples](/docs/visualization-references#diverging) for the Warm / Cold and Negative / Positive sets.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Compare values above and below a target',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Compare values above and below a target](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Different hues show values above and below a labeled target. Choose the colors to match what the chart measures: spending below budget can be a good result, while revenue below target can be a poor result.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Spectrum',
        },
        {
          type: 'prose',
          text: 'Use a sequence of multiple hues to show values progressing from low to high.',
        },
        {
          type: 'prose',
          text: '**Legend:** Use the ordered color legend described under [Sequential](/docs/visualization-foundations?tab=guidelines#color-sets-sequential); label numeric values or ranges, not the hue names.',
        },
        {
          type: 'prose',
          text: 'See [Spectrum color examples](/docs/visualization-references#sequential) for the Yellow–green–blue and Yellow–orange–red sets.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Daily rainfall by weather station',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Daily rainfall by weather station](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'A grid compares daily rainfall at weather stations over one week. Yellow–green–blue bands show rainfall in millimeters. The stepped legend labels eight ranges: 0–5, 5–10, 10–20, 20–30, 30–40, 40–60, 60–80, and 80+ mm. Each boundary starts the next range.',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Hourly electricity use by building',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Hourly electricity use by building](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'A grid compares hourly electricity use across office buildings during one day. Yellow–orange–red bands show energy use in kilowatt-hours. The stepped legend labels eight ranges: 0–10, 10–20, 20–30, 30–40, 40–50, 50–60, 60–70, and 70+ kWh. Each boundary starts the next range.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Heatmap',
        },
        {
          type: 'prose',
          text: 'Use cell colors to show how values vary across a table or grid. For an ordered measure, follow the [Sequential](/docs/visualization-foundations?tab=guidelines#color-sets-sequential) guidance and choose the number of steps the heatmap needs. For values on either side of a midpoint, use a [Diverging](/docs/visualization-foundations?tab=guidelines#color-sets-diverging) scale. Do not define a fixed token for every heatmap step.',
        },
        {
          type: 'prose',
          text: '**Legend:** Use the legend for the underlying sequential or diverging scale, not a separate key for every cell.',
        },
        {
          type: 'table',
          headers: ['Scale input', 'How to use it'],
          rows: [
            [
              'Start color',
              'The color for the low end of the scale. It can come from a theme token.',
            ],
            [
              'End color',
              'The color for the high end of the scale. It can come from a theme token.',
            ],
            [
              'Number of steps',
              'Generate the intermediate colors for the number of ranges the heatmap needs. Keep the value ranges and legend in agreement.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'For theme and mode behavior, follow [Use colors across themes](/docs/visualization-foundations?tab=guidelines#use-colors-across-themes). The same steps apply to a heatmap.',
        },
        {
          type: 'heading',
          level: 5,
          text: 'Examples',
        },
        {
          type: 'heading',
          level: 6,
          text: 'Show values in a grid',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'prose',
          text: 'Choose start and end colors, then generate the intermediate colors for the number of heatmap steps.',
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
          text: 'Chart surface',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Chart in a default Card',
              'Use the Card’s default background.\nRound the outer card, not the plot area inside it.\nShape:\ncontainer radius\nSpacing:\nspacing step 4 padding inside the chart container',
            ],
            [
              'Title and description block',
              'Keep the title and its description together.\nSpacing:\n4px from title to description; spacing step 4 to the plot',
            ],
            [
              'Chart on an existing surface',
              'Match the existing surface. Keep the plot transparent when no separate background is needed.\nSpacing:\nUse the containing layout’s spacing.',
            ],
            [
              'Plot area',
              'Keep the plot rectangular inside its containing surface.\nShape:\nno corner rounding\nSpacing:\nPlot margins depend on the renderer and label space.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#chart-surface) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Typography',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Text', 'Guidance'],
          rows: [
            [
              'Font family',
              'body font\nUse the active theme’s body font and regular UI text size.',
            ],
            [
              'Title',
              'primary text color\nAstryx Heading; choose a style that fits the page hierarchy\nUse primary text for the title.',
            ],
            [
              'Exact values',
              'primary text color\nUse primary text for exact values.',
            ],
            [
              'Subtitle',
              'secondary text color\nbody text size\nUse secondary text for these supporting labels.',
            ],
            [
              'Tick labels and axis titles',
              'secondary text color\nbody text size\nUse secondary text for these supporting labels.',
            ],
            [
              'Legend labels',
              'secondary text color\nbody text size\nUse the regular UI text size for legend labels.',
            ],
            [
              'Tooltip text',
              'Title and values: primary text color. Series labels: secondary text color\nbody text size; title and key values in semibold weight\nUse semibold for tooltip titles and key values.',
            ],
            [
              'Reference line label',
              'secondary text color\nbody text size\nUse the regular UI text size for supporting labels.',
            ],
            [
              'Annotation labels',
              'secondary text color\nbody text size\nUse the regular UI text size for supporting labels.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#typography) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Axes and gridlines',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Axis line and zero line',
              'Keep the axis and zero line visually stronger than the grid.\nSpacing:\nPosition follows the chart domain.',
            ],
            [
              'Tick labels and axis titles',
              'See [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography) for text style.\nSpacing:\nspacing step 2 between a label and its axis',
            ],
            [
              'Other grid lines',
              'Use quieter guides so the axis stays distinct.\nSpacing:\nPosition follows the data scale.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#axes-and-gridlines) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Chart marks',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            ['Line', 'Series token, 2px stroke.'],
            [
              'Dots on a line',
              'Use the series token fill.\nShape:\nCircular; 3px radius',
            ],
            [
              'Hovered point',
              'Use a surface background color fill and a 2px stroke in the series color.\nShape:\nCircular; 4px dot',
            ],
            [
              'Bar',
              'Use the series token fill. Round the end away from the baseline and keep the baseline square. Apply the [shared corner limit](/docs/visualization-foundations?tab=guidelines#chart-styling-corner-radius-limits); this changes the corners, not the bar’s length.\nShape:\nelement radius',
            ],
            [
              'Area',
              'Series token fill at 30% opacity, or a gradient from 30% at the top to transparent at the baseline. A 2px outline in the series color on the top edge only.\nShape:\nFollows the data shape',
            ],
            [
              'Layer order',
              'From bottom to top: bars, reference ranges, confidence bands, reference and target lines, lines, then error bars.',
            ],
            [
              'Hover region on bar charts',
              'A translucent overlay on the hovered band. It does not replace a series color.\nKeep the hover highlight rectangular.\nShape:\nno corner rounding',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#chart-marks) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Legends',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Legend labels',
              'Use secondary text for these supporting labels.\nSee [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography) for text style.\nSpacing:\nspacing step 3 between items; spacing step 1 from key to label; spacing step 4 to the plot',
            ],
            [
              'Filled legend keys',
              'Match the series color and non-color cue. Apply the [shared corner limit](/docs/visualization-foundations?tab=guidelines#chart-styling-corner-radius-limits). An 8×8px key with 4px corners becomes a circle; use a smaller visual cap when the key needs to remain a rounded square.\nShape:\nelement radius\nSpacing:\n—',
            ],
            [
              'Line and point legend keys',
              'Use the same line, dash pattern, or point shape as the plotted mark.\nShape:\nMatches plotted mark\nSpacing:\n—',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#legends) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Tooltips',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Tooltip background and border',
              'The tooltip reads as a card above the chart.\nRender the tooltip in an Astryx Card with container radius, like HoverCard.\nmedium shadow\nShape:\ncontainer radius\nSpacing:\nspacing step 3 padding; spacing step 2 between rows',
            ],
            [
              'Tooltip text',
              'Use readable text roles for the tooltip’s labels and values.\nSee [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography) for text style.\nSpacing:\n—',
            ],
            [
              'Tooltip keys',
              'Repeat its non-color cue too.\nShape:\nMatches plotted mark\nSpacing:\n—',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#tooltips) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
          text: 'Annotations',
        },
        {
          type: 'prose',
          text: '![Image placeholder for Show values in a grid](/images/chart-example-placeholder.png)',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Target, threshold, or reference line',
              'Label the target or threshold value and use a distinct line treatment. See [Reference](/docs/visualization-foundations?tab=guidelines#color-sets-reference).',
            ],
            [
              'Reference line label',
              'Use secondary text for these supporting labels.\nSee [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography) for text style.',
            ],
            [
              'Annotation labels',
              'Use secondary text for supporting annotation labels.\nSee [Typography](/docs/visualization-foundations?tab=guidelines#chart-styling-typography) for text style.',
            ],
            [
              'Uncertainty: error bars or a confidence band',
              'Error bars in primary text color. A band in the series color at 15% opacity',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'See the [token reference](/docs/visualization-references#annotations) for this element’s tokens, spacing, and light/dark colors.',
        },
        {
          type: 'heading',
          level: 4,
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

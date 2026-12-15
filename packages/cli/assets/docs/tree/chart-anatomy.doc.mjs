// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-anatomy`: the parts of a chart and what each does: title and subtitle, text alternative, axes and grid, legends, tooltips, and annotations.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-anatomy',
  title: 'Anatomy',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 6},
  category: 'guide',
  description:
    'What each part of a chart does: the title and subtitle, the text alternative, axes and grid lines, the legend, the tooltip, annotations, and the data marks.',
  keywords: [
    'chart title',
    'chart subtitle',
    'axes',
    'grid lines',
    'legend',
    'annotations',
    'reference range',
  ],
  sections: [
    {
      title: 'Anatomy',
      content: [
        {
          type: 'code',
          lang: 'tsx',
          label: 'Annotated chart',
          code: "'use client';\n\n/**\n * @file Pairs the numbered anatomy key with a real chart and its details.\n * @input Illustrative weekly orders and a reference target.\n * @output A chart with anchored callouts and an accessible detail trigger.\n * @position Live example in the Data visualization anatomy guide.\n */\n\nimport * as stylex from '@stylexjs/stylex';\nimport {\n  Chart,\n  ChartAxis,\n  ChartGrid,\n  ChartLegend,\n  bar,\n  line,\n  referenceLine,\n  useChart,\n  useChartColors,\n} from '@astryxdesign/charts';\nimport {Button} from '@astryxdesign/core/Button';\nimport {HoverCard} from '@astryxdesign/core/HoverCard';\nimport {HStack, VStack} from '@astryxdesign/core/Layout';\nimport {Text} from '@astryxdesign/core/Text';\nimport {colorVars} from '@astryxdesign/core/theme/tokens.stylex';\n\nconst title = 'Weekly orders by sales channel';\nconst subtitle = 'June 1–28 · Weekly target: 80 orders per channel';\nconst data = [\n  {week: 'Jun 1', online: 35, store: 23},\n  {week: 'Jun 8', online: 47, store: 39},\n  {week: 'Jun 15', online: 66, store: 45},\n  {week: 'Jun 22', online: 71, store: 59},\n];\nconst detailIndex = 2;\nconst target = 80;\nconst styles = stylex.create({\n  overlay: {pointerEvents: 'none'},\n  leader: {stroke: colorVars['--color-text-accent'], strokeWidth: 1},\n  pin: {fill: colorVars['--color-text-accent']},\n  badge: {\n    fill: colorVars['--color-background-surface'],\n    stroke: colorVars['--color-text-accent'],\n    strokeWidth: 1.5,\n  },\n  digit: {\n    fill: colorVars['--color-text-accent'],\n    fontSize: 12,\n    fontWeight: 600,\n    textAnchor: 'middle',\n  },\n});\n\nfunction NumberMark({number}: {number: number}) {\n  return (\n    <>\n      <circle r={10} {...stylex.props(styles.badge)} />\n      <text y={4} {...stylex.props(styles.digit)}>\n        {number}\n      </text>\n    </>\n  );\n}\n\nfunction LabelMark({number}: {number: number}) {\n  return (\n    <svg aria-hidden=\"true\" width={24} height={24} viewBox=\"-12 -12 24 24\">\n      <NumberMark number={number} />\n    </svg>\n  );\n}\n\nfunction PlotCallouts() {\n  const {width, height, xScale, yScale} = useChart();\n  if (width < 100 || !('bandwidth' in xScale)) {\n    return null;\n  }\n  const center = (week: string) => (xScale(week) ?? 0) + xScale.bandwidth() / 2;\n  const detail = {\n    px: center(data[detailIndex].week),\n    py: yScale(data[detailIndex].store),\n  };\n  const mark = {px: center(data[1].week), py: yScale(data[1].online)};\n  const gridX = Math.max(10, width * 0.1);\n  const targetX = Math.max(36, width * 0.32);\n  const callouts = [\n    {number: 3, x: 19, y: height - 20, px: 0, py: height},\n    {number: 4, x: gridX, y: yScale(60) - 23, px: gridX, py: yScale(60)},\n    {\n      number: 6,\n      x: detail.px + 24,\n      y: detail.py + 23,\n      px: detail.px,\n      py: detail.py,\n    },\n    {\n      number: 7,\n      x: targetX,\n      y: yScale(target) - 23,\n      px: targetX,\n      py: yScale(target),\n    },\n    {number: 8, x: mark.px - 19, y: mark.py + 27, px: mark.px, py: mark.py + 8},\n  ];\n  return (\n    <g aria-hidden=\"true\" {...stylex.props(styles.overlay)}>\n      {callouts.map(({number, x, y, px, py}) => (\n        <g key={number}>\n          <line\n            x1={x}\n            y1={y}\n            x2={px}\n            y2={py}\n            {...stylex.props(styles.leader)}\n          />\n          <circle cx={px} cy={py} r={2} {...stylex.props(styles.pin)} />\n          <g transform={`translate(${x},${y})`}>\n            <NumberMark number={number} />\n          </g>\n        </g>\n      ))}\n    </g>\n  );\n}\n\nexport default function ChartAnatomy() {\n  const colors = useChartColors();\n  const [onlineColor, storeColor] = colors.categorical(2);\n  const detail = data[detailIndex];\n\n  return (\n    <VStack gap={3} width=\"min(540px, calc(100vw - 88px))\">\n      <VStack gap={1}>\n        <HStack gap={2} vAlign=\"center\">\n          <LabelMark number={1} />\n          <Text type=\"body\" weight=\"semibold\">\n            {title}\n          </Text>\n        </HStack>\n        <HStack gap={2} vAlign=\"center\">\n          <LabelMark number={2} />\n          <Text type=\"supporting\">{subtitle}</Text>\n        </HStack>\n      </VStack>\n      <Chart\n        aria-label={`${title}. ${subtitle}`}\n        data={data}\n        xKey=\"week\"\n        height={220}\n        yDomain={[0, 100]}\n        grid={<ChartGrid horizontal />}\n        axes={\n          <>\n            <ChartAxis position=\"left\" tickCount={5} />\n            <ChartAxis position=\"bottom\" />\n          </>\n        }\n        series={[\n          bar('online', {label: 'Online', color: onlineColor}),\n          line('store', {label: 'In-store', color: storeColor, dots: true}),\n          referenceLine({\n            y: target,\n            label: 'Target: 80 orders',\n            color: colors.semantic.neutral,\n            strokeDasharray: '4 4',\n          }),\n        ]}>\n        <PlotCallouts />\n      </Chart>\n      <HStack gap={3} wrap=\"wrap\" vAlign=\"center\" justify=\"between\">\n        <HStack gap={2} vAlign=\"center\">\n          <LabelMark number={5} />\n          <ChartLegend\n            items={[\n              {label: 'Online', color: onlineColor, type: 'bar'},\n              {label: 'In-store', color: storeColor, type: 'line'},\n            ]}\n          />\n        </HStack>\n        <HoverCard\n          touchTrigger=\"tap\"\n          content={\n            <VStack gap={1}>\n              <HStack gap={2} vAlign=\"center\">\n                <LabelMark number={6} />\n                <Text weight=\"semibold\">Week of June 15</Text>\n              </HStack>\n              <Text>Online: {detail.online} orders</Text>\n              <Text>In-store: {detail.store} orders</Text>\n            </VStack>\n          }>\n          <Button label=\"June 15 details\" size=\"sm\" variant=\"ghost\" />\n        </HoverCard>\n      </HStack>\n    </VStack>\n  );\n}",
        },
        {
          type: 'list',
          style: 'ordered',
          items: [
            "**Title:** names the chart. It is also the chart's accessible name.",
            'Subtitle: describes the chart.',
            'Axes: measures the values and places each category or point in time.',
            'Grid lines: help readers estimate values between axis labels.',
            "Legend: maps each series' color and shape to its name.",
            'HoverCard: shows the exact values for a point in the chart.',
            'Annotation: adds context, such as reference lines, confidence bands, or error bars.',
            'Data marks: the bars, lines, areas, or dots.',
          ],
        },
      ],
      id: 'anatomy',
    },
    {
      title: 'Name and describe the chart',
      content: [
        {
          type: 'prose',
          text: "Set the title as the chart's accessible name and the subtitle as its description through your library's name and description mechanism, not only as visible text. Without a title, `@astryxdesign/charts` generates a name from the series labels and the x key.",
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
            'Say what the chart is about ("Quarterly revenue"), not its type ("Bar chart") as it tells nothing about the data.',
            'Put units, the period, and how to read the chart in the subtitle.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: ['Describe colors ("the blue line"). Describe the data.'],
        },
      ],
      id: 'name-and-describe-the-chart',
    },
    {
      title: 'Give a text alternative',
      content: [
        {
          type: 'prose',
          text: 'For a small chart, use a data table: one row per x value, one column per series, and a caption. A tooltip is not a text alternative. `@astryxdesign/charts` renders a visually hidden data table when data rows × distinct data keys (annotations excluded) is 100 or less. For larger charts, see [how to provide a text alternative](/docs/visualization-layout-and-interactions?tab=guidelines#data-content-large-datasets-and-alternatives).',
        },
        {
          type: 'table',
          headers: ['Chart', 'Table shape'],
          rows: [
            [
              'Charts whose series share an x-axis, such as bar, line, and area charts',
              'One row per x value and one column per series, with a caption.',
            ],
            [
              'Scatter charts',
              'One row per record, with both measures, and its group when color or shape marks one.',
            ],
            [
              'Candlestick charts',
              'One row per period, with all four values: open, high, low, and close.',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: ['Use the same units and locale as the chart.'],
        },
      ],
      id: 'give-a-text-alternative',
    },
    {
      title: 'Axes and grid',
      content: [
        {
          type: 'prose',
          text: 'Axes turn positions into values, and the grid helps readers compare marks against those values. Keep both quieter than the data.',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Axis lines',
              'Show the main axis line to place each category or point in time, usually at the bottom or at zero (when the value domain spans zero) on cartesian charts. Show the secondary axis line when readers compare sizes or read values off the scale. You can hide it when every mark prints its own value, because the axis may then be redundant.',
            ],
            [
              'Zero line',
              'When the y-axis range spans zero, show a zero line so marks grow up and down from it. Its position follows the data. Follow the [axis and gridline styling guidance](/docs/visualization-foundations?tab=guidelines#chart-styling-axes-and-gridlines).',
            ],
            [
              'Tick labels',
              "Labels need room to stay readable. When they don't fit, [make room for labels](/docs/visualization-layout-and-interactions?tab=guidelines#layout-responsiveness-labels-and-available-space) before rotating them.",
            ],
            [
              'Units and formats',
              'Format axis labels for the reader: a unit, a locale-aware number, and abbreviations for large values (for example 1.2M). Use the same format in the axis, the tooltip, and the table.',
            ],
            [
              'Grid',
              'Add grid lines when readers estimate values between axis labels. Draw horizontal lines at the y-axis labels; vertical lines are optional.',
            ],
          ],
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
            'Keep labels horizontal and readable; thin them before rotating them.',
            'State the unit once: in the axis label, subtitle, or tick format.',
            'Start the value axis of a bar chart at zero.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Draw a box of axis lines around the plot.',
            'Show raw unformatted numbers, such as long decimals or unscaled large values.',
            'Drop the value axis unless every mark prints its value.',
          ],
        },
      ],
      id: 'axes-and-grid',
    },
    {
      title: 'Legends',
      content: [
        {
          type: 'prose',
          text: 'Use a legend whenever an encoding needs a key: several series, status colors, or a color ramp. Skip it for a single series; the title names it.',
        },
        {
          type: 'prose',
          text: "Never use color alone to tell series, statuses, or directions apart: each legend item repeats its series' non-color cue.",
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Items',
              'Show one item per data series, in plot order, each pairing a key with the series name as real text and a color swatch. Use the same names as the tooltip and the table.',
            ],
            [
              'Swatches',
              'The legend swatches should match their mark: a square for bars, a short line for lines and areas. Repeat any non-color cue the series uses, such as a dash pattern or marker shape.',
            ],
            [
              'Annotations',
              'Annotations do not need to be shown in the legend as they carry their own labels. When a key helps, add a reference key with the same line treatment. See [how to style reference marks](/docs/visualization-foundations?tab=guidelines#chart-styling-chart-marks).',
            ],
            [
              'Color ramps',
              'Show a legend when using sequential ramps on a single series. See [how to use sequential colors](/docs/visualization-foundations?tab=guidelines#color-sets-sequential).',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Use the [legend styling guidance](/docs/visualization-foundations?tab=guidelines#chart-styling-legends) for placement and swatches.',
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
            'Show series in order when displaying non-categorical data.',
            'Show annotations after series.',
          ],
        },
      ],
      id: 'legends',
    },
    {
      title: 'Tooltips',
      content: [
        {
          type: 'prose',
          text: "Use tooltips for values the plot doesn't print, and keep the key findings readable without it.",
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Grouped: Show one tooltip for every visible series at the hovered x value: the x value as its heading, then one row per series. With a single series, it shows the value alone.',
            'Nearest by x: Snap the tooltip to the x value nearest the pointer. The whole column above an x value is its hover area, so readers need not hit a thin line or a small dot.',
            'Hover indicator: On bars along a category axis, show a translucent band to highlight the hovered column. On lines and areas, use a vertical crosshair to mark the hovered x.',
            "Hover dots: On lines and areas, a dot marks each series' value at the hovered x. Bars get no dots. See the [hover styling guidance](/docs/visualization-foundations?tab=guidelines#chart-styling).",
            "Placement: Snap and fix the tooltip to avoid unnecessary motion from following the pointer. Vertically align it to a point, crosshair or center of a bar and anchor it horizontally. Flip it near the chart's edge.",
            'Focus: The tooltip never takes focus. It is a description of the current position, not a control.',
          ],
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
            'Group all series at the hovered x in one tooltip.',
            'Snap to the nearest x so the hover area is the whole column.',
            'Format values with their units, in the same format as the axis and the table.',
            'Show the series name next to a swatch that repeats the series color and cue.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Show one point at a time when several series share the x value.',
            "Use tooltips to carry the chart's main message; belongs in the title, subtitle, or visible labels.",
            'Put actions or links in a tooltip.',
            'Let a container clip the tooltip.',
          ],
        },
      ],
      id: 'tooltips',
    },
    {
      title: 'Annotations',
      content: [
        {
          type: 'prose',
          text: "Annotations add context the data marks don't carry: a target, a normal range, uncertainty, or an event.",
        },
        {
          type: 'table',
          headers: ['Annotation', 'What it shows', 'Use it for'],
          rows: [
            [
              'Reference line',
              'One value across the plot, usually dashed',
              'A target, threshold, average, or, on the x axis, an event',
            ],
            [
              'Reference range',
              'A shaded span between two values',
              'A normal or acceptable range',
            ],
            [
              'Confidence band',
              'A shaded range around a line, following its values',
              'Forecast or measurement uncertainty over x',
            ],
            [
              'Error bars',
              'A whisker with caps at each point or bar',
              'Uncertainty of single values; lower and upper bounds may differ',
            ],
          ],
        },
        {
          type: 'prose',
          text: "In general, keep annotations out of the legend, the tooltip's series rows, and the series color order. Show a text label with its meaning and value inside the plot. See [how to style and label reference marks](/docs/visualization-foundations?tab=guidelines#chart-styling-chart-marks).",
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
            'Label every reference line and range in words, with its value.',
            'Set annotation labels in a readable text role.',
            'Keep a band or range quieter than the series it surrounds.',
            'Say in the subtitle or table what a band or error bar represents, such as a 95% interval.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            "Use a second data series to draw a target. It's context, not data.",
            'Let a label overlap the marks it explains; move it.',
            'Use color alone to say what an annotation means.',
          ],
        },
      ],
      id: 'annotations',
    },
  ],
};

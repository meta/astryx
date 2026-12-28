// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Chart',
  displayName: 'Chart',
  group: 'Charts',
  category: 'Data Visualization',
  keywords: [
    'chart',
    'graph',
    'plot',
    'visualization',
    'bar chart',
    'line chart',
    'data',
  ],

  usage: {
    description:
      'Chart lays out one or more mark definitions against shared responsive x and y scales. Use it for data visualizations that combine Astryx chart marks, axes, grids, legends, tooltips, and custom interaction layers.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Give the chart a concise title that states what is measured, and use subtitle for the comparison, time range, or other context needed to interpret it.',
      },
      {
        guidance: true,
        description:
          'Name what each axis measures with bottomAxisTitle and leftAxisTitle, units included, such as "Revenue (USD)". Keep each title short enough to fit at phone width: a title that ends in an ellipsis shows in full only on hover or tap, and a keyboard cannot open that tooltip.',
      },
      {
        guidance: true,
        description:
          'Use the same series array for Chart and any directly composed ChartTooltip so labels, colors, and resolved points stay aligned.',
      },
      {
        guidance: true,
        description:
          'Declare how values read once: formatValue on each series and formatXValue on Chart. The tooltip and the hidden data table then show the same text, so pointer and screen reader users read the same values. Two exceptions: when two series read the same data key, the table column follows the first of them, and above 100 data cells a summary of each column replaces the table.',
      },
      {
        guidance: true,
        description:
          "Keep the default straight segments of line() and area() for measured data, so each value reads as a point joined to the next one. A smoothed curve such as `curve: 'monotone'` draws values between the points and reads as decoration.",
      },
      {
        guidance: true,
        description:
          "When a band shows the range of one line, pass `follow(line)` as the band's `series`, such as `band({series: follow(forecast), upper: 'hi', lower: 'lo'})`, and put the same line definition in the chart's series. The band then keeps the line's color, also when the line takes a palette color. Only `follow()` depends on the link resolver code.",
      },
      {
        guidance: true,
        description:
          "When error bars show the interval of one bar series, pass `follow(bar)` as the error bar's `series`, such as `errorBar({series: follow(control), high: 'hi', low: 'lo'})`, and put the same bar definition in the chart's series. Each whisker then sits on its own bar, also when bars are grouped or stacked side by side.",
      },
      {
        guidance: false,
        description:
          'Use color as the only way to distinguish series or communicate status. Pair color with labels, mark shapes, direct annotations, or another visible cue.',
      },
      {
        guidance: false,
        description:
          'Reuse one mark definition object across multiple Chart instances. Mark definitions currently carry per-chart layout metadata and are single-use.',
      },
    ],
    accessibility: [
      {
        name: 'Accessible chart name',
        category: 'Semantics',
        criterion: '1.1.1 Non-text Content',
        requirement: 'Required',
        states: ['All'],
        description:
          'Provide title when a product-specific name is available. Without it, Chart derives a localized name from the primary series labels and xKey.',
      },
      {
        name: 'Data table or summary',
        category: 'Content',
        criterion: '1.1.1 Non-text Content',
        requirement: 'Required for every dataset with value columns',
        states: ['1–100 row × series cells', 'more than 100 cells'],
        description:
          'Chart mirrors small datasets into a visually hidden table. Above 100 cells, a visually hidden summary replaces it: for each column, the number of points, the lowest and highest values with where they occur, and the number of missing values. Individual values are then not reachable as text, so provide a nearby data view when people need them.',
      },
      {
        name: 'Meaningful chart graphics',
        category: 'Color contrast',
        criterion: '1.4.11 Non-text Contrast',
        requirement: '3:1 when the graphic carries information',
        states: ['Light', 'Dark', 'Supported themes'],
        description:
          'Measure meaningful marks and state indicators against their rendered backdrop. Decorative grid lines are not required to meet the non-text threshold.',
      },
      {
        name: 'Tooltip information',
        category: 'Keyboard',
        criterion: '2.1.1 Keyboard and 2.5.1 Pointer Gestures',
        requirement: 'Supplemental only',
        states: ['Tooltip enabled'],
        description:
          'Do not make hover-only tooltip content the only way to obtain important values. Keep the hidden table or another equivalent data view available.',
      },
    ],
    anatomy: [
      {
        name: 'Header',
        required: false,
        description:
          'Optional visible title and supporting subtitle above the plot.',
      },
      {
        name: 'Plot',
        required: true,
        description:
          'Responsive SVG coordinate space containing the clipped series marks.',
      },
      {
        name: 'Grid and axes',
        required: false,
        description:
          'Caller-supplied ChartGrid and ChartAxis elements that share the plot scales.',
      },
      {
        name: 'Legend',
        required: false,
        description:
          'Derived or caller-supplied series labels and swatches placed above, below, at the start, or at the end of the plot.',
      },
      {
        name: 'Tooltip and interactions',
        required: false,
        description:
          'Pointer-driven overlays that consume the chart interaction stream.',
      },
      {
        name: 'Data table',
        required: false,
        description:
          'Visually hidden tabular alternative rendered for datasets of up to 100 cells, and a visually hidden summary of each column above that. Each heatmapGL series on a category x axis adds a table of its own, with a row per x category and a column per row category, while its grid has at most 100 cells, and a summary of the grid above that. Row headers show the x text from formatXValue, and each per-row table cell shows the text from the formatValue of the first series that reads its data key, the same text as that series\' tooltip row. A null or undefined value without a format, or a format result of null or undefined, reads as the translated message "No data". A present value without a format reads as String(value), except an x value on a time axis, which reads as a date in the axis timezone.',
      },
    ],
  },

  props: [
    {
      name: 'data',
      type: 'Record<string, unknown>[]',
      description:
        'Rows to visualize. Each row may contain the x field and one or more series fields.',
      required: true,
    },
    {
      name: 'xKey',
      type: 'string',
      description: 'Field name read from each data row for the shared x scale.',
      required: true,
    },
    {
      name: 'formatXValue',
      type: 'ChartValueFormat',
      description:
        'How the x value reads in the tooltip heading and the data table row headers. It receives each x value, null and undefined included, with the provider locale and calendar, so a built-in formatter such as monthYear needs no wrapper. A null or undefined result reads "No data". Without it, a time axis (xScaleType="time") reads each x as a date in the axis timezone, with the year and every finer field the data uses, such as "Jun 1, 2026"; other charts read String(value). useChart() exposes it to a directly composed ChartTooltip. Axis ticks use ChartAxis formatTick instead.',
    },
    {
      name: 'series',
      type: 'SeriesDef[]',
      description:
        "Mark definitions created by helpers such as bar(), line(), area(), or dot(). Build a fresh array for each Chart. The bar, line, area, dot, and candlestick helpers accept formatValue, a ChartValueFormat for how that series' values read in the tooltip and the data table.",
      required: true,
    },
    {
      name: 'height',
      type: 'number',
      description: 'Chart height in CSS pixels.',
      default: '300',
    },
    {
      name: 'margin',
      type: 'Partial<ChartMargin>',
      description:
        'Plot inset overrides in CSS pixels for top, right, bottom, and left.',
      default: '{top: 24, right: 24, bottom: 32, left: 48}',
    },
    {
      name: 'yBaseline',
      type: "'auto' | 'zero' | 'data'",
      description:
        'How Chart derives the y-domain when yDomain is omitted: mark-aware zero/headroom, symmetric around zero, or tight to the data extent.',
      default: "'auto'",
    },
    {
      name: 'yDomain',
      type: '[number, number]',
      description:
        'Explicit y-domain. When set, it takes precedence over yBaseline, automatic headroom, and scale nicening.',
    },
    {
      name: 'xDomain',
      type: '[number, number]',
      description:
        'Explicit x-domain for numeric scales, including an empty streaming window. Categorical scales ignore it.',
    },
    {
      name: 'xScaleType',
      type: "'time'",
      description:
        'Places each row at its instant, so the distance between rows follows elapsed time and the bottom axis ticks fall on days, months and years. x values are Date objects or epoch milliseconds; date strings are not parsed. Bars sit at their instants, as wide as category bars on the smallest gap between instants, so a missing period stays empty. Series with categorical rows, such as heatmapGL, draw nothing on a time axis. Without it, Chart picks the x scale from the data.',
    },
    {
      name: 'timezoneID',
      type: "'local' | 'UTC'",
      description:
        'The timezone of a time axis\'s tick boundaries, its default tick text, and the default x text of the tooltip and data table: the viewer\'s local timezone or UTC. A formatXValue replaces that x text. It does nothing without xScaleType="time".',
      default: "'local'",
    },
    {
      name: 'grid',
      type: 'ReactNode',
      description:
        'Grid content rendered behind the series, normally ChartGrid.',
      slotElements: [{__element: 'ChartGrid', props: {horizontal: true}}],
    },
    {
      name: 'axes',
      type: 'ReactNode',
      description:
        'Axis content rendered after the series, normally one or more ChartAxis elements.',
      slotElements: [
        {__element: 'ChartAxis', props: {position: 'bottom'}},
        {__element: 'ChartAxis', props: {position: 'left'}},
      ],
    },
    {
      name: 'legend',
      type: 'boolean | ChartLegendProps',
      description:
        'Set true for a derived bottom legend, or pass items, position, and alignment. The derived legend shows primary series that share a label, a color and a key shape as one item.',
      default: 'false',
    },
    {
      name: 'tooltip',
      type: "boolean | Omit<ChartTooltipProps, 'series'>",
      description:
        'Set true for the pointer tooltip, or pass render and presentation options. On a chart whose primary series are all dot marks (dot, dotGL, dotGLInteractive; utility marks such as referenceLine do not count), a mouse or a hovering pen gets the card of the eligible dot nearest the pointer, within its radius plus 8 px, and no card elsewhere. Charts with any non-dot primary series, touch and a pen in contact get the grouped card.',
      default: 'false',
    },
    {
      name: 'interactions',
      type: 'ReactNode',
      description:
        'Interaction overlays rendered above the pointer-capture layer.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Additional SVG content rendered after the built-in tooltip for advanced composition.',
    },
    {
      name: 'title',
      type: 'string',
      description:
        'Visible heading and accessible name for the chart image. A localized fallback is derived when omitted.',
    },
    {
      name: 'subtitle',
      type: 'string',
      description:
        'Visible supporting text that also describes the chart image.',
    },
    {
      name: 'bottomAxisTitle',
      type: 'string',
      description:
        'What the bottom axis measures, such as "Month". It draws centered below the plot, in one line of room the chart adds outside the bottom inset, and the chart image description reads it in full after the subtitle. The chart estimates its width: a title longer than the plot ends in an ellipsis and shows in full in a tooltip on hover or tap, which a keyboard cannot open, and a plot too small for one character draws no title text.',
    },
    {
      name: 'leftAxisTitle',
      type: 'string',
      description:
        'What the left axis measures, such as "Revenue (USD)". It draws rotated to read bottom to top, beside the plot, in one line of room the chart adds outside the left inset, and the chart image description reads it in full after the bottom title. The chart estimates its width: a title longer than the plot ends in an ellipsis and shows in full in a tooltip on hover or tap, which a keyboard cannot open, and a plot too small for one character draws no title text.',
    },
    {
      name: 'ref',
      type: 'Ref<HTMLDivElement>',
      description: 'Ref forwarded to the root chart container.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
    },
    {
      name: 'className',
      type: 'string',
      description: 'CSS class name appended to the root chart container.',
    },
    {
      name: 'style',
      type: 'CSSProperties',
      description:
        'Inline styles merged onto the root chart container after the component styles.',
    },
  ],

  examples: [
    {
      label: 'Bar and trend line',
      code: `import {Chart, ChartAxis, ChartGrid, bar, line} from '@astryxdesign/charts';

const series = [
  bar('revenue', {label: 'Revenue'}),
  line('trend', {label: 'Trend'}),
];

<Chart
  data={monthlyRevenue}
  xKey="month"
  series={series}
  title="Monthly revenue"
  grid={<ChartGrid horizontal />}
  axes={
    <>
      <ChartAxis position="bottom" />
      <ChartAxis position="left" />
    </>
  }
  legend
  tooltip
/>;`,
    },
    {
      label: 'Mixed units',
      code: `import {
  Chart,
  ChartAxis,
  bar,
  compactNumber,
  currency,
  line,
  monthYear,
} from '@astryxdesign/charts';

// Average order value in dollars and orders per day, each with its own
// unit. The tooltip and the hidden data table read "$48" and "52". The
// legend names each series, because the shared y axis shows no unit.
<Chart
  data={monthlyOrders}
  xKey="month"
  formatXValue={monthYear}
  series={[
    bar('averageOrderValue', {
      label: 'Average order value',
      formatValue: currency('$'),
    }),
    line('ordersPerDay', {label: 'Orders per day', formatValue: compactNumber}),
  ]}
  axes={<ChartAxis position="bottom" formatTick={monthYear} />}
  legend
  tooltip
/>;`,
    },
    {
      label: 'Empty values',
      code: `import {Chart, line, percent, type ChartValueFormat} from '@astryxdesign/charts';

// A format receives null and undefined too. Return text to choose what a gap
// reads; return null or undefined, as the built-in formatters do, for the
// translated "No data".
const marginOrDash: ChartValueFormat = (value, locale) =>
  value == null ? '—' : percent(value, locale);

<Chart
  data={[
    {month: 'Jan', margin: 0.25},
    {month: 'Feb', margin: null},
  ]}
  xKey="month"
  series={[line('margin', {label: 'Margin', formatValue: marginOrDash})]}
  tooltip
/>;`,
    },
    {
      label: 'Bars on a time axis',
      code: `<Chart
  data={[
    {day: new Date(2024, 0, 1), visits: 120},
    {day: new Date(2024, 0, 2), visits: 132},
    {day: new Date(2024, 0, 5), visits: 101},
  ]}
  xKey="day"
  xScaleType="time"
  series={[bar('visits', {label: 'Visits'})]}
  axes={
    <>
      <ChartAxis position="bottom" />
      <ChartAxis position="left" />
    </>
  }
  title="Daily visits"
/>;`,
    },
    {
      label: 'Stable numeric window',
      code: `<Chart
  data={streamedValues}
  xKey="timestamp"
  series={[line('value')]}
  xDomain={[windowStart, windowEnd]}
  yDomain={[0, 100]}
  title="Live utilization"
/>;`,
    },
  ],
};

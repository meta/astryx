// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartTooltip',
  displayName: 'Chart Tooltip',
  group: 'Charts',
  category: 'Data Visualization',
  isHiddenFromOverview: true,
  keywords: [
    'chart',
    'tooltip',
    'hover',
    'series',
    'crosshair',
    'data visualization',
  ],

  usage: {
    description:
      'ChartTooltip shows grouped values for the chart position nearest the pointer. On a chart whose primary series are all dot marks (dot, dotGL, dotGLInteractive; utility marks such as referenceLine, errorBar, band and trendLine do not count), a mouse or a hovering pen instead shows the eligible dot nearest the pointer, within its radius plus 8 px, and no card elsewhere. A dot drawn for a missing or non-numeric value is never picked, and a composed ChartTooltip that leaves out the series shows no card. On a chart whose only primary series is one heatmapGL with both band scales, the tooltip instead describes the cell under the pointer: the column as its heading, then the row and its value, or "No data" for a missing cell, and it tints that cell, for every pointer type. A custom render then receives the column value and one row for the cell. Elsewhere, touch and a pen in contact keep the grouped values. A touch or a pen press on the plot selects the column or cell under it at once, a sideways drag moves the selection, and the selection and its card stay after the lift until a press outside the plot, a second tap on the same column or cell, Escape, or a scroll ends them. One such selection stays per page. Use Chart’s tooltip prop or its configuration object for the standard integration; direct composition remains available when you need explicit child composition.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Treat tooltip content as supplemental pointer detail. Give the parent Chart an accessible name and preserve its equivalent data table or another complete data view.',
      },
      {
        guidance: true,
        description:
          'When composing ChartTooltip directly, pass the same series definitions used by Chart so rows, swatches, and hover dots stay aligned with the plotted marks.',
      },
      {
        guidance: false,
        description:
          'Put information required to understand the chart only in the tooltip. The current interaction is pointer-driven and does not establish a focus trigger or aria-describedby relationship.',
      },
      {
        guidance: false,
        description:
          'Render interactive controls inside the custom tooltip body. The surface is presentational and does not accept pointer input.',
      },
    ],
    accessibility: [
      {
        name: 'Supplemental detail',
        category: 'Content',
        criterion: '1.1.1 Non-text Content',
        requirement: 'Required on the parent Chart',
        states: ['All'],
        description:
          'The tooltip supplements the parent Chart. It does not replace the Chart accessible name, hidden data table, summary, or another equivalent data view.',
      },
      {
        name: 'Tooltip semantics',
        category: 'Semantics',
        criterion: '1.3.1 Info and Relationships',
        requirement: 'Built in with a documented limitation',
        states: ['Hovered'],
        description:
          'The visible card uses role tooltip. Chart does not currently expose a focusable data-point trigger or an aria-describedby relationship, so required information must remain available outside this pointer-only surface.',
      },
    ],
    anatomy: [
      {
        name: 'Layer host',
        required: true,
        description:
          'Layer host mounted under the chart’s nearest HTML container so nested Theme and MediaTheme scopes remain inherited. It uses the browser top layer when the Popover API is available and otherwise keeps the card visible through Layer’s reduced fallback.',
      },
      {
        name: 'Tooltip card',
        required: true,
        description:
          'Non-interactive surface containing the current x text as its heading and each series\' value text in its rows. The text comes from Chart formatXValue and each series\' formatValue, with the locale and calendar the Chart resolves, so it matches the hidden data table. The one exception is a data key that two series read: each tooltip row follows its own series, and the table column follows the first. A null or undefined value without a format, or a format result of null or undefined, reads as the translated message "No data". A present value without a format reads as String(value).',
      },
      {
        name: 'Series row',
        required: false,
        description:
          'For multi-series charts, a decorative swatch, visible label, and value.',
      },
      {
        name: 'Hover indicator',
        required: false,
        description:
          'Band highlight for bar series on a band scale, or a vertical crosshair otherwise. None on a chart that holds a series the built-in `heatmapGL` made.',
      },
      {
        name: 'Hover dot',
        required: false,
        description:
          'Point marker for each eligible non-bar series at the hovered data index. None on a chart that holds a series the built-in `heatmapGL` made.',
      },
    ],
  },

  props: [
    {
      name: 'series',
      type: 'readonly SeriesDef[]',
      description:
        'Series definitions used to derive tooltip rows and hover dots. Chart supplies this automatically through its tooltip prop; direct composition should pass the same array used by Chart.',
      default: '[]',
    },
    {
      name: 'render',
      type: '(xValue: unknown, seriesValues: TooltipSeriesValue[]) => ReactNode',
      description:
        'Replaces the default card body. It receives the raw x value and one row per series, or only the picked dot’s row on a dot-only chart. Each row carries its raw value and formattedValue, the text the default body shows. Return null to hide the card while preserving enabled hover indicators and dots.',
      default: 'Default grouped value content',
    },
    {
      name: 'hoverIndicator',
      type: 'boolean',
      description:
        'Marks the hovered x position in the grouped tooltip: a band highlight for bar series on a band scale, or a vertical crosshair for other series. In point mode (a dot-only chart hovered with a mouse or a pen) it draws nothing. On a chart that holds a series the built-in `heatmapGL` made, it draws nothing.',
      default: 'true',
    },
    {
      name: 'showHoverDots',
      type: 'boolean',
      description:
        'Shows the highlight rings: a ring at each eligible non-bar series point at the hovered index, or, in point mode, the one ring at the picked dot. On a chart that holds a series the built-in `heatmapGL` made, it draws nothing.',
      default: 'true',
    },
    {
      name: 'placement',
      type: "'auto' | 'right' | 'left' | 'top'",
      description:
        'Selects the card side. The grouped tooltip positions from the hovered x coordinate and the plot top. In point mode, sides are measured from the picked dot: the card sits beside it, vertically centred, 8 px past its ring, or past the dot’s edge when that is farther. In both modes, auto starts on the right and flips left on overflow, on both page directions, whatever the y axes’ sides or the x domain’s order; the card’s content respects its containing text direction, so inside a right-to-left region it reads right to left. left and right are physical sides in both modes. Custom renderers own their content sizing.',
      default: "'auto'",
    },
  ],

  examples: [
    {
      label: 'Generated chart tooltip',
      code: `import {Chart, bar, line} from '@astryxdesign/charts';

<Chart
  data={monthlyRevenue}
  xKey="month"
  series={[
    bar('revenue', {label: 'Revenue'}),
    line('forecast', {label: 'Forecast'}),
  ]}
  tooltip
/>;`,
    },
    {
      label: 'Direct composition',
      code: `import {Chart, ChartTooltip, line} from '@astryxdesign/charts';

const series = [line('revenue', {label: 'Revenue'})];

<Chart data={monthlyRevenue} xKey="month" series={series}>
  <ChartTooltip
    series={series}
    placement="top"
    showHoverDots={false}
  />
</Chart>;`,
    },
  ],
};

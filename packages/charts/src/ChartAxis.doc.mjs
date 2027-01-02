// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartAxis',
  displayName: 'Chart Axis',
  group: 'Charts',
  category: 'Data Visualization',
  isHiddenFromOverview: true,
  keywords: ['chart', 'axis', 'ticks', 'labels', 'scale', 'data visualization'],

  usage: {
    description:
      'ChartAxis renders tick labels and optional edge and tick lines from the scales owned by a parent Chart. Use it in the Chart axes slot for physical top, right, bottom, or left plot edges.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use ChartAxis inside Chart so its labels, ticks, and edge line share the same scales and plot dimensions as the marks.',
      },
      {
        guidance: true,
        description:
          'Use formatTick for product-specific units or locale formatting. Leave maxTicks unset: a date or number axis thins its labels to fit its width, and a category axis wraps, shortens and turns its labels to keep every category labelled. formatTick sets tick text only: set formatValue on each series and formatXValue on Chart for the tooltip and data table text.',
      },
      {
        guidance: false,
        description:
          'Set maxTicks on a date or number axis to suit a desktop width. A set maxTicks wins over the fit to the axis width, so on a phone its labels overlap.',
      },
      {
        guidance: false,
        description:
          'Rely on a shortened category label being read in full. A hover or a tap shows it, but a keyboard cannot, and a very small chart can leave a label with no text. Keep category names short, or give the full names elsewhere, such as in the data table, which Chart renders for small data sets.',
      },
      {
        guidance: false,
        description:
          'Use axis labels or a pointer tooltip as the only way to obtain important values. Give Chart an accessible name and preserve an equivalent data view or summary.',
      },
      {
        guidance: false,
        description:
          'Hide the edge line while showing tick marks. showTicks intentionally keeps the line visible so each mark has a grounded edge.',
      },
    ],
    accessibility: [
      {
        name: 'Chart alternative',
        category: 'Content',
        criterion: '1.1.1 Non-text Content',
        requirement: 'Required on the parent Chart',
        states: ['All'],
        description:
          'Chart owns the accessible image name and supported small-data table. Tick labels supplement that chart-level alternative rather than replacing it.',
      },
      {
        name: 'Shortened category labels',
        category: 'Content',
        criterion: '1.4.13 Content on Hover or Focus',
        requirement: 'Built in',
        states: ['Shortened labels'],
        description:
          'A category label that ends in an ellipsis shows its full text in a tooltip on hover or tap; the tooltip stays while the pointer moves onto it and closes on Escape. A keyboard cannot open it, so the full text also needs another route, such as the data table.',
      },
      {
        name: 'Label text integrity',
        category: 'Content',
        criterion: 'Unicode grapheme clusters',
        requirement: 'Required when truncate is set',
        states: ['Truncated labels'],
        description:
          'Truncation keeps emoji, joined emoji sequences, flags, and combining marks intact before appending the ellipsis.',
      },
    ],
    anatomy: [
      {
        name: 'Axis edge line',
        required: false,
        description:
          'Line along the selected plot edge. It is shown by default only on the bottom edge and whenever tick marks are shown.',
      },
      {
        name: 'Tick marks',
        required: false,
        description:
          'Short lines extending outward from each retained tick position.',
      },
      {
        name: 'Tick labels',
        required: true,
        description:
          'Formatted scale values or categories positioned outside the selected plot edge. On a category axis a label wraps at word boundaries, shortens with an ellipsis, or turns to fit, and the plot gives up room on that edge for it.',
      },
    ],
  },

  props: [
    {
      name: 'position',
      type: "'top' | 'right' | 'bottom' | 'left'",
      description: 'Physical plot edge on which to render the axis.',
      required: true,
    },
    {
      name: 'tickCount',
      type: 'number',
      description:
        'Approximate continuous-scale tick count. d3 chooses the final values; on a time axis the ticks fall on calendar steps such as days, weeks, months or years.',
      default: '5',
    },
    {
      name: 'maxTicks',
      type: 'number',
      description:
        'Leave unset to thin labels to fit the axis width. A set value wins over that fit, so its labels can overlap on a narrow chart. Labels are thinned to at most this many; the first and last labels stay. On a time axis it is a ceiling: labels still fit on one line, thinned to calendar boundaries such as Mondays or quarters, and an end label that cannot fit is left out.',
    },
    {
      name: 'formatTick',
      type: 'ChartValueFormat',
      description:
        'Formats each retained tick. It receives the tick value, the provider locale, and the calendar the provider resolves, so a built-in formatter such as compactNumber needs no wrapper. When omitted, or when it returns null or undefined, a continuous tick shows String(value), the same default text as the tooltip and the data table, and a band tick shows its category string. On a time axis it receives a Date, and the default text is a date with the fields its step needs, adding the year or the date where they change. truncate applies to the returned text.',
    },
    {
      name: 'truncate',
      type: 'number',
      description:
        'Maximum content characters retained before an ellipsis is appended. User-perceived characters remain intact. On a category axis the label can then shorten further to fit, and a hover or a tap shows the text before truncation.',
    },
    {
      name: 'maxLabelLines',
      type: 'number',
      description:
        'The most lines a category label wraps to before it ends in an ellipsis. Labels wrap only at word boundaries, and the room the chart gives the labels can lower the limit. A value that is not a positive whole number uses the default. Date and number axes keep one-line labels.',
      default: '2',
    },
    {
      name: 'animated',
      type: 'boolean',
      description:
        'Whether tick position and visibility changes use the built-in transition.',
      default: 'true',
    },
    {
      name: 'showAxisLine',
      type: 'boolean',
      description:
        'Whether to draw the edge line. Tick marks force the line on so they remain grounded.',
      default: 'true for bottom; false for top, right, and left',
    },
    {
      name: 'showTicks',
      type: 'boolean',
      description: 'Whether to draw an outward mark at each retained tick.',
      default: 'false',
    },
  ],

  examples: [
    {
      label: 'Bottom and left axes',
      code: `import {
  Chart,
  ChartAxis,
  ChartGrid,
  bar,
  compactNumber,
} from '@astryxdesign/charts';

<Chart
  data={monthlyRevenue}
  xKey="month"
  series={[bar('revenue')]}
  grid={<ChartGrid horizontal />}
  axes={
    <>
      <ChartAxis position="bottom" />
      <ChartAxis position="left" formatTick={compactNumber} />
    </>
  }
/>;`,
    },
    {
      label: 'Long category labels on one line',
      code: `<ChartAxis
  position="bottom"
  maxLabelLines={1}
  showTicks
/>;`,
    },
  ],
};

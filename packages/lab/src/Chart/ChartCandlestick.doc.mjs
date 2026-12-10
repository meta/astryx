// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChartCandlestick',
  displayName: 'Chart Candlestick',
  group: 'Charts',
  category: 'Data Visualization',
  usage: {
    description:
      'Open–high–low–close marks: a body from open to close with whiskers to high and low, or an OHLC bar. Body color follows the direction (green when close is at or above open, red otherwise) unless `color` fixes it, which also makes the mark usable as a box plot (open and close as the quartiles). Needs a band x scale (string x values).',
  },
  props: [
    {
      name: 'high',
      type: 'string',
      description: 'Data key of the high value (top of the whisker).',
      required: true,
    },
    {
      name: 'low',
      type: 'string',
      description: 'Data key of the low value (bottom of the whisker).',
      required: true,
    },
    {
      name: 'open',
      type: 'string',
      description: 'Data key of the open value (one end of the body).',
      required: true,
    },
    {
      name: 'close',
      type: 'string',
      description: 'Data key of the close value (the other end of the body).',
      required: true,
    },
    {
      name: 'variant',
      type: "'default' | 'bar'",
      description:
        "'default' draws a filled body with whiskers; 'bar' draws a vertical range line with a left tick at open and a right tick at close.",
      default: "'default'",
    },
    {
      name: 'upColor',
      type: 'string',
      description:
        'Color when close is at or above open. Defaults to the theme’s categorical green.',
    },
    {
      name: 'downColor',
      type: 'string',
      description:
        'Color when close is below open. Defaults to the theme’s categorical red.',
    },
    {
      name: 'color',
      type: 'string',
      description: 'One color for every mark; overrides upColor and downColor.',
    },
    {
      name: 'bodyWidth',
      type: 'number',
      description: 'Body width as a fraction of the band width.',
      default: '0.6',
    },
    {
      name: 'strokeWidth',
      type: 'number',
      description: 'Width of the whiskers and bar lines, in pixels.',
      default: '1.5',
    },
    {
      name: 'radius',
      type: 'number',
      description:
        "Corner radius of the body, in pixels ('default' variant only).",
      default: '2',
    },
  ],
  examples: [
    {
      label: 'Candlesticks',
      code: `<Chart
  data={[
    {day: 'Mon', open: 10, high: 14, low: 9, close: 13},
    {day: 'Tue', open: 13, high: 15, low: 11, close: 12},
    {day: 'Wed', open: 12, high: 16, low: 12, close: 15},
  ]}
  xKey="day"
  yKeys={['high', 'low']}
  yBaseline="data">
  <ChartAxis position="bottom" />
  <ChartAxis position="left" />
  <ChartCandlestick open="open" high="high" low="low" close="close" />
</Chart>`,
    },
  ],
};

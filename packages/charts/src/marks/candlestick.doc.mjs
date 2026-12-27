// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export default {
  type: 'function',
  name: 'candlestick',
  displayName: 'candlestick()',
  importPath: '@astryxdesign/charts',
  signature: 'candlestick(options: CandlestickOptions): SeriesDef',
  description:
    'Creates a candlestick series: for each row, a body from open to close and a wick from low to high.',
  params: [
    {
      name: 'options',
      type: 'CandlestickOptions',
      description: 'Settings for the mark; its fields follow.',
      required: true,
    },
    {
      name: 'options.open',
      type: 'string',
      description: 'Field read for the open value.',
      required: true,
    },
    {
      name: 'options.high',
      type: 'string',
      description: 'Field read for the high value.',
      required: true,
    },
    {
      name: 'options.low',
      type: 'string',
      description: 'Field read for the low value.',
      required: true,
    },
    {
      name: 'options.close',
      type: 'string',
      description: 'Field read for the close value.',
      required: true,
    },
    {
      name: 'options.upColor',
      type: 'string',
      description: 'Color of a candle that closes at or above its open.',
      default: "'var(--color-success)'",
    },
    {
      name: 'options.downColor',
      type: 'string',
      description: 'Color of a candle that closes below its open.',
      default: "'var(--color-error)'",
    },
    {
      name: 'options.formatValue',
      type: 'ChartValueFormat',
      description:
        'How the open, high, low and close values read in the tooltip and the hidden data table. It receives each value, empty values included, with the provider locale and calendar. A null or undefined result reads "No data".',
    },
  ],
  returns: [
    {
      name: 'value',
      type: 'SeriesDef',
      description:
        'A mark definition for the series array of one Chart. Build a fresh one for each Chart.',
    },
  ],
  relatedComponents: ['Chart'],
  examples: [
    {
      code: "import {candlestick, currency} from '@astryxdesign/charts';\n\ncandlestick({open: 'open', high: 'high', low: 'low', close: 'close', formatValue: currency('$')})",
    },
  ],
};

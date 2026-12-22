// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableInfinityMeasuredRows',
  displayName: 'useTableInfinityMeasuredRows',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table'],
  params: [
    {
      name: 'options',
      type: '{columnIndex: number}',
      description:
        "The zero-based column whose cell sets each row's height. It must be below the columnCount you pass to useTableInfinityVirtualization.",
      required: true,
    },
  ],
  returns: [
    {
      name: 'measuredRows',
      type: 'TableInfinityMeasuredRows',
      description:
        'Pass it as measuredRows to useTableInfinityVirtualization; leave measuredRows out to stop measuring. Each mounted row renders a hidden, inert copy of the measured cell, so the cell renders twice while its column is in the window, and a ResizeObserver on the copy gives the row its height. Rows keep their height while columns scroll as long as every other cell fits the row: other cells truncate text, but taller non-text content still grows the row. Without ResizeObserver, rows keep the rowHeight estimate.',
    },
  ],
  usage: {
    description:
      'Opt-in measured rows for useTableInfinityVirtualization. Only pages that import this hook load the measuring code. Keep the measured cell free of side effects, and keep other cells to one line.',
  },
};

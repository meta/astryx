// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export default {
  type: 'function',
  name: 'useTableInfinityVirtualization',
  displayName: 'useTableInfinityVirtualization',
  importPath: '@astryxdesign/lab',
  relatedComponents: ['Table'],
  params: [
    {
      name: 'options',
      type: 'TableInfinityOptions<T>',
      description:
        'Supply positive row and column counts, headerHeight, and body viewportWidth and viewportHeight in whole CSS pixels. Pass rowHeight and columnWidth as one whole-pixel size, or as a function of the zero-based index for rows or columns of different sizes. A function size below minimumRowHeight (default 16) or minimumColumnWidth (default 24) counts as that minimum; on a very large viewport the minimums rise so the mounted cells stay bounded. A size function is kept until dataGeneration or sizeGeneration changes: change sizeGeneration when only the sizes change. Pass measuredRows, the value of useTableInfinityMeasuredRows, to give each row the height its cell in that column renders at: that column wraps, every other cell truncates, and rowHeight is the estimate until a row is measured. Change dataGeneration when the data behind the indices changes: the rows are read again and the mounted rows are measured again. When sizes or counts change, the first visible row and column keep their pixel offset, clamped to the new size of that item (an item that shrinks below the offset moves the position to the next item), unless the axis now ends before them, which moves the position to the new end; a position at the end of a scrollable axis stays at the end while the count is unchanged. Provide synchronous getRow and getColumn functions indexed from zero, plus viewportLabel, rowScrollbarLabel and columnScrollbarLabel in the language of your application. Leave direction unspecified to inherit the page direction, or pass ltr or rtl to override it.',
      required: true,
    },
  ],
  returns: [
    {
      name: 'tableProps',
      type: 'Table window props',
      description:
        'Spread these props on Table. Supply a stable idKey and an accessible name. Do not combine this experiment with Table.virtualization or plugins that change the row or column structure.',
    },
    {
      name: 'scrollToCell',
      type: '(rowIndex: number, columnIndex: number) => void',
      description:
        'Aligns the requested zero-based row and column with the viewport start, clamped at the table boundaries.',
    },
  ],
  usage: {
    description:
      'Experimental two-axis scrolling for read-only tables that exceed browser layout limits, with fixed or per-item row and column sizes. Table still renders its native header and body. Wheel, trackpad and touch-drag input scroll nearby cells; on a touch screen, a drag on the table moves the table with the finger and leaves the page still. Each scrollbar reaches the full range, follows the logical row or column rather than pixels, and supports keyboard navigation. Only mounted cells are exposed to assistive technology. Provide non-interactive cell content that fits its row.',
  },
};

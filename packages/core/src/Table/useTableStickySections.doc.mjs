// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableStickySections',
  subComponentOf: 'Table',
  displayName: 'useTableStickySections',
  description:
    "Hook that returns a TablePlugin which makes the header, and optionally a TableFooter, stick to the nearest scroll container: the page, a scrolling pane, or the Table itself when a Stack, flex or grid layout squeezes it below its rows' height. Pass it in plugins; it works with data and with a Table built from parts. T is the row type; with typed data pass it, as in `useTableStickySections<Walk>()` for `<Table<Walk>>`. Without it, the header and footer scroll with the rows. A stuck section has a solid surface: `--table-sticky-background`, the same as pinned columns, else the card color; a theme restyles it with `backgroundColor` on `table-header` or `table-footer`, and pinned header cells take the header's color. Under forced colors it is `Canvas`. A theme's `table-cell` background still paints the footer's cells. Stuck header cells drop their bottom border, so a header with several rows is a pixel shorter per inner row; a one-row header keeps its height. At fractional display scaling, a sub-pixel line of the row color can show between header rows and between header cells. Focus that lands under a stuck section scrolls clear of it. With the plugin, a Stack, flex or grid layout that gives the Table less height than its rows need makes the Table scroll its rows, and the header sticks inside it. While the Table scrolls only wide columns, the header still sticks to the page or pane around it in Chromium; in Safari and Firefox it scrolls with the rows there, because those browsers make the Table a scroll container on both axes. For a wide Table whose header must stay stuck in every browser, set isScrollable={false} on it inside a scrolling pane, or put it in a Stack with a set height. A sticky or fixed bar before the Table, such as an app toolbar, needs a z-index (1 or more) to stay above the stuck header, and headerOffset to keep the header below it.",
  props: [
    {
      name: 'isHeaderSticky',
      type: 'boolean',
      default: 'true',
      description:
        'Whether the header sticks to the block-start edge of the nearest scroll container.',
    },
    {
      name: 'isFooterSticky',
      type: 'boolean',
      default: 'false',
      description:
        'Whether a TableFooter sticks to the block-end edge of the nearest scroll container.',
    },
    {
      name: 'headerOffset',
      type: 'number',
      default: '0',
      description:
        "Pixels between the scroll container's top and the stuck header, for example the height of a sticky toolbar before the Table.",
    },
    {
      name: 'footerOffset',
      type: 'number',
      default: '0',
      description:
        "Pixels between the scroll container's bottom and the stuck footer.",
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableSticky',
  subComponentOf: 'Table',
  displayName: 'useTableSticky',
  description:
    "Hook that returns the capability for Table's sticky prop: the header, and optionally a TableFooter, stick to the nearest scroll container, which is the page, a scrolling pane, or the Table itself when a Stack, flex or grid layout squeezes it below its rows' height. Pass it as `sticky`, as in `const sticky = useTableSticky({isFooterSticky: true, headerOffset: 56}); <Table sticky={sticky} />`; it works with data and with a Table built from parts. Without it, the header and footer scroll with the rows, and the Table loads no sticky code. A stuck section has a solid surface: `--table-sticky-background`, else the card color. Set that variable to the solid color of the surface the Table sits on, so its stuck sections and its pinned columns (useTableStickyColumns) match it. A theme restyles a stuck section with `backgroundColor` on `table-header` or `table-footer`, and pinned header cells take the header's color. Under forced colors it is `Canvas`. A theme's `table-cell` background still paints the footer's cells. Stuck header cells drop their bottom border, so a header with several rows is a pixel shorter per inner row; a one-row header keeps its height. At fractional display scaling, a sub-pixel line of the row color can show between header rows and between header cells. A row brought into view, by focus, scrollIntoView or a #link to it, stops clear of the stuck header and footer and their offsets; a link to an element inside a row does not. With sticky, a Stack, flex or grid layout that gives the Table less height than its rows need makes the Table scroll its rows, and the header sticks inside it. While the Table scrolls only wide columns, the header still sticks to the page or pane around it in Chrome 156 and later; in older Chrome, Safari and Firefox it scrolls with the rows there, because those browsers make the Table a scroll container on both axes, and a row brought into view keeps a gap the size of the header. For a wide Table whose header must stay stuck in every browser, set isScrollable={false} on it inside a scrolling pane, or put it in a Stack with a set height. A sticky or fixed bar before the Table, such as an app toolbar, needs a z-index (1 or more) to stay above the stuck header, and headerOffset to keep the header below it.",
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

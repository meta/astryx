// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'useTableStickySections',
  subComponentOf: 'Table',
  displayName: 'useTableStickySections',
  description:
    "Hook that returns a TablePlugin which makes the header, and optionally a TableFooter, stick to the nearest scroll container: the page, a scrolling pane, or the Table itself when a Stack, flex or grid layout squeezes it below its rows' height. Pass it in plugins; it works with data and with a Table built from parts. T is the row type; with typed data pass it, as in `useTableStickySections<Walk>()` for `<Table<Walk>>`. Without it, the header and footer scroll with the rows. A stuck section is translucent and blurs the rows under it, so it matches any surface; under forced colors or reduced transparency it is solid. Focus that lands under a stuck section scrolls clear of it. While the Table scrolls wide columns inside itself, that scroll area is the header's nearest scroll container on both axes, so on a scrolling page the header scrolls away with the rows; put a wide Table that needs a sticky header in a Stack with a set height. A sticky or fixed bar before the Table, such as an app toolbar, needs a z-index (1 or more) to stay above the stuck header, and headerOffset to keep the header below it.",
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

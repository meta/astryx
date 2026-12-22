// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TableHeaderCell",
  displayName: "Table Header Cell",
  import: "@astryxdesign/react-native",
  group: "Table",
  category: "Table & List",
  usage: {
    description: "Header cell that reads the table’s density and dividers and draws semibold, secondary-colored text when used inside Table.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "width",
      type: "TableColumnWidth",
      description: "Children mode: this column’s width (pixel(n) fixed, pixel(n, {maxTextScale}) growing with the text size, proportional(n, {minWidth}) a share with a floor). Read from the header row’s cells; once any heading has one, every column is sized as in data mode (an omitted width is an equal share with the compact floor) and the body cells follow.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end'",
      description: "Children mode: the heading’s and its column’s inline alignment. A TableCell’s own align wins for that cell.",
    },
    {
      name: "sortKey",
      type: "string",
      description: "Children mode: the heading becomes a sort button for this key, cycling the Table’s sort (ascending, descending, off) through onSortChange, with the direction mark beside the words and the direction as its spoken value.",
    },
    {
      name: "filter",
      type: "TableColumnFilter",
      description: "A funnel beside the heading: {isActive?, content?, onPress?, accessibilityLabel?}. With content it opens a Popover (a sheet on a compact screen) holding the editor; with onPress alone the caller presents its own. isActive fills the funnel and is spoken.",
    },
  ],
  examples: [
    {
      label: "TableHeaderCell in a composed table",
      code: `
import {Table, TableBody, TableCell, TableFooter, TableHeader, TableHeaderCell, TableRow} from '@astryxdesign/react-native';

<Table>
  <TableHeader>
    <TableRow>
      <TableHeaderCell>Item</TableHeaderCell>
      <TableHeaderCell>Qty</TableHeaderCell>
      <TableHeaderCell>Price</TableHeaderCell>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>Notebook</TableCell>
      <TableCell>2</TableCell>
      <TableCell>$8.00</TableCell>
    </TableRow>
    <TableRow>
      <TableCell>Pens</TableCell>
      <TableCell>10</TableCell>
      <TableCell>$4.50</TableCell>
    </TableRow>
  </TableBody>
  <TableFooter>
    <TableRow>
      <TableCell>Total</TableCell>
      <TableCell>12</TableCell>
      <TableCell>$12.50</TableCell>
    </TableRow>
  </TableFooter>
</Table>
`,
    },
  ],
};

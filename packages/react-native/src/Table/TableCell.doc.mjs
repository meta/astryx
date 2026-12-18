// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TableCell",
  displayName: "Table Cell",
  import: "@astryxdesign/react-native",
  group: "Table",
  category: "Table & List",
  usage: {
    description: "Table cell that reads the table’s density, type size and dividers when used inside Table.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "align",
      type: "'start' | 'center' | 'end'",
      description: "This cell’s inline alignment; omitted, the column’s (the heading’s `align` in children mode, `columns[].align` in data mode).",
    },
  ],
  examples: [
    {
      label: "TableCell in a composed table",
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

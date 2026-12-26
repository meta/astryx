// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TableRow",
  displayName: "Table Row",
  import: "@astryxdesign/react-native",
  group: "Table",
  category: "Table & List",
  usage: {
    description: "Table row that reads the table’s stripes and dividers when used inside Table, and draws its hasHover highlight under a mouse or trackpad pointer.\n\nOn React Native (iOS and Android): it matches the web component.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Body rows: called when the row is pressed. The row becomes one button element (the row press model: iOS fill, Android ripple) named accessibilityLabel, else the composed \"Column: words\" of its cells. A control inside a pressable row is not reachable by screen readers.",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "Body rows: the muted accent wash and the selected accessibility state. Default false.",
    },
    {
      name: "isChecked",
      type: "boolean",
      description: "Pressable body rows in a multiple selection: the checked accessibility state (the checkbox inside the row is not reachable from the row element). Omitted: no checked state.",
    },
    {
      name: "onCheckedChange",
      type: "(isChecked: boolean) => void",
      description: "Pressable body rows: offers a \"Select row\" accessibility action (the rotor / actions menu) that calls this with the opposite of isChecked, so a screen reader can select the row without reaching its checkbox.",
    },
    {
      name: "accessibilityLabel",
      type: "string",
      description: "The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: \"Approve Ana's request\"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out.",
    },
    {
      name: "accessibilityValue",
      type: "string",
      description: "Spoken after the name of a pressable row: the row’s other cells (\"Design, 3 × $40.00, $120.00\").",
    },
    {
      name: "accessibilityHint",
      type: "string",
      description: "What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control.",
    },
  ],
  examples: [
    {
      label: "TableRow in a composed table",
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

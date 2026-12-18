// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CollapsibleGroup",
  displayName: "Collapsible Group",
  import: "@astryxdesign/react-native",
  group: "Collapsible",
  category: "Container",
  usage: {
    description: "Coordinates multiple Collapsible instances so only one (single mode) or any number (multiple mode) can be open at a time. Here the group always draws its own column view, also without dividers.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- value, defaultValue and onChange are lists in both modes (core’s string-or-list union has no portable form): single mode reads and reports a list of at most one value instead of a string\n- the group always draws its column View (base props land on it), also without hasDividers, where core renders no wrapper",
  },
  props: [
    {
      name: "type",
      type: "'single' | 'multiple'",
      description: "Whether one or many items can be open simultaneously.",
      default: "'single'",
    },
    {
      name: "defaultValue",
      type: "ReadonlyArray<string>",
      description: "Default open item(s) for uncontrolled usage. Use a string for single mode and an array for multiple mode.",
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "Controlled open item(s).",
    },
    {
      name: "onChange",
      type: "(value: ReadonlyArray<string>) => void",
      description: "Callback invoked when the set of open items changes.",
    },
    {
      name: "hasDividers",
      type: "boolean",
      description: "Whether to draw hairline dividers between the group's items. When set, the group renders a wrapper div and items default to 'balanced' density. Pair with bare Collapsible children; Card-wrapped items provide their own separation.",
      default: "false",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Row density controlling trigger and content block padding on the group's items. Defaults to 'balanced' when dividers are shown; otherwise items keep their default unpadded look.",
    },
    {
      name: "chevronPosition",
      type: "'start' | 'end'",
      description: "Logical position shared by the group's direct Collapsible items. `end` is the default trailing indicator; `start` is a leading disclosure arrow that points inward when collapsed (mirrored under RTL) and down when expanded. An individual Collapsible can still override it.",
      default: "'end'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Collapsible instances to coordinate.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Accordion: one answer open at a time",
      code: `
import {Collapsible, CollapsibleGroup, Text} from '@astryxdesign/react-native';

<CollapsibleGroup
  value={["shipping"]}
  onChange={setValue}
>
  <Collapsible
    value="shipping"
    trigger="How long does shipping take?"
  >
    <Text>Orders ship within two business days.</Text>
  </Collapsible>
  <Collapsible
    value="returns"
    trigger="Can I return an item?"
  >
    <Text>Returns are free for 30 days from delivery.</Text>
  </Collapsible>
  <Collapsible
    value="warranty"
    trigger="Is there a warranty?"
  >
    <Text>Every product carries a one-year warranty.</Text>
  </Collapsible>
</CollapsibleGroup>
`,
    },
  ],
};

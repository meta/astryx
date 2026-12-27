// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CollapsibleGroup",
  displayName: "Collapsible Group",
  import: "@astryxdesign/react-native",
  group: "Collapsible",
  category: "Container",
  usage: {
    description: "Coordinates its Collapsible items as an accordion.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- value, defaultValue and onChange are lists in both modes (core’s string-or-list union has no portable form): single mode reads and reports a list of at most one value instead of a string\n- the group always draws its column View (base props land on it), also without hasDividers, where core renders no wrapper",
  },
  props: [
    {
      name: "type",
      type: "'single' | 'multiple'",
      description: "type.",
      default: "'single'",
    },
    {
      name: "defaultValue",
      type: "ReadonlyArray<string>",
      description: "An array of item values; in single mode it holds at most one.",
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "value.",
    },
    {
      name: "onChange",
      type: "(value: ReadonlyArray<string>) => void",
      description: "onChange.",
    },
    {
      name: "hasDividers",
      type: "boolean",
      description: "When set, items default to 'balanced' density.",
      default: "false",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
    },
    {
      name: "chevronPosition",
      type: "'start' | 'end'",
      description: "chevronPosition.",
      default: "'end'",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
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

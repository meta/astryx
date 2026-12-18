// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ToggleButtonGroup",
  displayName: "Toggle Button Group",
  import: "@astryxdesign/react-native",
  group: "Button",
  category: "Action",
  keywords: [
    "togglegroup",
    "buttontogglegroup",
  ],
  usage: {
    description: "With a finger, each toggle's target grows toward 44 dp, up to half the gap to a neighbour, without the toggles growing.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- value/onChange use the selected values as a list in both modes (single holds zero or one), not core's string | null for type=\"single\": core's union has no portable form (type override).\n- The group is not a single focus stop with arrow-key movement between members (core roving focus); each member is its own element and focus stop.\n- On iOS the group root is a container named by the label (role group), but React Native 0.88 sets no UIAccessibility container type, so VoiceOver is not expected to announce a container’s name on entry; the label stays reachable as the hidden text element read before the first member. Not heard on a device.",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Give each member a value; the group owns its pressed state and ignores its members' isPressed and onPressedChange props.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "type",
      type: "'single' | 'multiple'",
      description: "type.",
      default: "'single'",
    },
    {
      name: "value",
      type: "ReadonlyArray<string>",
      description: "Currently selected values: an array, with at most one value in single mode.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: ReadonlyArray<string>) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "orientation.",
      default: "'horizontal'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Single selection",
      code: `
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/react-native';

<ToggleButtonGroup
  label="Text alignment"
  value={["start"]}
  onChange={setValue}
>
  <ToggleButton label="Start" value="start" />
  <ToggleButton label="Center" value="center" />
  <ToggleButton label="End" value="end" />
</ToggleButtonGroup>
`,
    },
    {
      label: "Multiple selection",
      code: `
import {ToggleButton, ToggleButtonGroup} from '@astryxdesign/react-native';

<ToggleButtonGroup
  label="Text style"
  type="multiple"
  value={["bold"]}
  onChange={setValue}
>
  <ToggleButton label="Bold" value="bold" />
  <ToggleButton label="Italic" value="italic" />
  <ToggleButton label="Underline" value="underline" />
</ToggleButtonGroup>
`,
    },
    {
      label: "Toggles in a ButtonGroup",
      code: `
import {ButtonGroup, ToggleButton} from '@astryxdesign/react-native';

<ButtonGroup
  label="View"
>
  <ToggleButton label="Columns" icon="viewColumns" isPressed />
  <ToggleButton label="Search" icon="search" />
</ButtonGroup>
`,
    },
  ],
};

// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SegmentedControl",
  displayName: "Segmented Control",
  import: "@astryxdesign/react-native",
  group: "SegmentedControl",
  category: "Action",
  keywords: [
    "radio",
    "tabs",
    "toggle",
    "toggle-group",
    "pill",
    "button-group",
    "switch",
    "segment",
    "control",
  ],
  usage: {
    description: "A segmented button group that allows users to make a single selection from a small set of mutually exclusive options. Use SegmentedControl when all options should be visible at once and the selection controls a value or mode, not page navigation. In core the selection slides to the new segment and follows a drag; here the selection moves at once and a tap selects (see the gaps).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The selection moves at once: core’s sliding selection (and its cross-fade under Reduce Motion) is not animated.\n- Dragging the selected segment to another one does not carry the selection; a tap selects.\n- No arrow-key roving between segments (a single Tab stop): each segment is its own screen-reader and keyboard stop.\n- disabledMessage shows on a long press of a segment and is each segment’s accessibility hint; core shows it on hover and keyboard focus.\n- At the largest text sizes segments that do not fit move to a new row and fill it; core keeps one row and cuts every label.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for switching between 2–5 mutually exclusive views or modes where all options should be visible.",
      },
      {
        guidance: true,
        description: "Provide a descriptive label for the control to ensure the group is accessible to screen readers.",
      },
      {
        guidance: false,
        description: "Use for page-level navigation; use TabList instead. TabList is a navigation component, while SegmentedControl is an input that always has exactly one selected option.",
      },
      {
        guidance: false,
        description: "Use for simple on/off states; use ToggleButton instead. ToggleButton can be toggled on or off independently, while SegmentedControl enforces a single selection from a group.",
      },
      {
        guidance: false,
        description: "Wrap a disabled SegmentedControl in Tooltip to explain why it is disabled; the reason is then not attached to the control or its segments. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "The currently selected value (controlled).",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when a segment is selected.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the radio group (used as the accessibility label, never rendered visually).",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant for the control.",
      default: "'md'",
    },
    {
      name: "layout",
      type: "'hug' | 'fill'",
      description: "Layout mode. hug (default) sizes segments to content, capped at the container width (segment labels truncate when it is too narrow); fill stretches them equally to fill the container.",
      default: "'hug'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the entire control is disabled. The selected segment keeps the Tab stop, announced as disabled, and nothing can be selected.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the control is disabled. Applies to the whole-group disabled state (isDisabled), not per segment. With isDisabled, shows a tooltip, and the reason describes each segment (selection stays blocked). Use this instead of wrapping a disabled SegmentedControl in Tooltip, so the reason is attached to the control itself.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "SegmentedControlItem children.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Workspace view",
      code: `
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/react-native';

<SegmentedControl
  value="overview"
  label="Workspace view"
  onChange={setValue}
>
  <SegmentedControlItem value="overview" label="Overview" />
  <SegmentedControlItem value="activity" label="Activity" />
  <SegmentedControlItem value="members" label="Members" />
</SegmentedControl>
`,
    },
    {
      label: "In a narrow card",
      code: `
import {Heading, SegmentedControl, SegmentedControlItem, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <Heading level={3}>Team workspace</Heading>
  <SegmentedControl
    layout="fill"
    label="Workspace view"
    value="overview"
    onChange={setValue}
  >
    <SegmentedControlItem value="overview" label="Overview" />
    <SegmentedControlItem value="activity" label="Activity" />
    <SegmentedControlItem value="invites" label="Pending invites" />
  </SegmentedControl>
  <Text color="secondary">
    4 projects, 2 due this week.
  </Text>
</VStack>
`,
    },
    {
      label: "Icon-only segments",
      code: `
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/react-native';

<SegmentedControl
  label="Layout"
  value="list"
  onChange={setValue}
>
  <SegmentedControlItem
    value="list"
    label="List view"
    icon="menu"
    isLabelHidden
  />
  <SegmentedControlItem
    value="grid"
    label="Grid view"
    icon="grid"
    isLabelHidden
  />
  <SegmentedControlItem
    value="calendar"
    label="Calendar view"
    icon="calendar"
    isLabelHidden
  />
</SegmentedControl>
`,
    },
  ],
};

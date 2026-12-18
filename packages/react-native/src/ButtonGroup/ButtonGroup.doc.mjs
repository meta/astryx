// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ButtonGroup",
  displayName: "Button Group",
  import: "@astryxdesign/react-native",
  group: "Button",
  category: "Action",
  keywords: [
    "button-group",
    "connected",
    "split",
    "toolbar",
    "actions",
    "grouped",
    "buttons",
  ],
  usage: {
    description: "ButtonGroup joins related actions into a single connected control. Use it when multiple buttons represent related choices or operations that belong together visually, like copy/cut/paste, or undo/redo.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The group is not a single focus stop with arrow-key movement between members (core roving focus); each member is its own element and focus stop.\n- On iOS the group root is a container named by the label (role group), but React Native 0.88 sets no UIAccessibility container type, so VoiceOver is not expected to announce a container’s name on entry; the label stays reachable as the hidden text element read before the first member. Not heard on a device.",
    bestPractices: [
      {
        guidance: true,
        description: "Group buttons that perform related actions on the same object, like copy, cut, paste on selected text.",
      },
      {
        guidance: true,
        description: "Use the same variant for all buttons in a group so they look like a single connected unit.",
      },
      {
        guidance: true,
        description: "Keep groups small (2–4 buttons). For more actions, use a Toolbar or DropdownMenu instead.",
      },
      {
        guidance: false,
        description: "Don't mix wildly different actions. A Save button next to a Delete button in the same group is confusing.",
      },
      {
        guidance: false,
        description: "Don't use ButtonGroup for navigation. Use SegmentedControl or TabList for switching between views.",
      },
      {
        guidance: false,
        description: "Don't nest ButtonGroups. If you need multiple groups, place them side by side with a gap.",
      },
      {
        guidance: true,
        description: "Name the group for what its buttons act on. The label is the group's accessible name and a screen reader reads it before each member.",
      },
      {
        guidance: true,
        description: "Keep related actions in one group, so they read as one set.",
      },
      {
        guidance: false,
        description: "Don't disable the group to show that an action is in flight. Leave the group enabled and show progress on the button that started the work.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Button or IconButton children.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the group.",
      required: true,
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "Layout direction of the button group.",
      default: "'horizontal'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Default size for buttons in the group. Individual buttons can override.",
      default: "'md'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether all buttons in the group are disabled.",
      default: "false",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth for the whole group. The connected buttons share one surface, so the shadow lifts them as a unit. Use for a group that floats above content.",
      default: "'none'",
    },
  ],
  examples: [
    {
      label: "Button group",
      code: `
import {Button, ButtonGroup} from '@astryxdesign/react-native';

<ButtonGroup
  label="Actions"
>
  <Button label="Copy" />
  <Button label="Cut" />
  <Button label="Paste" />
</ButtonGroup>
`,
    },
    {
      label: "Icon buttons",
      code: `
import {ButtonGroup, IconButton} from '@astryxdesign/react-native';

<ButtonGroup
  label="History"
>
  <IconButton label="Previous" icon="chevronLeft" />
  <IconButton label="Next" icon="chevronRight" />
</ButtonGroup>
`,
    },
    {
      label: "A member keeps its own size",
      code: `
import {ButtonGroup, IconButton} from '@astryxdesign/react-native';

<ButtonGroup
  label="Playback"
  size="sm"
>
  <IconButton label="Previous" icon="previous" />
  <IconButton label="Play" icon="play" size="lg" />
  <IconButton label="Next" icon="next" />
</ButtonGroup>
`,
    },
  ],
};

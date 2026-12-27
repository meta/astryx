// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ToggleButton",
  displayName: "Toggle Button",
  import: "@astryxdesign/react-native",
  group: "Button",
  category: "Action",
  keywords: [
    "toggle",
    "togglebutton",
    "pressed",
    "toolbar",
    "formatting",
    "segmented",
    "button-group",
    "exclusive",
    "multi-select",
  ],
  usage: {
    description: "A button that stays pressed or unpressed.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Used as visible text, or as the accessibility label for icon-only buttons.",
      required: true,
    },
    {
      name: "isPressed",
      type: "boolean",
      description: "isPressed.",
    },
    {
      name: "onPressedChange",
      type: "(isPressed: boolean) => void",
      description: "onPressedChange.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "elevation.",
      default: "'none'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon name.",
    },
    {
      name: "isIconOnly",
      type: "boolean",
      description: "When true, renders as a square icon-only button with `label` as the accessibility label and an automatic tooltip from the label.",
      default: "false",
    },
    {
      name: "pressedIcon",
      type: "IconName",
      description: "pressedIcon.",
    },
    {
      name: "children",
      type: "string",
      description: "children.",
    },
    {
      name: "tooltip",
      type: "string",
      description: "tooltip.",
    },
    {
      name: "value",
      type: "string",
      description: "value.",
    },
    {
      name: "accessibilityLabel",
      type: "string",
      description: "The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: \"Approve Ana's request\"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out.",
    },
    {
      name: "accessibilityHint",
      type: "string",
      description: "What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control.",
    },
  ],
  examples: [
    {
      label: "Toggle button",
      code: `
import {ToggleButton} from '@astryxdesign/react-native';

<ToggleButton label="Mute" isPressed={false} />
`,
    },
    {
      label: "Icon-only with a pressed icon",
      code: `
import {ToggleButton} from '@astryxdesign/react-native';

<ToggleButton
  label="Mark as done"
  icon="check"
  pressedIcon="checkDouble"
  isPressed={false}
/>
`,
    },
    {
      label: "Icon with visible words",
      code: `
import {HStack, ToggleButton} from '@astryxdesign/react-native';

<HStack
  gap={2}
  wrap="wrap"
>
  <ToggleButton
    label="Filter"
    icon="funnel"
    isPressed={false}
    onPressedChange={setIsPressed}
  >
    Filter
  </ToggleButton>
  <ToggleButton
    label="Saved"
    icon="bookmark"
    pressedIcon="bookmarkFill"
    isPressed
  >
    Saved
  </ToggleButton>
</HStack>
`,
    },
  ],
};

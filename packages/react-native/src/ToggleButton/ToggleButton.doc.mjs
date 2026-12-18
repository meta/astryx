// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "ToggleButton switches between selected and unselected states to represent a persistent on/off choice. Use it standalone for binary actions like bold, mute, or favorite, or inside a ToggleButtonGroup for single-select or multi-select toolbar controls.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Use a filled or colored icon for the pressed state so users can see the current state at a glance: an outline star vs a solid star, for example.",
      },
      {
        guidance: true,
        description: "Keep the label identical between pressed and unpressed states. Let the visual treatment (icon, weight, background) communicate the change.",
      },
      {
        guidance: true,
        description: "Wrap related toggles in a ToggleButtonGroup with an accessible label so screen readers announce them as a connected set.",
      },
      {
        guidance: false,
        description: "Don't use a ToggleButton for one-time actions like \"Submit\" or \"Delete\"; those are regular Buttons, not toggles.",
      },
      {
        guidance: false,
        description: "Don't mix ToggleButtons with regular Buttons inside the same group; use only ToggleButtons in a ToggleButtonGroup.",
      },
      {
        guidance: false,
        description: "Don't use a ToggleButton for on/off settings that persist across sessions; use a Switch instead, which better communicates \"setting\" semantics.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label for the button. Used as visible text, or as the accessibility label for icon-only buttons.",
      required: true,
    },
    {
      name: "isPressed",
      type: "boolean",
      description: "Whether the button is currently pressed. Ignored for a ToggleButtonGroup member with a value.",
    },
    {
      name: "onPressedChange",
      type: "(isPressed: boolean) => void",
      description: "Called synchronously when pressed state should change. Receives the next state. Ignored for a ToggleButtonGroup member with a value.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Button size. Defaults to group size when inside a group.",
      default: "'md'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth for floating (FAB-style) toggle buttons, mirroring Button. `none` is the default flat button; `low`/`med`/`high` map to the shadow token scale. Applies inside a ToggleButtonGroup as well — grouped children retain their own elevation.",
      default: "'none'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the button is disabled.",
      default: "false",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Whether the button shows a loading spinner.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon element. When provided without children, button becomes icon-only with tooltip from label.",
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
      description: "Icon shown when pressed. Falls back to icon if not provided.",
    },
    {
      name: "children",
      type: "string",
      description: "Visible content. If omitted with icon, button becomes icon-only.",
    },
    {
      name: "tooltip",
      type: "string",
      description: "Tooltip text.",
    },
    {
      name: "value",
      type: "string",
      description: "Value identifier when used inside ToggleButtonGroup. Required in groups.",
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

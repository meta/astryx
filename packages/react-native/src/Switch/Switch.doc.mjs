// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Switch",
  displayName: "Switch",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "switch",
    "toggle",
    "onoff",
    "flipswitch",
    "boolean",
    "toggleswitch",
  ],
  usage: {
    description: "A toggle control for on/off states that take effect immediately. Supports labels, descriptions, loading states, and validation. Use it for settings or preferences that apply instantly. For changes requiring a form submission, use a checkbox instead. It is the platform’s own switch control here (see the gaps for size and loading).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The switch is drawn from tokens by default (core’s track and thumb boxes, radius.full corners: a pill, or square under Y2K); the thumb slides at the theme’s fast duration (none under Reduce Motion) and a tap plays the `toggle` haptic. The thumb can be dragged across the track as UISwitch’s and the Material switch’s can (it follows the finger; a release past the midpoint or a flick commits, with one onChange and the haptic; short of it the thumb slides back and nothing is reported; disabled and loading ignore it); core has no drag. A tap on the row and a screen reader’s activate toggle it.\n- The system switch (UISwitch / Material switch) draws only under a native opt-in: a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider’s `nativePresentation` (`'all'`, `{Switch: 'adaptive-native'}`), and only where radius.full is a pill (Y2K keeps the drawn square). It keeps its platform size and shape: `size` (core 32 × 20 / 40 × 24 px tracks) sets only the row rhythm.\n- isLoading draws a spinner beside the switch, not inside the thumb (the system switch cannot hold one; the drawn switch matches it).\n- disabledMessage shows on a long press of the row and is the accessibility hint; core shows it on hover/keyboard focus.\n- On iOS the row follows the system toggle layout (label leading, switch trailing, spread), as upstream rules (labelPosition/labelSpacing are Android-only); core's web default is the label after the switch.\n\nNative additions: native presentation.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for settings that apply immediately; the toggle should take effect without a separate save action.",
      },
      {
        guidance: true,
        description: "Pair with a clear, concise label that describes the setting being controlled.",
      },
      {
        guidance: false,
        description: "Use for options that require a form submission to take effect; use a checkbox instead.",
      },
      {
        guidance: false,
        description: "Use a switch for multi-state values; it's strictly on/off.",
      },
      {
        guidance: false,
        description: "Wrap a disabled switch in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the switch (always rendered for accessibility).",
      required: true,
    },
    {
      name: "value",
      type: "boolean",
      description: "Whether the switch is on or off.",
      required: true,
    },
    {
      name: "onChange",
      type: "(checked: boolean) => void",
      description: "Callback fired when the switch state changes.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Whether the switch is in a loading state, showing a spinner inside the thumb.",
      default: "false",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible to screen readers.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed below the label.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the switch is disabled.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "Size variant controlling track and thumb dimensions. sm (32x20px) matches sm checkbox/radio vertical rhythm; md (40x24px, default) matches md checkbox/radio vertical rhythm.",
      default: "'md'",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the switch is disabled. With isDisabled, shows a tooltip and keeps the switch focusable (toggling stays blocked). Use this instead of wrapping a disabled Switch in Tooltip.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Whether the field is optional. Mutually exclusive with isRequired.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Whether the switch is required. Mutually exclusive with isOptional.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator with type and message. Displays a colored message box below the switch and marks it invalid for screen readers when type is \"error\".",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "Icon displayed before the label text. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text shown in an info icon at the end of the label.",
    },
    {
      name: "isBackSwipeAllowed",
      type: "boolean",
      description: "The drawn switch's track owns a drag that starts on it (the thumb follows the finger): iOS's content-wide back swipe and a navigator's horizontal gestures leave it alone. True gives them back: the back gestures win and the thumb only follows a drag they do not take. Default false.",
    },
    {
      name: "labelPosition",
      type: "'start' | 'end'",
      description: "Which side of the switch the label appears on. \"start\" places the label before the switch. Android only.",
    },
    {
      name: "labelSpacing",
      type: "'hug' | 'spread'",
      description: "Spacing behavior between label and switch. \"hug\" places them next to each other; \"spread\" pushes them to opposite ends of the container (full width). Android only.",
    },
  ],
  examples: [
    {
      label: "Setting that applies at once",
      code: `
import {Switch} from '@astryxdesign/react-native';

<Switch label="Dark mode" value={false} />
`,
    },
    {
      label: "A list of settings",
      code: `
import {Switch, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <Switch label="Wi-Fi" value onChange={setValue} />
  <Switch
    label="Bluetooth"
    value={false}
    onChange={setValue}
    description="Nearby devices can find this phone"
  />
  <Switch
    label="AirDrop"
    value={false}
    onChange={setValue}
    isDisabled
    disabledMessage="Turned off by your organization"
  />
</VStack>
`,
    },
  ],
};

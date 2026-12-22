// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "An on/off toggle that takes effect immediately.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The switch is drawn from tokens by default (core’s track and thumb boxes, radius.full corners: a pill, or square under Y2K); the thumb slides at the theme’s fast duration (none under Reduce Motion) and a tap plays the `toggle` haptic. The thumb can be dragged across the track as UISwitch’s and the Material switch’s can (it follows the finger; a release past the midpoint or a flick commits, with one onChange and the haptic; short of it the thumb slides back and nothing is reported; disabled and loading ignore it); core has no drag. A tap on the row and a screen reader’s activate toggle it.\n- The system switch (UISwitch / Material switch) draws only under a native opt-in: a theme that prefers platform controls (`native.presentation`, iOS Default) or the provider’s `nativePresentation` (`'all'`, `{Switch: 'adaptive-native'}`), and only where radius.full is a pill (Y2K keeps the drawn square). It keeps its platform size and shape: `size` (core 32 × 20 / 40 × 24 px tracks) sets only the row rhythm.\n- isLoading draws a spinner beside the switch, not inside the thumb (the system switch cannot hold one; the drawn switch matches it).\n- disabledMessage shows on a long press of the row and is the accessibility hint; core shows it on hover/keyboard focus.\n- On iOS the row follows the system toggle layout (label leading, switch trailing, spread), as upstream rules (labelPosition/labelSpacing are Android-only); core's web default is the label after the switch.\n\nNative additions: native presentation.",
    bestPractices: [],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "value",
      type: "boolean",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(checked: boolean) => void",
      description: "onChange.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the switch focusable (toggling stays blocked).",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Displays a colored message box below the switch and marks it invalid for screen readers when type is \"error\".",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "labelIcon.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
    {
      name: "isBackSwipeAllowed",
      type: "boolean",
      description: "The drawn switch's track owns a drag that starts on it (the thumb follows the finger): iOS's content-wide back swipe and a navigator's horizontal gestures leave it alone. True gives them back: the back gestures win and the thumb only follows a drag they do not take. Default false.",
    },
    {
      name: "labelPosition",
      type: "'start' | 'end'",
      description: "Android only.",
    },
    {
      name: "labelSpacing",
      type: "'hug' | 'spread'",
      description: "Android only.",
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

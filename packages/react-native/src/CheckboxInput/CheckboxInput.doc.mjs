// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CheckboxInput",
  displayName: "Checkbox Input",
  import: "@astryxdesign/react-native",
  group: "Checkbox",
  category: "Form Controls",
  keywords: [
    "checkbox",
    "check",
    "toggle",
    "tick",
    "indeterminate",
    "boolean",
    "tristate",
  ],
  usage: {
    description: "One checkbox that turns a value on or off, with an indeterminate state.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- disabledMessage shows on a long press of the row and is the accessibility hint; core shows it on hover and keyboard focus.\n- isReadOnly blocks presses and keeps full colour, but React Native has no read-only accessibility state, so screen readers are not told the box is read-only.\n- The row's press feedback is the platform's own (iOS overlay, Android ripple) over the whole row; core's indicator-only press image (`--_indicator-press-image`) is not drawn.\n- Disabled is drawn with token colours (the library’s CheckboxIndicator), not core’s 50 % opacity.",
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
      name: "value",
      type: "CheckboxValue",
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
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the checkbox focusable (toggling stays blocked).",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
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
      name: "size",
      type: "'sm' | 'md'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "Semantic icon name displayed before the label text.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message: string}",
      description: "Displays a colored message box below the checkbox and marks it invalid for screen readers for errors.",
    },
  ],
  examples: [
    {
      label: "Opt-in choice",
      code: `
import {CheckboxInput} from '@astryxdesign/react-native';

<CheckboxInput label="Email me product updates" value={false} />
`,
    },
    {
      label: "Terms acceptance",
      code: `
import {CheckboxInput} from '@astryxdesign/react-native';

<CheckboxInput
  label="I agree to the terms"
  description="You can read them in Settings at any time"
  isRequired
  value={false}
  onChange={setValue}
  status={{type: "error", message: "Accept the terms to continue"}}
/>
`,
    },
    {
      label: "Select all (indeterminate)",
      code: `
import {CheckboxInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <CheckboxInput
    label="All toppings"
    value="indeterminate"
    onChange={handleChange}
  />
  <VStack gap={2} paddingInlineStart={6}>
    <CheckboxInput label="Basil" value onChange={handleChange} />
    <CheckboxInput
      label="Olives"
      value={false}
      onChange={handleChange}
    />
    <CheckboxInput
      label="Peppers"
      value={false}
      onChange={handleChange}
    />
  </VStack>
</VStack>
`,
    },
  ],
};

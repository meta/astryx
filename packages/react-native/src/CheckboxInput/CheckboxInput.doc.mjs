// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "CheckboxInput toggles a single on/off value. Use it for settings like \"Enable notifications\", terms acceptance, or opt-in choices. For multiple checkboxes in a group, use CheckboxList instead.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- disabledMessage shows on a long press of the row and is the accessibility hint; core shows it on hover and keyboard focus.\n- isReadOnly blocks presses and keeps full colour, but React Native has no read-only accessibility state, so screen readers are not told the box is read-only.\n- The row's press feedback is the platform's own (iOS overlay, Android ripple) over the whole row; core's indicator-only press image (`--_indicator-press-image`) is not drawn.\n- Disabled is drawn with token colours (the library’s CheckboxIndicator), not core’s 50 % opacity.",
    bestPractices: [
      {
        guidance: true,
        description: "Always provide a visible label so the user knows what they are toggling. Use isLabelHidden only when surrounding context makes it obvious.",
      },
      {
        guidance: true,
        description: "Add a description for choices that need extra context, like explaining what \"Share usage data\" actually shares.",
      },
      {
        guidance: true,
        description: "Use the indeterminate state for \"select all\" checkboxes when only some items in a group are selected.",
      },
      {
        guidance: false,
        description: "Use a checkbox for mutually exclusive choices; use RadioList when only one option can be selected.",
      },
      {
        guidance: false,
        description: "Use a checkbox for actions that take effect immediately; use a toggle switch or button instead.",
      },
      {
        guidance: false,
        description: "Wrap a disabled checkbox in Tooltip to explain why it is disabled. Use the disabledMessage prop instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the checkbox (always rendered for accessibility).",
      required: true,
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Whether to visually hide the label (still accessible to screen readers).",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed below the label.",
    },
    {
      name: "value",
      type: "CheckboxValue",
      description: "Whether the checkbox is checked, unchecked, or indeterminate.",
      required: true,
    },
    {
      name: "onChange",
      type: "(checked: boolean) => void",
      description: "Callback fired when the checkbox state changes.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Whether the checkbox is in a loading state. Shows spinner and prevents interaction.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the checkbox is disabled.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the checkbox is disabled. With isDisabled, shows a tooltip and keeps the checkbox focusable (toggling stays blocked). Use this instead of wrapping a disabled CheckboxInput in Tooltip.",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Whether the checkbox is read-only. Displays the current state at full opacity but prevents interaction. Unlike `isDisabled`, read-only checkboxes are not visually dimmed.",
      default: "false",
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
      description: "Whether the checkbox is required. Mutually exclusive with isOptional.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md'",
      description: "The size of the checkbox. sm for compact layouts, md for default. Under a coarse pointer a labelled checkbox’s target grows toward 44 px through an invisible hit area. It never shrinks below the row and stops at half the gap to a closer neighbour; nothing changes size.",
      default: "'md'",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "Semantic icon name or custom content displayed before the label text. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message: string}",
      description: "Status indicator. Displays a colored message box below the checkbox and marks it invalid for screen readers for errors.",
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

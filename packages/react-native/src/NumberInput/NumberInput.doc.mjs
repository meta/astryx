// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "NumberInput",
  displayName: "Number Input",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "numberinput",
    "numberfield",
    "stepper",
    "spinner",
    "counter",
    "increment",
    "decrement",
    "quantity",
    "numberpicker",
  ],
  usage: {
    description: "A form input for numeric values with built-in validation, min/max constraints, and stepping by a set increment (a screen reader swipes up or down; core’s stepper buttons are hidden on touch screens). Use NumberInput for quantities, measurements, percentages, and similar inputs.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The field takes role adjustable (value, increment/decrement actions) on top of the platform text field; whether VoiceOver and TalkBack still offer text editing on it is not measured.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.",
    bestPractices: [
      {
        guidance: true,
        description: "Let people paste formatted numbers: a pasted 1,234,234,234 is read under the field's locale and commits as 1234234234 on blur. Typing is never intercepted.",
      },
      {
        guidance: true,
        description: "Set min, max, and step to guide users toward valid values.",
      },
      {
        guidance: true,
        description: "Show units (e.g. \"%\" or \"GB\") so users know what the number represents.",
      },
      {
        guidance: true,
        description: "Core’s isWheelEnabled (pointer-wheel stepping) is web-only: touch screens have no scroll wheel over a field.",
      },
      {
        guidance: false,
        description: "Use NumberInput for free-form text that happens to contain numbers; use TextInput instead.",
      },
      {
        guidance: false,
        description: "Set both isOptional and isRequired on the same field.",
      },
      {
        guidance: false,
        description: "Wrap a disabled NumberInput in Tooltip to explain why it's disabled. Use the disabledMessage prop, which attaches the reason to the field itself.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the input (always rendered for accessibility).",
      required: true,
    },
    {
      name: "value",
      type: "number | null",
      description: "Current value of the input.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: number) => void",
      description: "Callback fired when a valid text edit commits on blur or Enter, or when a step or clear control changes the value.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant.",
      default: "'md'",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hide the label (still accessible to screen readers).",
    },
    {
      name: "description",
      type: "string",
      description: "Description text displayed between the label and input.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Whether the field is optional (mutually exclusive with isRequired).",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Whether the field is required (mutually exclusive with isOptional).",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the input is disabled.",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Makes the input read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only input is not dimmed and keeps its form value. Stepping is off in every form while read-only: arrow keys, the wheel, and the number steppers. isDisabled takes precedence when both are set.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip and keeps the input focusable (the field becomes read-only). Use this instead of wrapping a disabled NumberInput in Tooltip.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text to display in an info icon at the end of the label.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon to display at the start of the input. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "Icon to display before the label text. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "Validation status with optional message. Typing never shows a rejection: a typed number is complete only at commit. When Enter or blur meets text that is not a number, a fraction in an integer-only field, or any number while min is above max, the text stays in the field and the field shows its own error message in place of status. An error status with a message shows instead of that message, and the rejection is still announced and marks the field invalid. A warning or success status, or an error status without a message, never replaces it. A number outside an ordinary range clamps instead.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon.",
      default: "'attached'",
    },
    {
      name: "min",
      type: "number",
      description: "Minimum value allowed. A smaller entry commits at this value on blur or Enter.",
    },
    {
      name: "max",
      type: "number",
      description: "Maximum value allowed. A larger entry commits at this value on blur or Enter.",
    },
    {
      name: "step",
      type: "number",
      description: "Step increment for the input.",
      default: "1",
    },
    {
      name: "hasNumberSteppers",
      type: "boolean",
      description: "Shows increment and decrement buttons at the end of the input on fine pointers. Hidden on coarse pointers (such as touch screens); text entry and keyboard stepping remain available. Holding a button with a mouse or a pen repeats the step and commits once, when the hold ends.",
      default: "false",
    },
    {
      name: "units",
      type: "string",
      description: "Units text to display at the end of the input (e.g., \"%\" or \"GB\").",
    },
    {
      name: "isIntegerOnly",
      type: "boolean",
      description: "Only allow integer values (no floating point).",
    },
    {
      name: "width",
      type: "number",
      description: "Width of the field in dp. Sizes the whole field (label, control, and status) so they stay aligned.",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Whether to focus the input on mount.",
    },
    {
      name: "onEnter",
      type: "() => void",
      description: "Callback fired when the user presses the Enter key.",
    },
  ],
  examples: [],
};

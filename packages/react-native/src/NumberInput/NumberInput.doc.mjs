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
    description: "A form input for numeric values with built-in validation, min/max constraints, and stepping by a set increment (a screen reader swipes up or down; core’s stepper buttons are hidden on touch screens).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The field takes role adjustable (value, increment/decrement actions) on top of the platform text field; whether VoiceOver and TalkBack still offer text editing on it is not measured.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.",
    bestPractices: [
      {
        guidance: true,
        description: "Core’s isWheelEnabled (pointer-wheel stepping) is web-only: touch screens have no scroll wheel over a field.",
      },
    ],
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
      type: "number | null",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: number) => void",
      description: "onChange.",
      required: true,
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the input focusable (the field becomes read-only).",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "startIcon.",
    },
    {
      name: "labelIcon",
      type: "IconName",
      description: "labelIcon.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
      default: "'attached'",
    },
    {
      name: "min",
      type: "number",
      description: "min.",
    },
    {
      name: "max",
      type: "number",
      description: "max.",
    },
    {
      name: "step",
      type: "number",
      description: "step.",
      default: "1",
    },
    {
      name: "hasNumberSteppers",
      type: "boolean",
      description: "hasNumberSteppers.",
      default: "false",
    },
    {
      name: "units",
      type: "string",
      description: "units.",
    },
    {
      name: "isIntegerOnly",
      type: "boolean",
      description: "isIntegerOnly.",
    },
    {
      name: "width",
      type: "number",
      description: "Width of the field in dp.",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "hasAutoFocus.",
    },
    {
      name: "onEnter",
      type: "() => void",
      description: "onEnter.",
    },
  ],
  examples: [],
};

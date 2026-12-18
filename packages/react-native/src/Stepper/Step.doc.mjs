// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Step",
  displayName: "Step",
  import: "@astryxdesign/react-native",
  group: "Stepper",
  category: "Navigation",
  usage: {
    description: "Individual step within a Stepper. Renders a progress-bar segment, an indicator, and a label with optional description. Progress (completed/active/not-started) is derived from the parent Stepper's activeStep and this step's step index.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- indicator takes 'auto' | 'number' | 'none' only: a custom indicator node is not offered",
  },
  props: [
    {
      name: "step",
      type: "number",
      description: "Zero-based index of this step. Used to derive progress (completed/active/not-started) relative to the parent activeStep.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Step label text. Kept to a single line and ellipsized when the step is narrower than the label, so a row of horizontal steps stays the same height and the track under them stays straight. The full string is still read out as part of the step, so a truncated label costs nothing in the accessible name — but short labels survive narrow layouts better.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "Optional description shown below the label for additional context.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Content rendered below the label and description. Useful in vertical steppers for form fields or detailed step content. In a compact horizontal Stepper, the content remains mounted to preserve local state while it is hidden with the expanded step details.",
    },
    {
      name: "status",
      type: "'accent' | 'success' | 'warning' | 'error'",
      description: "Semantic color for the step. Controls color only and maps to the global Astryx semantic tokens. Leave unset for the progress-derived default coloring.",
    },
    {
      name: "indicator",
      type: "'auto' | 'number' | 'none'",
      description: "What to show as the step indicator. 'auto' shows a number until completed then a check, 'number' always shows a numbered badge, 'none' hides it, or pass any ReactNode (e.g. an Icon) for a fully custom indicator.",
      default: "'auto'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables interaction and dims the step indicator and label.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Marks the step as optional, appending an \"Optional\" affordance after the label.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Trailing content rendered at the end of the label row.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Controls vertical padding of the step. Falls back to the stepper-level density when unset.",
    },
  ],
  examples: [
    {
      label: "Step in a vertical Stepper",
      code: `
import {Step, Stepper} from '@astryxdesign/react-native';

<Stepper
  activeStep={1}
  orientation="vertical"
>
  <Step step={0} label="Account" />
  <Step
    step={1}
    label="Billing address"
    description="Used for invoices and tax"
  />
  <Step step={2} label="Review" />
</Stepper>
`,
    },
    {
      label: "Step with content below the label",
      code: `
import {Step, Stepper, Text} from '@astryxdesign/react-native';

<Stepper
  activeStep={1}
  orientation="vertical"
>
  <Step step={0} label="Cart" />
  <Step
    step={1}
    label="Shipping"
    description="Where should we send it?"
  >
    <Text>
      Standard delivery arrives in three to five days.
    </Text>
  </Step>
</Stepper>
`,
    },
  ],
};

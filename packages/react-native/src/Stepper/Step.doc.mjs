// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Step",
  displayName: "Step",
  import: "@astryxdesign/react-native",
  group: "Stepper",
  category: "Navigation",
  usage: {
    description: "One step of a Stepper: its track, indicator, label, description and optional content.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- indicator takes 'auto' | 'number' | 'none' only: a custom indicator node is not offered",
  },
  props: [
    {
      name: "step",
      type: "number",
      description: "step.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
    },
    {
      name: "status",
      type: "'accent' | 'success' | 'warning' | 'error'",
      description: "status.",
    },
    {
      name: "indicator",
      type: "'auto' | 'number' | 'none'",
      description: "indicator.",
      default: "'auto'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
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

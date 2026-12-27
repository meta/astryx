// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Stepper",
  displayName: "Stepper",
  import: "@astryxdesign/react-native",
  group: "Stepper",
  category: "Navigation",
  keywords: [
    "stepper",
    "steps",
    "wizard",
    "workflow",
    "progress",
    "multi-step",
    "form wizard",
    "onboarding",
  ],
  usage: {
    description: "Progress through an ordered sequence of steps.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- advancing one step does not grow the track fill along the covered span: every change applies at once\n- the list is not an ordered list to VoiceOver (React Native has no list semantics on iOS); each step speaks its position, and the list name is leading words\n- the step-connector gap (core --step-connector-gap) is not offered: theme component variables are phase 2",
    bestPractices: [],
  },
  props: [
    {
      name: "activeStep",
      type: "number",
      description: "activeStep.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "children.",
      required: true,
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "orientation.",
      default: "'horizontal'",
    },
    {
      name: "onStepClick",
      type: "(index: number) => void",
      description: "Called when a step is pressed or a compact summary control is used.",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
      default: "'balanced'",
    },
    {
      name: "indicatorPosition",
      type: "'separated' | 'on-track'",
      description: "indicatorPosition.",
      default: "'separated'",
    },
    {
      name: "horizontalOptions",
      type: "{minimumStepWidth: number; collapsedVariant: 'withLabelAndControls' | 'withLabel' | 'hiddenLabel'}",
      description: "minimumStepWidth is the per-step threshold in dp.",
    },
  ],
  examples: [
    {
      label: "Vertical onboarding with content",
      code: `
import {Button, Step, Stepper, Text} from '@astryxdesign/react-native';

<Stepper
  orientation="vertical"
  activeStep={1}
  onStepClick={setActiveStep}
>
  <Step
    step={0}
    label="Create account"
    description="Email and password"
  />
  <Step
    step={1}
    label="Profile"
    description="Name and photo"
    isOptional
    endContent={
      <Button
        label="Skip"
        variant="ghost"
        size="sm"
        onClick={handleClick}
      />
    }
  >
    <Text>
      Add a display name so teammates recognise you.
    </Text>
  </Step>
  <Step step={2} label="Invite your team" isDisabled />
  <Step step={3} label="Done" />
</Stepper>
`,
    },
    {
      label: "Non-linear navigation",
      code: `
import {Step, Stepper} from '@astryxdesign/react-native';

<Stepper
  orientation="vertical"
  activeStep={2}
  onStepClick={setActiveStep}
>
  <Step
    step={0}
    label="Create account"
    description="Email and password"
  />
  <Step
    step={1}
    label="Profile"
    description="Name and photo"
    isOptional
  />
  <Step
    step={2}
    label="Invite your team"
    description="Add people now or later"
  />
  <Step step={3} label="Done" isDisabled />
</Stepper>
`,
    },
    {
      label: "Narrow horizontal stepper",
      code: `
import {Step, Stepper} from '@astryxdesign/react-native';

<Stepper
  horizontalOptions={{
    minimumStepWidth: 400,
    collapsedVariant: "withLabelAndControls",
  }}
  activeStep={1}
  onStepClick={setActiveStep}
>
  <Step
    step={0}
    label="Create account"
    description="Email and password"
  />
  <Step
    step={1}
    label="Profile"
    description="Name and photo"
    isOptional
  />
  <Step
    step={2}
    label="Invite your team"
    description="Add people now or later"
  />
  <Step step={3} label="Done" status="success" />
</Stepper>
`,
    },
  ],
};

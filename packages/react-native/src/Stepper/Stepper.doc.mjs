// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Steppers display progress through a sequence of logical and numbered steps. Use them for multi-step workflows like forms, onboarding flows, or checkout processes where users need to see their position and the steps ahead.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- advancing one step does not grow the track fill along the covered span: every change applies at once\n- the list is not an ordered list to VoiceOver (React Native has no list semantics on iOS); each step speaks its position, and the list name is leading words\n- the step-connector gap (core --step-connector-gap) is not offered: theme component variables are phase 2",
    bestPractices: [
      {
        guidance: true,
        description: "Keep step labels short and descriptive: \"Payment\" not \"Enter your payment information\".",
      },
      {
        guidance: true,
        description: "Use the vertical orientation when steps carry longer descriptions. A horizontal stepper handles narrow containers itself: once the frame gives each step less than horizontalOptions.minimumStepWidth (112 dp by default) it drops the labels for a segmented track and uses the configured collapsedVariant beneath it.",
      },
      {
        guidance: true,
        description: "Set horizontalOptions.collapsedVariant to 'withLabel' when the page already supplies Back/Continue, or to 'hiddenLabel' when surrounding UI owns both the current-step heading and navigation and only a bare progress track is needed.",
      },
      {
        guidance: true,
        description: "Provide onStepClick for non-linear workflows where users may need to revisit earlier steps.",
      },
      {
        guidance: true,
        description: "Use status only to apply a semantic color (accent/success/warning/error); pass a custom icon for richer indicators.",
      },
      {
        guidance: false,
        description: "Use a stepper for fewer than 3 steps; a simple heading or progress bar works better.",
      },
      {
        guidance: false,
        description: "Use more than 7 steps; consider grouping related steps or using a different pattern.",
      },
    ],
  },
  props: [
    {
      name: "activeStep",
      type: "number",
      description: "Zero-based index of the currently active step. Steps before this index are marked as completed.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Step elements to render in the stepper.",
      required: true,
    },
    {
      name: "orientation",
      type: "'horizontal' | 'vertical'",
      description: "Layout direction of the stepper.",
      default: "'horizontal'",
    },
    {
      name: "onStepClick",
      type: "(index: number) => void",
      description: "Called when a step is pressed or a compact summary control is used. Enables non-linear navigation. Every step becomes a button until a horizontal Stepper collapses: enabled steps activate, and disabled steps stay focusable and are announced as unavailable but do not activate. When collapsed, navigation moves to summary controls that skip disabled steps.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label describing the set of steps (applied to the ordered list). Defaults to a localized \"Progress\".",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Controls the padding of all steps.",
      default: "'balanced'",
    },
    {
      name: "indicatorPosition",
      type: "'separated' | 'on-track'",
      description: "Position of step indicators relative to the connector track.",
      default: "'separated'",
    },
    {
      name: "horizontalOptions",
      type: "{minimumStepWidth: number; collapsedVariant: 'withLabelAndControls' | 'withLabel' | 'hiddenLabel'}",
      description: "Options for horizontal collapse. minimumStepWidth is the per-step threshold in dp. collapsedVariant selects a label with controls, the label alone, or a bare progress track with no compact row. Controls appear only for withLabelAndControls when onStepClick is set, and every step keeps its accessible name.",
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

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'Step',
  subComponentOf: 'Stepper',
  displayName: 'Step',
  group: 'Stepper',
  category: 'Navigation',
  isHiddenFromOverview: true,
  description:
    "Individual step within a Stepper. Renders a progress-bar segment, an indicator, and a label with optional description. Progress (completed/active/not-started) is derived from the parent Stepper's activeStep and this step's step index.",
  usage: {
    description:
      "Use one Step per stage inside a Stepper. Each step reads its progress from its `step` index against the Stepper's `activeStep`; give the Stepper `onStepClick` to make steps buttons that ask to go to their stage.",
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep labels short. A label stays on one line and ellipsizes when its step is narrow; the full label stays in the accessible name.',
      },
      {
        guidance: true,
        description:
          "Give a disabled step a `description` that says why. In a clickable Stepper the description describes the step's button, so the reason reaches assistive technology.",
      },
      {
        guidance: false,
        description:
          'Do not rely on `status` color with `indicator="number"`, a custom indicator, or `indicator="none"`. Only the default \'auto\' indicator adds a status glyph, and not on the current step, which keeps its ring; there and in the other modes status shows by color or only in the hidden status word.',
      },
      {
        guidance: false,
        description:
          "Do not put information a user needs only in `isOptional` or `endContent` of a clickable step. A clickable step's accessible name is its number, label and status word, so the Optional cue and end content do not reach assistive technology.",
      },
    ],
  },
  props: [
    {
      name: 'step',
      type: 'number',
      description:
        'Zero-based index of this step. Used to derive progress (completed/active/not-started) relative to the parent activeStep.',
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Step label text. Kept to a single line and ellipsized when the step is narrower than the label, so a row of horizontal steps stays the same height and the track under them stays straight. The full string is still read out as part of the step, so a truncated label costs nothing in the accessible name — but short labels survive narrow layouts better.',
      required: true,
    },
    {
      name: 'description',
      type: 'string',
      description:
        'Optional description shown below the label for additional context.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Content rendered below the label and description. Useful in vertical steppers for form fields or detailed step content. In a compact horizontal Stepper, the content remains mounted to preserve local state while it is hidden with the expanded step details.',
    },
    {
      name: 'status',
      type: "'accent' | 'success' | 'warning' | 'error'",
      description:
        'Semantic status for the step, mapped to the global Astryx semantic tokens. With the default \'auto\' indicator, `success`, `warning` and `error` also swap in a matching status glyph on every step except the current one, which keeps its ring; with \'number\', status colors only the badges of reached steps. `accent` is color only. Status never recolors the progress bar. `success`, `warning` and `error` also reach assistive technology as a hidden status word ("completed", "warning", "error"). Leave unset for the progress-derived default coloring.',
    },
    {
      name: 'indicator',
      type: "'auto' | 'number' | 'none' | ReactNode",
      description:
        "What to show as the step indicator. 'auto' shows the step number until the step is reached, a ring on the current step, and a check once it is completed; 'number' always shows a numbered badge; 'none' hides it; or pass any ReactNode (e.g. an Icon) for a fully custom indicator. The indicator is hidden from assistive technology.",
      slotElements: [{__element: 'Icon', props: {icon: 'check', size: 'sm'}}],
      default: "'auto'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Dims the step indicator and label and blocks activation. In a clickable Stepper the step keeps its button, focusable and announced as disabled, so keyboard users still reach it.',
      default: 'false',
    },
    {
      name: 'isOptional',
      type: 'boolean',
      description:
        'Marks the step as optional, appending an "Optional" affordance after the label.',
      default: 'false',
    },
    {
      name: 'endContent',
      type: 'ReactNode',
      description: 'Trailing content rendered at the end of the label row.',
    },
    {
      name: 'density',
      type: "'compact' | 'balanced' | 'spacious'",
      description:
        "Controls the step's padding: block padding in every layout, inline padding too for 'spacious' separated steps, and both axes for vertical on-track steps. Falls back to the stepper-level density when unset.",
    },
  ],
  // A Step reads its progress from the parent Stepper's context and throws
  // without one, so the preview needs a real Stepper around it. Without this
  // block Step inherits Stepper's playground, which renders it bare and hands
  // it the parent's `activeStep`. The wrapper is vertical because that is the
  // orientation where one step shows its whole anatomy — indicator, label, and
  // description stacked — and `step` matches the wrapper's `activeStep` so the
  // preview opens on the current step rather than an inert upcoming one.
  playground: {
    wrapper: {
      component: 'Stepper',
      props: {activeStep: 1, orientation: 'vertical'},
    },
    defaults: {
      step: 1,
      label: 'Billing address',
      description: 'Used for invoices and tax',
    },
  },
};

// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useStepperContext',
  displayName: 'useStepperContext',
  keywords: ['stepper', 'step', 'context', 'active step'],
  params: [],
  returns: [
    {
      name: 'activeStep',
      type: 'number',
      description: 'The active step index.',
    },
    {
      name: 'previousActiveStep',
      type: 'number',
      description: 'The active step the Stepper last rendered with.',
    },
    {
      name: 'orientation',
      type: 'StepperOrientation',
      description: 'The Stepper orientation.',
    },
    {
      name: 'isNonLinear',
      type: 'boolean',
      description: 'Whether steps can be visited in any order.',
    },
    {
      name: 'onStepClick',
      type: '((index: number) => void) | null',
      description: 'Called with a step index when a step is clicked; null when steps are not clickable.',
    },
    {
      name: 'density',
      type: 'StepperDensity',
      description: 'The Stepper density.',
    },
    {
      name: 'indicatorPosition',
      type: 'StepperIndicatorPosition',
      description: 'Where each step places its indicator.',
    },
    {
      name: 'registerStep',
      type: '(index: number, options?: StepperRegistrationOptions) => () => void',
      description: 'Registers a step index and returns its cleanup.',
    },
  ],
  usage: {
    description:
      'Reads the enclosing Stepper, for a custom step. Throws outside a Stepper.',
  },
  relatedComponents: ['Stepper', 'Step'],
  importPath: '@astryxdesign/core/Stepper',
  category: 'navigation',
};

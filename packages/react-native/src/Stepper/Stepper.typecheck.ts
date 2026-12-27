// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Stepper (rn-library.md section 4). No runtime.
import type {StepperProps} from './Stepper';

export const accepted: StepperProps[] = [
  {activeStep: 0, children: null},
  {
    activeStep: 2,
    children: null,
    orientation: 'vertical',
    onStepClick: (index: number): number => index,
    label: 'Checkout',
    density: 'spacious',
    indicatorPosition: 'on-track',
    horizontalOptions: {minimumStepWidth: 80, collapsedVariant: 'hiddenLabel'},
    id: 's',
    isHidden: false,
  },
];

export const rejected: StepperProps[] = [
  // prettier-ignore
  // @ts-expect-error activeStep is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error children is required
  {activeStep: 0},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {activeStep: 0, children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {activeStep: 0, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {activeStep: 0, children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {activeStep: 0, children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label is)
  {activeStep: 0, children: null, accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error horizontalOptions needs both members
  {activeStep: 0, children: null, horizontalOptions: {minimumStepWidth: 80}},
  // prettier-ignore
  // @ts-expect-error orientation is a closed set
  {activeStep: 0, children: null, orientation: 'row'},
];

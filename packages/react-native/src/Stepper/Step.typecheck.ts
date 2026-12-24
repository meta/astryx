// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Step (rn-library.md section 4). No runtime.
import type {StepProps} from './Step';

export const accepted: StepProps[] = [
  {step: 0, label: 'Cart'},
  {
    step: 1,
    label: 'Shipping',
    description: 'Address',
    children: null,
    status: 'error',
    indicator: 'none',
    isDisabled: true,
    isOptional: true,
    endContent: null,
    density: 'compact',
    id: 's',
    isHidden: false,
  },
];

export const rejected: StepProps[] = [
  // prettier-ignore
  // @ts-expect-error step and label are required
  {},
  // prettier-ignore
  // @ts-expect-error label is required
  {step: 0},
  // prettier-ignore
  // @ts-expect-error a custom indicator node is not offered (type override, DECISIONS I2)
  {step: 0, label: 'x', indicator: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {step: 0, label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {step: 0, label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {step: 0, label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {step: 0, label: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error status is a closed set
  {step: 0, label: 'x', status: 'info'},
];

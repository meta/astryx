// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ProgressBar (rn-library.md section 4). No runtime.
import type {ProgressBarProps} from './ProgressBar';

export const accepted: ProgressBarProps[] = [
  {label: 'Uploading'},
  {
    label: 'Goal',
    value: 3,
    max: 5,
    isLabelHidden: true,
    hasValueLabel: true,
    variant: 'success',
    isIndeterminate: false,
    marks: [{value: 4, label: 'Target'}],
    isDisabled: false,
    id: 'p',
    isHidden: false,
  },
];

export const rejected: ProgressBarProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {value: 10},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {label: 'x', variant: 'info'},
  // prettier-ignore
  // @ts-expect-error a mark needs its label
  {label: 'x', marks: [{value: 4}]},
  // prettier-ignore
  // @ts-expect-error formatValueLabel returns a value: web-only
  {label: 'x', formatValueLabel: () => 'half'},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];

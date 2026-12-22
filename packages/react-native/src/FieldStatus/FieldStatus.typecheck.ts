// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for FieldStatus (rn-library.md section 4). No runtime.
import type {FieldStatusProps} from './FieldStatus';

export const accepted: FieldStatusProps[] = [
  {type: 'error', message: 'Required'},
  {
    type: 'success',
    message: 'Saved',
    variant: 'detached',
    id: 'email-status',
    isHidden: false,
  },
];

export const rejected: FieldStatusProps[] = [
  // prettier-ignore
  // @ts-expect-error type is required
  {message: 'x'},
  // prettier-ignore
  // @ts-expect-error message is required
  {type: 'error'},
  // prettier-ignore
  // @ts-expect-error type is a closed set
  {type: 'info', message: 'x'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set (core has no tooltip variant on FieldStatus)
  {type: 'error', message: 'x', variant: 'tooltip'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {type: 'error', message: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {type: 'error', message: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {type: 'error', message: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {type: 'error', message: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {type: 'error', message: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {type: 'error', message: 'x', accessibilityLabel: 'x'},
];

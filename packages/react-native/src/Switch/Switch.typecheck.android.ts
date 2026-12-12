// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Switch, Android view (rn-library.md section 4): core props + labelPosition/labelSpacing.
import type {SwitchProps} from './Switch.android';

export const accepted: SwitchProps[] = [
  {label: 'Wi-Fi', value: true, labelPosition: 'start', labelSpacing: 'spread'},
  {label: 'x', value: false, labelPosition: 'end', labelSpacing: 'hug'},
];

export const rejected: SwitchProps[] = [
  // prettier-ignore
  // @ts-expect-error labelPosition is start | end
  {label: 'x', value: true, labelPosition: 'top'},
  // prettier-ignore
  // @ts-expect-error labelSpacing is hug | spread
  {label: 'x', value: true, labelSpacing: 'wide'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', value: true, style: {}},
];

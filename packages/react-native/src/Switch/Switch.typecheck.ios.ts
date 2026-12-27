// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Switch, iOS view (rn-library.md section 4): core props only; the row layout is the system's.
import type {SwitchProps} from './Switch.ios';

export const accepted: SwitchProps[] = [
  {label: 'Wi-Fi', value: true, onChange: (_checked: boolean) => undefined},
];

export const rejected: SwitchProps[] = [
  // prettier-ignore
  // @ts-expect-error labelPosition is Android-only (Apple rows follow the system toggle layout)
  {label: 'x', value: true, labelPosition: 'start'},
  // prettier-ignore
  // @ts-expect-error labelSpacing is Android-only (Apple rows use the system's spacing)
  {label: 'x', value: true, labelSpacing: 'spread'},
];

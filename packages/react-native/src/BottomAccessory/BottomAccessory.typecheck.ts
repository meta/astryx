// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BottomAccessory (rn-library.md section 4). No runtime.
import type {BottomAccessoryProps} from './BottomAccessory';

export const accepted: BottomAccessoryProps[] = [
  {children: null},
  {
    children: 'Now playing',
    onClick: () => undefined,
    label: 'Now playing',
    id: 'a',
  },
];

export const rejected: BottomAccessoryProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {label: 'Now playing'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
];

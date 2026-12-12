// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BottomSheet, Android view (rn-library.md section 4): core props only. No runtime.
import type {BottomSheetProps} from './BottomSheet.android';

export const accepted: BottomSheetProps[] = [
  {label: 'x', children: null, height: 'tall', snapPoints: [0.5]},
];

export const rejected: BottomSheetProps[] = [
  // prettier-ignore
  // @ts-expect-error presentation is an iOS prop (Android has no native sheet host; the drawn sheet)
  {label: 'x', children: null, presentation: 'native'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
];

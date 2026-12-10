// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BottomSheet, iOS view (rn-library.md section 4): core props + presentation. No runtime.
import type {BottomSheetProps} from './BottomSheet.ios';

export const accepted: BottomSheetProps[] = [
  {label: 'x', children: null, presentation: 'auto'},
  {
    label: 'x',
    children: null,
    presentation: 'native',
    height: 'hug',
    snapPoints: [0.25],
  },
  {label: 'x', children: null, presentation: 'drawn', hasScrim: false},
];

export const rejected: BottomSheetProps[] = [
  // prettier-ignore
  // @ts-expect-error presentation is auto | native | drawn
  {label: 'x', children: null, presentation: 'pageSheet'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
];

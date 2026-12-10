// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BarTitleCapsule (rn-library.md section 4). No runtime.
import type {BarTitleCapsuleProps} from './BarTitleCapsule';

export const accepted: BarTitleCapsuleProps[] = [
  {label: 'Ada Park'},
  {
    label: 'Ada Park',
    leading: null,
    accessibilityLabel: 'Ada Park, contact',
    accessibilityHint: 'Shows contact details',
    onClick: () => undefined,
    id: 'title',
    isHidden: false,
  },
  {label: 'Ada Park', onPress: () => undefined},
];

export const rejected: BarTitleCapsuleProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {leading: null},
  // prettier-ignore
  // @ts-expect-error onClick is a function, not a string
  {label: 'x', onClick: 'open'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
];

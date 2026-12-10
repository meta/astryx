// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AvatarGroupOverflow (rn-library.md section 4). No runtime.
import type {AvatarGroupOverflowProps} from './AvatarGroupOverflow';

export const accepted: AvatarGroupOverflowProps[] = [
  {count: 3},
  {
    count: 120,
    children: '99+',
    onClick: () => undefined,
    id: 'o',
    isHidden: false,
  },
];

export const rejected: AvatarGroupOverflowProps[] = [
  // prettier-ignore
  // @ts-expect-error count is required
  {children: '+2'},
  // prettier-ignore
  // @ts-expect-error count is a number
  {count: '2'},
  // prettier-ignore
  // @ts-expect-error the custom count is words (a text slot)
  {count: 2, children: {}},
  // prettier-ignore
  // @ts-expect-error onClick takes no argument
  {count: 2, onClick: (event: string) => event},
  // onPress is the same press as onClick: either name type-checks
  {count: 2, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {count: 2, ref: null},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {count: 2, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {count: 2, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {count: 2, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {count: 2, accessibilityLabel: 'x'},
];

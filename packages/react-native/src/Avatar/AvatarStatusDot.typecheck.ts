// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AvatarStatusDot (rn-library.md section 4). No runtime.
import type {AvatarStatusDotProps} from './AvatarStatusDot';

export const accepted: AvatarStatusDotProps[] = [
  {},
  {variant: 'neutral', label: 'Away', id: 'dot', isHidden: false},
];

export const rejected: AvatarStatusDotProps[] = [
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {variant: 'warning'},
  // prettier-ignore
  // @ts-expect-error icon is web-only (free-form content)
  {icon: null},
  // prettier-ignore
  // @ts-expect-error the label is words
  {label: 3},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
];

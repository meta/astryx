// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNavItem (rn-library.md section 4). No runtime.
import type {TopNavItemProps} from './TopNavItem';

export const accepted: TopNavItemProps[] = [
  {label: 'Projects'},
  {
    label: 'Search',
    href: 'https://example.com',
    isSelected: true,
    isDisabled: false,
    isIconOnly: true,
    icon: 'search',
    children: null,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: TopNavItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {href: '/x'},
  // prettier-ignore
  // @ts-expect-error icon is a shared icon name
  {label: 'x', icon: 'not-an-icon'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {label: 'x', as: 'a'},
  // prettier-ignore
  // @ts-expect-error onClick is not part of TopNavItem's contract
  {label: 'x', onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop: label names the item
  {label: 'x', accessibilityLabel: 'x'},
];

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MoreMenu (rn-library.md section 4). No runtime.

import type {MoreMenuProps} from './MoreMenu';

export const accepted: MoreMenuProps[] = [
  {items: []},
  {
    items: [{label: 'Edit'}],
    label: 'More',
    variant: 'secondary',
    size: 'lg',
    icon: 'menu',
    isDisabled: true,
    placement: 'above',
    alignment: 'end',
    presentation: 'adaptive',
    onOpenChange: (isOpen: boolean) => isOpen,
    id: 'm',
    isHidden: false,
  },
];

export const rejected: MoreMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error items are required
  {label: 'More'},
  // prettier-ignore
  // @ts-expect-error icon is a shared icon name, not an element
  {items: [], icon: null},
  // prettier-ignore
  // @ts-expect-error variant is Button's closed set
  {items: [], variant: 'link'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {items: [], style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {items: [], xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {items: [], className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {items: [], onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {items: [], testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {items: [], accessibilityLabel: 'x'},
];

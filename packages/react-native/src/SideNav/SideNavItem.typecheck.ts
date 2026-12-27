// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for SideNavItem (rn-library.md section 4). No runtime.
import type {SideNavItemProps} from './SideNavItem';

export const accepted: SideNavItemProps[] = [
  {label: 'A'},
  {
    label: 'A',
    icon: 'check',
    selectedIcon: 'checkDouble',
    isSelected: true,
    isDisabled: false,
    href: 'https://example.com',
    onClick: () => undefined,
    endContent: null,
    actions: null,
    children: null,
    collapsible: {isCollapsed: true, onCollapsedChange: () => undefined},
    size: 'lg',
    id: 'i',
    isHidden: false,
  },
];

export const rejected: SideNavItemProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'A', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'A', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'A', className: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {label: 'A', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'A', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'A', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error label is required
  {icon: 'check'},
  // prettier-ignore
  // @ts-expect-error icon is a shared icon name
  {label: 'A', icon: null},
  // prettier-ignore
  // @ts-expect-error collapsible takes the config object (DECISIONS I2)
  {label: 'A', collapsible: true},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {label: 'A', as: 'a'},
];

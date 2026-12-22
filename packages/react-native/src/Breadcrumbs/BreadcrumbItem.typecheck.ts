// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BreadcrumbItem (rn-library.md section 4). No runtime.
import type {BreadcrumbItemProps} from './BreadcrumbItem';

export const accepted: BreadcrumbItemProps[] = [
  {children: 'Home'},
  {
    children: 'Home',
    href: 'https://example.com',
    onClick: () => undefined,
    isCurrent: false,
    startIcon: 'check',
    id: 'c',
    isHidden: true,
  },
];

export const rejected: BreadcrumbItemProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {},
  // prettier-ignore
  // @ts-expect-error children are words
  {children: null},
  // prettier-ignore
  // @ts-expect-error startIcon is a shared icon name
  {children: 'Home', startIcon: null},
  // prettier-ignore
  // @ts-expect-error menu is off in v1 (DECISIONS A3)
  {children: 'Home', menu: []},
  // prettier-ignore
  // @ts-expect-error menuSize is off in v1 (DECISIONS A3)
  {children: 'Home', menuSize: 'sm'},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {children: 'Home', as: 'a'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: 'Home', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {children: 'Home', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {children: 'Home', className: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {children: 'Home', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'Home', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'Home', accessibilityLabel: 'x'},
];

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for AppShell (rn-library.md section 4). No runtime.
import type {AppShellProps} from './AppShell';

export const accepted: AppShellProps[] = [
  {},
  {
    children: null,
    contentPadding: 4,
    topNav: null,
    sideNav: null,
    mobileNav: false,
    banner: null,
    height: 'auto',
    variant: 'wash',
    id: 'a',
    isHidden: false,
  },
  // Web's mobileNav config object: the drawer controlled from outside.
  {
    mobileNav: {
      isOpen: true,
      onOpenChange: (_isOpen: boolean) => undefined,
      content: null,
      hasToggle: false,
      breakpoint: 'md',
    },
  },
];

export const rejected: AppShellProps[] = [
  // prettier-ignore
  // @ts-expect-error style is not a prop (web styling input)
  {style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {variant: 'card'},
  // prettier-ignore
  // @ts-expect-error height is a closed set
  {height: 'full'},
  // prettier-ignore
  // @ts-expect-error contentPadding is a spacing step
  {contentPadding: 16},
];

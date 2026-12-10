// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for NavHeadingMenuItem (rn-library.md section 4). No runtime.
import type {NavHeadingMenuItemProps} from './NavHeadingMenuItem';

export const accepted: NavHeadingMenuItemProps[] = [
  {label: 'Dashboard'},
  {
    label: 'Docs',
    description: 'd',
    icon: 'info',
    href: 'https://example.com',
    onClick: () => undefined,
    isDisabled: true,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: NavHeadingMenuItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {href: '/x'},
  // prettier-ignore
  // @ts-expect-error label is words (core's other content is not offered)
  {label: {}},
  // prettier-ignore
  // @ts-expect-error icon is a shared icon name
  {label: 'x', icon: 'not-an-icon'},
  // prettier-ignore
  // @ts-expect-error onClick receives no event
  {label: 'x', onClick: (event: MouseEvent) => event},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {label: 'x', className: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];

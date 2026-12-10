// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNavMegaMenuItem (rn-library.md section 4). No runtime.
import type {TopNavMegaMenuItemProps} from './TopNavMegaMenuItem';

export const accepted: TopNavMegaMenuItemProps[] = [
  {title: 'Analytics'},
  {
    title: 'Analytics',
    description: 'd',
    icon: 'info',
    href: 'https://example.com',
    onClick: () => undefined,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: TopNavMegaMenuItemProps[] = [
  // prettier-ignore
  // @ts-expect-error title is required
  {description: 'd'},
  // prettier-ignore
  // @ts-expect-error icon is a shared icon name
  {title: 'x', icon: 'not-an-icon'},
  // prettier-ignore
  // @ts-expect-error onClick receives no event
  {title: 'x', onClick: (event: MouseEvent) => event},
  // prettier-ignore
  // @ts-expect-error as is web-only
  {title: 'x', as: 'a'},
  // onPress is the same press as onClick: either name type-checks
  {title: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {title: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {title: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {title: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {title: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {title: 'x', accessibilityLabel: 'x'},
];

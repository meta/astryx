// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNavMenu (rn-library.md section 4). No runtime.
import type {TopNavMenuProps} from './TopNavMenu';

export const accepted: TopNavMenuProps[] = [
  {label: 'Products', items: []},
  {
    label: 'Products',
    items: [
      {title: 'A', description: 'd', icon: 'info', href: 'https://example.com'},
    ],
    delay: 0,
    hideDelay: 100,
    id: 'm',
    isHidden: false,
  },
];

export const rejected: TopNavMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {items: []},
  // prettier-ignore
  // @ts-expect-error items are required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error an item needs a title
  {label: 'x', items: [{description: 'd'}]},
  // prettier-ignore
  // @ts-expect-error an item icon is a shared icon name
  {label: 'x', items: [{title: 't', icon: 'not-an-icon'}]},
  // prettier-ignore
  // @ts-expect-error delay is a number of milliseconds
  {label: 'x', items: [], delay: 'fast'},
  // prettier-ignore
  // @ts-expect-error there is no controlled open prop
  {label: 'x', items: [], isOpen: true},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', items: [], onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', items: [], style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', items: [], xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', items: [], className: 'x'},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', items: [], testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', items: [], accessibilityLabel: 'x'},
];

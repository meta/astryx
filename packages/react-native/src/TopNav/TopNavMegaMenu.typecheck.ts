// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for TopNavMegaMenu (rn-library.md section 4). No runtime.
import type {TopNavMegaMenuProps} from './TopNavMegaMenu';

export const accepted: TopNavMegaMenuProps[] = [
  {label: 'Products'},
  {
    label: 'Products',
    items: null,
    featured: null,
    delay: 0,
    hideDelay: 100,
    onOpenChange: () => undefined,
    id: 'm',
    isHidden: false,
  },
];

export const rejected: TopNavMegaMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {items: null},
  // prettier-ignore
  // @ts-expect-error onOpenChange reports a boolean
  {label: 'x', onOpenChange: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error there is no controlled open prop
  {label: 'x', isOpen: true},
  // prettier-ignore
  // @ts-expect-error delay is a number of milliseconds
  {label: 'x', delay: 'slow'},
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
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];

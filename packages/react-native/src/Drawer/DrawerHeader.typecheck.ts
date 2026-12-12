// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DrawerHeader (rn-library.md section 4). No runtime.
import type {DrawerHeaderProps} from './DrawerHeader';

export const accepted: DrawerHeaderProps[] = [
  {title: 'Details'},
  {
    title: 'Details',
    subtitle: 'us-east-1',
    onOpenChange: (isOpen: boolean) => isOpen,
    startContent: null,
    endContent: null,
    endContentEdgeCompensation: 'all',
    hasDivider: false,
    id: 'h',
    isHidden: false,
  },
];

export const rejected: DrawerHeaderProps[] = [
  // prettier-ignore
  // @ts-expect-error title is required
  {subtitle: 'x'},
  // prettier-ignore
  // @ts-expect-error endContentEdgeCompensation is a closed set
  {title: 'x', endContentEdgeCompensation: 'end'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {title: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {title: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {title: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {title: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {title: 'x', accessibilityLabel: 'x'},
];

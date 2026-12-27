// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MobileNav (rn-library.md section 4). No runtime.
import type {MobileNavProps} from './MobileNav';

export const accepted: MobileNavProps[] = [
  {children: null},
  {
    children: null,
    isOpen: true,
    onOpenChange: () => undefined,
    header: 'Navigation',
    side: 'auto',
    id: 'm',
    isHidden: false,
  },
];

export const rejected: MobileNavProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {isOpen: true},
  // prettier-ignore
  // @ts-expect-error width is web-only (Drawer takes no width)
  {children: null, width: 320},
  // prettier-ignore
  // @ts-expect-error side is a closed set
  {children: null, side: 'left'},
  // prettier-ignore
  // @ts-expect-error onOpenChange reports a boolean
  {children: null, onOpenChange: (event: {nativeEvent: unknown}) => event},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: null, accessibilityLabel: 'x'},
];

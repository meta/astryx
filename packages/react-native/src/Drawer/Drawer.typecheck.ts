// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Drawer (rn-library.md section 4). No runtime.
import type {DrawerProps} from './Drawer';

const base = {
  isOpen: true,
  onOpenChange: (isOpen: boolean) => isOpen,
  label: 'Details',
  children: null,
};

export const accepted: DrawerProps[] = [
  base,
  {
    ...base,
    side: 'start',
    experimental: {isFullWidthOnMobile: true},
    hasScrim: false,
    purpose: 'required',
    padding: 0,
    id: 'd',
    isHidden: false,
  },
];

export const rejected: DrawerProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {isOpen: true, onOpenChange: base.onOpenChange, children: null},
  // prettier-ignore
  // @ts-expect-error width is web-only (a number/CSS-length union)
  {...base, width: 360},
  // prettier-ignore
  // @ts-expect-error side is logical: start | end
  {...base, side: 'left'},
  // prettier-ignore
  // @ts-expect-error experimental takes only isFullWidthOnMobile
  {...base, experimental: {isFloating: true}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...base, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {...base, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {...base, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {...base, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {...base, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is the label
  {...base, accessibilityLabel: 'x'},
];

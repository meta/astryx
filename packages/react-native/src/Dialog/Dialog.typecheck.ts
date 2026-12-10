// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Dialog (rn-library.md section 4). No runtime.
import type {DialogProps} from './Dialog';

const onOpenChange = (isOpen: boolean) => isOpen;

export const accepted: DialogProps[] = [
  {isOpen: true, onOpenChange, children: null},
  {
    isOpen: false,
    onOpenChange,
    children: null,
    variant: 'fullscreen',
    purpose: 'required',
    isInline: true,
    id: 'd',
    isHidden: false,
  },
];

export const rejected: DialogProps[] = [
  // prettier-ignore
  // @ts-expect-error isOpen is required (controlled)
  {onOpenChange, children: null},
  // prettier-ignore
  // @ts-expect-error onOpenChange is required
  {isOpen: true, children: null},
  // prettier-ignore
  // @ts-expect-error children is required
  {isOpen: true, onOpenChange},
  // prettier-ignore
  // @ts-expect-error width is web-only (DECISIONS A4)
  {isOpen: true, onOpenChange, children: null, width: 400},
  // prettier-ignore
  // @ts-expect-error padding is web-only (DECISIONS A4)
  {isOpen: true, onOpenChange, children: null, padding: 4},
  // prettier-ignore
  // @ts-expect-error maxHeight is web-only (a CSS length union)
  {isOpen: true, onOpenChange, children: null, maxHeight: '75dvh'},
  // prettier-ignore
  // @ts-expect-error position is web-only (no portable DialogPosition yet)
  {isOpen: true, onOpenChange, children: null, position: {top: 0}},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {isOpen: true, onOpenChange, children: null, variant: 'sheet'},
  // prettier-ignore
  // @ts-expect-error purpose is a closed set
  {isOpen: true, onOpenChange, children: null, purpose: 'alert'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {isOpen: true, onOpenChange, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {isOpen: true, onOpenChange, children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {isOpen: true, onOpenChange, children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {isOpen: true, onOpenChange, children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {isOpen: true, onOpenChange, children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a platform override
  {isOpen: true, onOpenChange, children: null, accessibilityLabel: 'x'},
];

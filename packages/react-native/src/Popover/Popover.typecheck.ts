// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Popover (rn-library.md section 4). No runtime.
import type {PopoverProps} from './Popover';

export const accepted: PopoverProps[] = [
  {content: null},
  {
    content: null,
    children: null,
    placement: 'start',
    alignment: 'center',
    isOpen: true,
    onOpenChange: (isOpen: boolean) => isOpen,
    isEnabled: false,
    padding: 0,
    label: 'Recent',
    isModal: false,
    hasCloseButton: false,
    closeButtonLabel: 'Close',
    hasAutoFocus: false,
    hasLightDismiss: false,
    hasEscapeDismiss: false,
    presentation: 'adaptive',
    id: 'p',
    isHidden: false,
  },
];

export const rejected: PopoverProps[] = [
  // prettier-ignore
  // @ts-expect-error content is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error width is web-only (a number/CSS-length union)
  {content: null, width: 320},
  // prettier-ignore
  // @ts-expect-error role is web-only (a web name)
  {content: null, role: 'none'},
  // prettier-ignore
  // @ts-expect-error anchorRef is web-only (web element reference)
  {content: null, anchorRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error presentation is a closed set
  {content: null, presentation: 'modal'},
  // prettier-ignore
  // @ts-expect-error padding is a spacing step
  {content: null, padding: 7},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {content: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {content: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {content: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {content: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {content: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is the label
  {content: null, accessibilityLabel: 'x'},
];

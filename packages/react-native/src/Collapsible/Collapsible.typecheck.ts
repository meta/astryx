// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Collapsible (rn-library.md section 4). No runtime.
import type {CollapsibleProps} from './Collapsible';

export const accepted: CollapsibleProps[] = [
  {trigger: 'More'},
  {
    trigger: null,
    children: null,
    defaultIsOpen: false,
    isOpen: true,
    isDisabled: true,
    onOpenChange: (isOpen: boolean): boolean => isOpen,
    chevronPosition: 'start',
    value: 'a',
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CollapsibleProps[] = [
  // prettier-ignore
  // @ts-expect-error trigger is required
  {},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {trigger: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {trigger: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {trigger: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error ref is not a prop (DECISIONS A6)
  {trigger: 'x', ref: null},
  // prettier-ignore
  // @ts-expect-error animatedLayout is web-only (no portable type)
  {trigger: 'x', animatedLayout: {}},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only (use id)
  {trigger: 'x', 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {trigger: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {trigger: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {trigger: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error chevronPosition is a closed set
  {trigger: 'x', chevronPosition: 'left'},
];

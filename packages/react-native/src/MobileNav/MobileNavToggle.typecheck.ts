// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for MobileNavToggle (rn-library.md section 4). No runtime.
import type {MobileNavToggleProps} from './MobileNavToggle';

export const accepted: MobileNavToggleProps[] = [
  {},
  {children: null, label: 'Menu', id: 't', isHidden: false},
];

export const rejected: MobileNavToggleProps[] = [
  // prettier-ignore
  // @ts-expect-error the toggle has no isOpen of its own (AppShell context)
  {isOpen: true},
  // prettier-ignore
  // @ts-expect-error the toggle has no onOpenChange of its own (AppShell context)
  {onOpenChange: () => undefined},
  // prettier-ignore
  // @ts-expect-error label is words
  {label: 1},
  // prettier-ignore
  // @ts-expect-error onClick is not part of the contract
  {onClick: () => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {accessibilityLabel: 'x'},
];

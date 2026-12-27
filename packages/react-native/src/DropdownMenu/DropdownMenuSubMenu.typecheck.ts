// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuSubMenu (rn-library.md section 4). No runtime.

import type {DropdownMenuSubMenuProps} from './DropdownMenuSubMenu';

export const accepted: DropdownMenuSubMenuProps[] = [
  {label: 'Move to', children: null},
  {
    label: 'Move to',
    children: null,
    icon: 'upload',
    description: 'd',
    isDisabled: true,
    hasSpinner: true,
    onOpenChange: (isOpen: boolean) => isOpen,
    presentation: 'flyout',
    header: null,
    footer: null,
    id: 's',
    isHidden: false,
  },
];

export const rejected: DropdownMenuSubMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {label: 'Move to'},
  // prettier-ignore
  // @ts-expect-error menuWidth is web-only
  {label: 'x', children: null, menuWidth: 200},
  // prettier-ignore
  // @ts-expect-error menuDataTestId is web-only (the base id names the sub-menu)
  {label: 'x', children: null, menuDataTestId: 'm'},
  // prettier-ignore
  // @ts-expect-error presentation is a closed set
  {label: 'x', children: null, presentation: 'sheet'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', children: null, accessibilityLabel: 'x'},
];

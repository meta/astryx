// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for ContextMenu (rn-library.md section 4). No runtime.

import type {ContextMenuProps} from './ContextMenu';

export const accepted: ContextMenuProps[] = [
  {children: null},
  {
    children: null,
    items: [
      {
        label: 'Edit',
        icon: 'wrench',
        onClick: () => undefined,
        isDisabled: false,
        variant: 'destructive',
        items: [{label: 'Deep'}],
      },
      {type: 'divider'},
      {type: 'section', title: 'S', items: []},
    ],
    menuContent: null,
    size: 'lg',
    label: 'File',
    onOpenChange: (isOpen: boolean) => isOpen,
    presentation: 'bottom-sheet',
    isDisabled: true,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: ContextMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error children are required
  {items: []},
  // prettier-ignore
  // @ts-expect-error menuWidth is web-only
  {children: null, menuWidth: 200},
  // prettier-ignore
  // @ts-expect-error triggerAs is web-only
  {children: null, triggerAs: 'span'},
  // prettier-ignore
  // @ts-expect-error triggerXstyle is web-only
  {children: null, triggerXstyle: {}},
  // prettier-ignore
  // @ts-expect-error a ContextMenu option has no href (core's ContextMenuOption)
  {children: null, items: [{label: 'x', href: 'https://example.com'}]},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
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

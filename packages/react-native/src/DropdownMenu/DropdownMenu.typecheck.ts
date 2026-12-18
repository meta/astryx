// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenu (rn-library.md section 4). No runtime.
import React from 'react';
import type {DropdownMenuProps} from './DropdownMenu';
import {IconButton} from '../IconButton/IconButton';

export const accepted: DropdownMenuProps[] = [
  {items: []},
  // The web's spread, as the docs show it.
  {
    items: [],
    renderTrigger: props =>
      React.createElement(IconButton, {
        icon: 'moreHorizontal',
        label: 'More',
        ...props,
      }),
  },
  {
    button: {
      label: 'Actions',
      variant: 'ghost',
      size: 'sm',
      icon: 'menu',
      isDisabled: false,
      isLoading: false,
      tooltip: 'More',
    },
    items: [
      {
        label: 'Edit',
        icon: 'wrench',
        onClick: () => undefined,
        href: 'https://example.com',
        description: 'd',
        endContent: null,
        isDisabled: false,
        variant: 'destructive',
        hasCloseOnSelect: false,
        id: 'e',
      },
      {type: 'divider'},
      {
        type: 'section',
        title: 'S',
        items: [{label: 'Nested', items: [{label: 'Deep'}]}],
      },
    ],
    presentation: 'adaptive',
    isMenuOpen: true,
    onOpenChange: (isOpen: boolean) => isOpen,
    menuMaxHeight: 400,
    header: null,
    footer: React.createElement('View'),
    placement: 'end',
    alignment: 'center',
    onClick: () => undefined,
    hasChevron: false,
    children: null,
    id: 'm',
    isHidden: false,
  },
];

export const rejected: DropdownMenuProps[] = [
  // prettier-ignore
  // @ts-expect-error items is required
  {button: {label: 'x'}},
  // prettier-ignore
  // @ts-expect-error renderTrigger receives {onClick: () => void, 'aria-expanded', …}
  {items: [], renderTrigger: (_props: {onClick: string}) => null},
  // prettier-ignore
  // @ts-expect-error menuWidth is web-only (a number/CSS-length union)
  {items: [], menuWidth: 240},
  // prettier-ignore
  // @ts-expect-error presentation is a closed set
  {items: [], presentation: 'modal'},
  // prettier-ignore
  // @ts-expect-error an option's type is a closed set
  {items: [{type: 'heading'}]},
  // prettier-ignore
  // @ts-expect-error target is web-only on an option
  {items: [{label: 'x', target: '_blank'}]},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {items: [], style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {items: [], xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {items: [], className: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {items: [], onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {items: [], testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {items: [], accessibilityLabel: 'x'},
];

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for DropdownMenuItem (rn-library.md section 4). No runtime.

import type {DropdownMenuItemProps} from './DropdownMenuItem';

export const accepted: DropdownMenuItemProps[] = [
  {label: 'Edit'},
  {
    label: 'Edit',
    icon: 'copy',
    description: 'd',
    onClick: () => undefined,
    href: 'https://example.com',
    isDisabled: true,
    endContent: null,
    hasCloseOnSelect: false,
    variant: 'destructive',
    id: 'i',
    isHidden: false,
  },
  // Library addition (gap wave 4): an emoji or short text in the icon's place.
  {label: 'Like', glyph: '👍'},
];

export const rejected: DropdownMenuItemProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required
  {icon: 'copy'},
  // prettier-ignore
  // @ts-expect-error glyph is text, not an element
  {label: 'x', glyph: 1},
  // prettier-ignore
  // @ts-expect-error target is web-only
  {label: 'x', target: '_blank'},
  // prettier-ignore
  // @ts-expect-error rel is web-only
  {label: 'x', rel: 'noopener'},
  // prettier-ignore
  // @ts-expect-error onClick takes no DOM event
  {label: 'x', onClick: (event: MouseEvent) => event},
  // prettier-ignore
  // @ts-expect-error variant is a closed set
  {label: 'x', variant: 'primary'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {label: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', className: 'x'},
  // onPress is the same press as onClick: either name type-checks
  {label: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {label: 'x', accessibilityLabel: 'x'},
];

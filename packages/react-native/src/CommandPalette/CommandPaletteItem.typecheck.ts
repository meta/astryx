// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPaletteItem (rn-library.md section 4). No runtime.
import type {CommandPaletteItemProps} from './CommandPaletteItem';

export const accepted: CommandPaletteItemProps[] = [
  {value: 'home', children: 'Go Home'},
  {
    value: 'a',
    children: null,
    onSelect: (_: string) => undefined,
    isHighlighted: true,
    isSelected: false,
    isDisabled: true,
    id: 'i',
    isHidden: false,
  },
];

export const rejected: CommandPaletteItemProps[] = [
  // prettier-ignore
  // @ts-expect-error value is required
  {children: 'x'},
  // prettier-ignore
  // @ts-expect-error children is required
  {value: 'a'},
  // prettier-ignore
  // @ts-expect-error onSelect takes the value string
  {value: 'a', children: 'x', onSelect: (_: number) => undefined},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {value: 'a', children: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {value: 'a', children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name (onSelect)
  {value: 'a', children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {value: 'a', children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {value: 'a', children: 'x', accessibilityLabel: 'x'},
];

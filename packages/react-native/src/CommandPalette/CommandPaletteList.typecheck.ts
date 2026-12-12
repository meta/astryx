// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPaletteList (rn-library.md section 4). No runtime.
import type {CommandPaletteListProps} from './CommandPaletteList';

export const accepted: CommandPaletteListProps[] = [
  {children: null},
  {children: 'x', label: 'Files', id: 'l', isHidden: true},
];

export const rejected: CommandPaletteListProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label names the list)
  {children: null, accessibilityLabel: 'x'},
];

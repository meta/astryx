// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPaletteEmpty (rn-library.md section 4). No runtime.
import type {CommandPaletteEmptyProps} from './CommandPaletteEmpty';

export const accepted: CommandPaletteEmptyProps[] = [
  {children: 'No results'},
  {children: null, id: 'e', isHidden: true},
];

export const rejected: CommandPaletteEmptyProps[] = [
  // prettier-ignore
  // @ts-expect-error children is required
  {},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {children: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: 'x', onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'x', accessibilityLabel: 'x'},
];

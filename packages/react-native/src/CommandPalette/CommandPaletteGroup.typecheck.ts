// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPaletteGroup (rn-library.md section 4). No runtime.
import type {CommandPaletteGroupProps} from './CommandPaletteGroup';

export const accepted: CommandPaletteGroupProps[] = [
  {heading: 'Navigation', children: null},
  {heading: 'A', children: 'x', id: 'g', isHidden: false},
];

export const rejected: CommandPaletteGroupProps[] = [
  // prettier-ignore
  // @ts-expect-error heading is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error heading is a string
  {heading: 3, children: null},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {heading: 'A', children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {heading: 'A', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {heading: 'A', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {heading: 'A', children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {heading: 'A', children: null, accessibilityLabel: 'x'},
];

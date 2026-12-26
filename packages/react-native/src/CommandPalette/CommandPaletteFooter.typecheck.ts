// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPaletteFooter (rn-library.md section 4). No runtime.
import type {CommandPaletteFooterProps} from './CommandPaletteFooter';

export const accepted: CommandPaletteFooterProps[] = [
  {},
  {children: 'x', id: 'f', isHidden: false},
];

export const rejected: CommandPaletteFooterProps[] = [
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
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

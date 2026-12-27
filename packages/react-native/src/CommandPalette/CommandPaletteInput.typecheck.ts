// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPaletteInput (rn-library.md section 4). No runtime.
import type {CommandPaletteInputProps} from './CommandPaletteInput';

export const accepted: CommandPaletteInputProps[] = [
  {},
  {
    placeholder: 'Search…',
    label: 'Search files',
    hasAutoFocus: false,
    endContent: 'x',
    value: 'a',
    onValueChange: (_: string) => undefined,
    id: 'q',
    isHidden: false,
  },
];

export const rejected: CommandPaletteInputProps[] = [
  // prettier-ignore
  // @ts-expect-error value is a string
  {value: 3},
  // prettier-ignore
  // @ts-expect-error xstyle is web-only
  {xstyle: {}},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {style: {}},
  // prettier-ignore
  // @ts-expect-error onChange is not the core event name (onValueChange)
  {onChange: () => undefined},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label names the field)
  {accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error touch-keyboard props are not offered on this field
  {autoCapitalize: 'none'},
];

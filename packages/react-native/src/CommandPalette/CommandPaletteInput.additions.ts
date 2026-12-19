// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for CommandPaletteInput (rn-library.md section 4; authored by A §1.2: upstream has no
// components/CommandPaletteInput.ts). Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'CommandPaletteInput',
  doc: {file: 'CommandPalette/CommandPaletteInput'},
  /** The RN TextInput (the query field): `id`/`isHidden` land on the typeable element. */
  baseTarget: 'control',
  /** DECISIONS A6: an input field forwards {focus, blur, isFocused} on its RN TextInput. */
  handle: 'InputHandle',
  slots: {endContent: 'content'},
};

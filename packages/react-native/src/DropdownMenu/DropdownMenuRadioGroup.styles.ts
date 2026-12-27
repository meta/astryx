// Copyright (c) Meta Platforms, Inc. and affiliates.

// DropdownMenuRadioGroup styles (rn-library.md section 4). The group adds no paint of its own; its rows sit `space.s0_5`
// apart (core DropdownMenuRadioGroup `group` gap, the menu's own row gap), and its name is a VisuallyHidden element (B04).
import {createStyles} from '../styles/createStyles';

export const useDropdownMenuRadioGroupStyles = createStyles(a => ({
  root: {alignSelf: 'stretch', gap: a.tokens.space.s0_5},
}));

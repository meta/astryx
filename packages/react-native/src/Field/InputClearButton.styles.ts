// Copyright (c) Meta Platforms, Inc. and affiliates.

// InputClearButton styles (rn-library.md section 4). Core draws the clear (×) as a padding-free ghost `sm` Button 20 px
// tall with the glyph at icon size `sm` (InputClearButton.tsx); here it is the bare glyph (Field/internal/
// FieldGlyphButton), whose hit slop pads it to the platform floor without growing the box.
import {createStyles} from '../styles/createStyles';

export const useInputClearButtonStyles = createStyles(() => ({
  /** Keeps the button from shrinking in a narrow control box (core `flexShrink: 0`). */
  root: {flexShrink: 0},
}));

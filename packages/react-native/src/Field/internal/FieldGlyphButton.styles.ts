// Copyright (c) Meta Platforms, Inc. and affiliates.

// FieldGlyphButton styles: the bare glyph button of a field box (core: a padding-free `<button>` around an `sm` icon,
// DateInput's calendar toggle and InputClearButton). No size of its own; the touch target comes from hit slop.
import {createStyles} from '../../styles/createStyles';

export const useFieldGlyphButtonStyles = createStyles(a => ({
  root: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: a.tokens.radius.element,
  },
  pressed: {backgroundColor: a.tokens.color.overlayPressed},
  glyph: {color: a.tokens.color.iconSecondary},
  glyphDisabled: {color: a.tokens.color.iconDisabled},
}));

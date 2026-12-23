// Copyright (c) Meta Platforms, Inc. and affiliates.

// Styles of the Chat folder's circular press control (internal/CircleButton.tsx: ChatSendButton, ChatDictationButton).
// A full-radius circle sized by B03's element heights (sm/md, grown with the text size like Button). Fills follow B03
// Button's variants: primary `color.accent` with `onAccent` glyph, secondary `color.neutral` with core Button's
// `textPrimary` ink (its icon is currentColor), ghost transparent; disabled is `backgroundMuted` with `iconDisabled` (never opacity).
import {createStyles} from '../../styles/createStyles';

export const useCircleButtonStyles = createStyles(a => {
  const {color, size, radius, focus} = a.tokens;
  return {
    root: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    size: {
      sm: {width: a.scaled(size.elementSm), height: a.scaled(size.elementSm)},
      md: {width: a.scaled(size.elementMd), height: a.scaled(size.elementMd)},
    },
    fill: {
      primary: {backgroundColor: color.accent},
      secondary: {backgroundColor: color.neutral},
      ghost: {backgroundColor: 'transparent'},
    },
    disabledFill: {backgroundColor: color.backgroundMuted},
    ghostDisabledFill: {backgroundColor: 'transparent'},
    glyph: {
      primary: {color: color.onAccent},
      secondary: {color: color.textPrimary},
      ghost: {color: color.textPrimary},
    },
    disabledGlyph: {color: color.iconDisabled},
    focusRing: {
      outlineWidth: focus.outlineWidth,
      outlineOffset: focus.outlineOffset,
      outlineColor: focus.outlineColor,
      outlineStyle: 'solid',
    },
    radius: {borderRadius: radius.full},
  };
});

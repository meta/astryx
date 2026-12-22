// Copyright (c) Meta Platforms, Inc. and affiliates.

// ToggleButton styles (rn-library.md section 4; proposal B §2.2). Size, label type, shadow, focus ring and row
// placement come from Button's tables (src/Button/Button.styles.ts) and the square from IconButton's, so a toggle
// matches the buttons beside it. What a toggle adds: unpressed is the ghost look (no fill, primary words); pressed is
// core's `pressedStyles.background` fill (`color.overlayPressed`, translucent over whatever is behind the toggle) with
// semibold words (core: font weight emphasis) and the pressed icon.
// Disabled: textDisabled words, a pressed disabled toggle keeps a backgroundMuted fill; never opacity.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';

export const useToggleButtonStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    fill: {
      unpressed: {backgroundColor: 'transparent'},
      pressed: {backgroundColor: c.overlayPressed},
      disabledUnpressed: {backgroundColor: 'transparent'},
      disabledPressed: {backgroundColor: c.backgroundMuted},
    } satisfies Record<string, ViewStyle>,
    words: {
      enabled: {color: c.textPrimary},
      disabled: {color: c.textDisabled},
    } satisfies Record<string, TextStyle>,
    pressedWeight: fontWeights(a).body.semibold,
  };
});

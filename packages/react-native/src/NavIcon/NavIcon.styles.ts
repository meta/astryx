// Copyright (c) Meta Platforms, Inc. and affiliates.

// NavIcon styles (rn-library.md section 4). A circle in the accent colour, `size.elementMd` across (core NavIcon
// `base`; grown with the text size), rounded by half its side (core `50%`: a circle in every theme, also where
// `radius.full` is square); its icon is drawn in `onAccent`.
import type {SlotSize} from '../internal/size';
import {createStyles} from '../styles/createStyles';

/** The icon inside the circle draws at the small slot size (core passes `size="sm"` Icons). */
export const NAV_ICON_SLOT: SlotSize = 'sm';

export const useNavIconStyles = createStyles(a => {
  const side = a.scaled(a.tokens.size.elementMd);
  return {
    root: {
      width: side,
      height: side,
      borderRadius: side / 2,
      backgroundColor: a.tokens.color.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      flexShrink: 0,
    },
    ink: {color: a.tokens.color.onAccent},
  };
});

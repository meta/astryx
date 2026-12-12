// Copyright (c) Meta Platforms, Inc. and affiliates.

// CommandPaletteItem styles (rn-library.md section 4; proposal B §2.2). The row draws B06 Item's table (`useItemStyles`:
// balanced density padding `space.s2`, `radius.element`, body words in `color.textPrimary`, disabled words in
// `color.textDisabled`, highlighted = `color.overlayHover`, selected = `color.accentMuted`, focus ring), so a palette row
// matches every other row in the library. This file adds core `styles.item`'s own frame over Item's (`radius.inner`,
// `space.s3` inline padding) and what Item lacks: the row is at least the platform touch floor tall (`MIN_TOUCH_TARGET`; rows sit edge to edge, so padding with hit slop would overlap the next row), the
// content column, and the picker-mode check glyph (Icon `sm`, `color.iconAccent` through Icon's `accent` colour).
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export {useItemStyles as useCommandPaletteItemFrame} from '../Item/Item.styles';

/** Icon size of the selected-value check (core draws a check beside the chosen value in picker mode). */
export const COMMAND_PALETTE_CHECK_SIZE = 'sm' as const;

export const useCommandPaletteItemStyles = createStyles(a => ({
  /** Core `styles.item`: label-size words at the normal weight (core sets only the size), over Item's label colour. */
  words: {
    fontSize: textStyle(a, 'label').fontSize,
    lineHeight: textStyle(a, 'label').lineHeight,
    ...a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.normal),
  },
  root: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    borderRadius: a.tokens.radius.inner,
    paddingHorizontal: a.tokens.space.s3,
  },
  content: {flexGrow: 1, flexShrink: 1, minWidth: 0, gap: a.tokens.space.s0_5},
  check: {flexShrink: 0},
}));

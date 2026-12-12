// Copyright (c) Meta Platforms, Inc. and affiliates.

// Icon styles (rn-library.md section 3.5, 4; proposal B §2.2, §4.3). The only Icon file with visual values.
// Sizes are the core contract's (Icon.doc.mjs `size`: xsm, sm, md, lg = 12, 16, 20, 24 px at a 16 px root, growing
// with the root font size), declared once here and drawn at `a.scaled(px)` so they follow the text-size setting.
// Inside an owner's fixed icon frame (src/internal/iconFrame.ts, a tab bar) the icon draws at the frame's side instead;
// `scalesWithText={false}` draws the nominal side (ICON_SIZE_DP) at every text size through framedSquare.
import {createStyles} from '../styles/createStyles';
import type {Astryx} from '../theme/useAstryx';
import type {IconCoreProps} from './Icon.contract';

type IconSize = NonNullable<IconCoreProps['size']>;
export const ICON_SIZE_DP: Readonly<Record<IconSize, number>> = {
  xsm: 12,
  sm: 16,
  md: 20,
  lg: 24,
};

const square = (a: Astryx, size: IconSize) => ({
  width: a.scaled(ICON_SIZE_DP[size]),
  height: a.scaled(ICON_SIZE_DP[size]),
});

/** The square of an owner's fixed icon frame (src/internal/iconFrame.ts); the side is the owner's, already in dp. */
export function framedSquare(side: number): {width: number; height: number} {
  return {width: side, height: side};
}

export const useIconStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    size: {
      xsm: square(a, 'xsm'),
      sm: square(a, 'sm'),
      md: square(a, 'md'),
      lg: square(a, 'lg'),
    },
    // `tertiary` has no icon token in the resolved themes and draws iconSecondary (examples.gaps).
    color: {
      primary: {tintColor: c.iconPrimary},
      secondary: {tintColor: c.iconSecondary},
      tertiary: {tintColor: c.iconSecondary},
      disabled: {tintColor: c.iconDisabled},
      accent: {tintColor: c.accent}, // core Icon colorStyles.accent: --color-accent (not an icon token)
      info: {tintColor: c.iconInfo},
      success: {tintColor: c.iconSuccess},
      error: {tintColor: c.iconError},
      warning: {tintColor: c.iconWarning},
    },
    mirrored: {transform: [{scaleX: -1}]},
  };
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

// IconButton styles (rn-library.md section 4). Colours, focus ring, shadow and placement come from Button's
// tables (one press-control look); this file adds the square: each side is the theme's element size for the
// button size, grown with the text size, so the icon-only button keeps core's 1 / 1 aspect — a fixed width and height
// with `flexShrink: 0`, so no row (a wrapping HStack, a Toolbar) can collapse it to its glyph.
// `xl` (LIBRARY ADDITION, gap wave 3: core stops at lg) is for media transport rows: a square a third larger than lg's
// (elementLg × 4/3) holding a glyph a third larger than core's largest Icon (lg 24 → 32 dp), both text-scaled.
// With a `count` (LIBRARY ADDITION, gap wave 4: engagement rows) the square becomes a pill as tall as the square, at least
// as wide, with `space.s1` before the glyph and after the count (`space.s2` at lg/xl) and `space.s1` between them.
// `surface="glass"` (LIBRARY ADDITION, Showcase icon-button audit): a circle at least the touch target — 44 pt for
// sm/md/lg (an iOS 26 bar button), 48 pt for `xl` (a bottom or over-media control: Photos' viewer toolbar). iOS keeps
// the circle and its glyph at that size at every text size, as the system's glass buttons do (Settings' search close at
// the largest accessibility size, build 57: a 48 pt circle; the large content viewer shows its name); Android grows it to
// the element size grown with the text when that is larger; a md glyph (`lg`: the 32 dp `xl` glyph frame, the sheet Close's
// measured ~16–17 pt xmark; `xl`: lg). The material is the platform's glass (MaterialBackdrop); the circle's own fill is
// `color.neutral` (a tint over whatever is behind: darker in light mode, lighter in dark) with a hairline rim, under the
// material and as the drawn fallback, so the circle never disappears into a surface of its own colour — a sheet's Close
// on the sheet, a white bar, a photo viewer's black. Under Reduce Transparency the surface colour sits under that tint,
// so the circle is opaque.
import {destructiveText} from '../theme/contrast';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {FLOATING_CONTROL_DP} from '../platform/floatingInsets';
import {createStyles} from '../styles/createStyles';

/**
 * The `xl` glass circle before text scaling: a floating control (Photos viewer's bottom controls, iOS 27: 48 pt), the
 * system's size whatever the theme's element sizes (a taller `lg` does not grow it).
 */
export const ICON_BUTTON_GLASS_XL_DP = FLOATING_CONTROL_DP;

/** The `xl` glyph side before text scaling: core Icon `lg` (24 dp) × 4/3. */
export const ICON_BUTTON_XL_GLYPH_DP = 32;
/** The `xl` square relative to the theme's `elementLg`. */
export const ICON_BUTTON_XL_SCALE = 4 / 3;

export const useIconButtonStyles = createStyles(a => {
  // A fixed square, never shrunk (visual audit G7, VA-15): with only minWidth/minHeight, a wrapping HStack collapsed the
  // width to the 16 pt glyph while the height kept the element size (16 x 28..36 pills). The minimums stay so a parent's
  // stretch or shrink cannot undercut the side either.
  const square = (side: number) => {
    const length = a.scaled(side);
    return {
      width: length,
      height: length,
      minWidth: length,
      minHeight: length,
      flexShrink: 0,
      paddingHorizontal: 0,
      paddingVertical: 0,
    };
  };
  const counted = (side: number, inline: number) => ({
    minWidth: a.scaled(side),
    minHeight: a.scaled(side),
    flexShrink: 0,
    paddingHorizontal: inline,
    paddingVertical: 0,
    gap: a.tokens.space.s1,
  });
  const glass = (side: number, grows = true) => {
    const length = grows ? Math.max(side, a.scaled(side)) : side;
    return {
      width: length,
      height: length,
      minWidth: length,
      minHeight: length,
      flexShrink: 0,
      paddingHorizontal: 0,
      paddingVertical: 0,
      borderRadius: length / 2,
    };
  };
  const c = a.tokens.color;
  return {
    glass: {
      sm: glass(Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementSm)),
      md: glass(Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementMd)),
      lg: glass(Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementLg)),
      xl: glass(ICON_BUTTON_GLASS_XL_DP),
    },
    /** iOS: the glass circles at one size at every text size (internal/glass picks these there). */
    glassFixed: {
      sm: glass(Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementSm), false),
      md: glass(Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementMd), false),
      lg: glass(Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementLg), false),
      xl: glass(ICON_BUTTON_GLASS_XL_DP, false),
    },
    /**
     * The glass circle's own fill, every paint: `color.neutral` and a hairline rim (the system glass's edge highlight).
     * Under the native material it is the tint that keeps clear glass visible over an empty backdrop (a photo viewer's
     * black drew nothing, where iOS still shows a grey disc and its rim); drawn and opaque it is the whole look — the
     * sheet Close's (BottomSheet/internal/closeButton.tsx), so a glass circle on a sheet keeps its edge on the sheet.
     */
    glassFill: {
      backgroundColor: c.neutral,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    /**
     * Reduce Transparency: the circle must be opaque, so the surface colour carries it and `color.neutral` (translucent)
     * lies over it as a tint layer — the same disc on a sheet or a white bar, and no photo showing through behind the
     * glyph over media.
     */
    glassOpaqueFill: {
      backgroundColor: c.backgroundSurface,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    glassTint: {backgroundColor: c.neutral},
    /** The engine's GlassView: the glass is the circle; nothing drawn with it. */
    glassClearFill: {backgroundColor: 'transparent', borderWidth: 0},
    /** `primary` without the native material: the accent itself, with the rim. */
    glassPrimaryFill: {
      backgroundColor: c.accent,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    },
    // Destructive glass glyph: the destructive text red (4.5:1 on the surface, page, popover and their pressed fill);
    // glass over arbitrary content behind it cannot be bounded further, so content showing through is not judged.
    glassWords: {
      default: {color: c.textPrimary},
      primary: {color: c.onAccent},
      destructive: {color: destructiveText(a)},
    },
    counted: {
      sm: counted(a.tokens.size.elementSm, a.tokens.space.s1),
      md: counted(a.tokens.size.elementMd, a.tokens.space.s1),
      lg: counted(a.tokens.size.elementLg, a.tokens.space.s2),
      xl: counted(
        Math.round(a.tokens.size.elementLg * ICON_BUTTON_XL_SCALE),
        a.tokens.space.s2,
      ),
    },
    size: {
      sm: square(a.tokens.size.elementSm),
      md: square(a.tokens.size.elementMd),
      lg: square(a.tokens.size.elementLg),
      xl: square(Math.round(a.tokens.size.elementLg * ICON_BUTTON_XL_SCALE)),
    },
    /** Doc-site examples only: a list the floating action floats over, and the button's place at its end corner. */
    sample: {
      list: {
        alignSelf: 'stretch',
        minHeight: a.tokens.space.s12 * 4,
        gap: a.tokens.space.s3,
        padding: a.tokens.space.s4,
        borderColor: a.border(),
        borderWidth: a.tokens.size.borderWidth,
        borderRadius: a.tokens.radius.container,
      },
      fab: {
        position: 'absolute',
        end: a.tokens.space.s4,
        bottom: a.tokens.space.s4,
      },
    },
  };
});

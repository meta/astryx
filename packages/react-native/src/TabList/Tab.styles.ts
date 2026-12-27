// Copyright (c) Meta Platforms, Inc. and affiliates.

// Tab styles (rn-library.md section 4). One press target per tab: row (icon · label · end content) in a strip, or
// stacked (icon above label, or the icon alone) in a `fill` strip whose tabs carry icons — the phone tab-bar arrangement.
// A row tab is core's: element height per size, `space.s3` inline padding, `space.s1` gap, `radius.element`; label type
// at every size in normal weight (`textSecondary`), semibold `textPrimary` when selected.
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import type {SlotSize} from '../internal/size';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';

/** Icon slot size per strip size (core: `sm` icons in tabs); a stacked tab-bar icon is one step larger. */
export const TAB_ICON_SLOT: Readonly<Record<'sm' | 'md' | 'lg', SlotSize>> = {
  sm: 'sm',
  md: 'sm',
  lg: 'md',
};
export const TAB_STACKED_ICON_SLOT: SlotSize = 'md';

/** The tab-bar glyph: core Icon `lg` (24 dp), the platforms' tab-bar icon size (Material 24 dp, iOS about 25 pt). */
export const TAB_BAR_ICON_DP = ICON_SIZE_DP.lg;
/** How much of the text-size growth the tab-bar glyph follows: a quarter (text at 2× → icon at 1.25×). */
export const TAB_BAR_ICON_GROWTH = 0.25;

/**
 * The fixed icon frame of a tab-bar (stacked `fill`) tab, round-2 review: platform tab bars keep glyphs one size while
 * labels grow, so the frame follows a quarter of the text-size growth and never passes the theme's `size.elementMd`
 * (Neutral 32 dp). Only the icon frame is bounded; the label below it keeps growing with the text size.
 */
export function tabBarIconSide(a: Astryx): number {
  const grown = TAB_BAR_ICON_DP * (1 + (a.textScale - 1) * TAB_BAR_ICON_GROWTH);
  return Math.round(
    Math.min(grown, Math.max(TAB_BAR_ICON_DP, a.tokens.size.elementMd)),
  );
}

export const useTabStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  const size = a.tokens.size;
  return {
    /** In TabList's More menu (overflow 'menu'): out of the row's flow, unseen, still measured. */
    collapsed: {position: 'absolute', opacity: 0},
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: sp.s1,
      paddingHorizontal: sp.s3,
      borderRadius: a.tokens.radius.element,
    },
    /** `layout="fill"`: tabs share the strip equally. */
    fill: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0},
    height: {
      sm: {minHeight: a.scaled(size.elementSm)},
      md: {minHeight: a.scaled(size.elementMd)},
      lg: {minHeight: a.scaled(size.elementLg)},
    },
    /** The tab-bar arrangement: icon above a supporting-size label, tight vertical padding. */
    stacked: {
      flexDirection: 'column',
      gap: sp.s0_5,
      paddingHorizontal: sp.s1,
      paddingVertical: sp.s1_5,
    },
    /** The tab-bar icon frame: a fixed square (tabBarIconSide), the glyph centred in it; Icon reads the side. */
    stackedIcon: {
      width: tabBarIconSide(a),
      height: tabBarIconSide(a),
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      sm: {...textStyle(a, 'label'), ...fontWeights(a).body.normal},
      md: {...textStyle(a, 'label'), ...fontWeights(a).body.normal},
      lg: {...textStyle(a, 'label'), ...fontWeights(a).body.normal},
      stacked: textStyle(a, 'supporting'),
    },
    /** A selected row tab's label: semibold (core `selected`). */
    labelSelected: fontWeights(a).body.semibold,
    /** Ink (label and decorative icon): secondary at rest, primary when selected; a stacked (tab-bar) tab, labelled or
     *  icon-only, takes the accent. */
    ink: {
      rest: {color: c.textSecondary},
      selected: {color: c.textPrimary},
      stackedSelected: {color: c.textAccent},
    },
    labelShrink: {flexShrink: 1},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    slot: {flexDirection: 'row', alignItems: 'center'},
  };
});

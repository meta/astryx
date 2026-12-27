// Copyright (c) Meta Platforms, Inc. and affiliates.

// TabList styles (rn-library.md section 4). The strip, its divider and the selected-tab indicator: tabs `space.s0_5`
// apart (core `nav` gap), a `color.border` hairline under the strip, and core's 2 px accent indicator with full rounding.
import {createStyles} from '../styles/createStyles';

/** core Tab `indicator` height: a literal `2px` (not a token). */
export const TAB_INDICATOR_HEIGHT = 2;

export const useTabListStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    root: {alignSelf: 'stretch'},
    /** hasDivider: a hairline under the whole strip (the indicator sits on it). */
    divider: {
      borderBottomWidth: a.tokens.size.borderWidth,
      borderBottomColor: a.tokens.color.border,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: a.tokens.space.s0_5,
    },
    /** The scrolling strip's content row grows to the strip's width, so `fill` tabs can still share it. */
    scrollContent: {flexGrow: 1},
    /**
     * The strip's scroll view keeps its content's height: React Native's ScrollView grows by default (flexGrow 1), which
     * under Yoga's legacy stretch let a parent measure the strip taller than its tabs, and the doc site's stage then held
     * the TabList at its unbounded width, so the strip never scrolled and its selected tab stayed off-screen (device).
     */
    scroll: {flexGrow: 0},
    /** overflow="visible": tabs may spill past the strip. */
    visible: {overflow: 'visible'},
    clipped: {overflow: 'hidden'},
    /** overflow 'menu': the row and, after it, the More trigger. */
    menuRoot: {flexDirection: 'row', alignItems: 'center'},
    menuRow: {flexShrink: 1, minWidth: 0, overflow: 'hidden'},
    menuTrigger: {flexShrink: 0},
    /** The selected-tab underline: accent, core's 2 px, fully rounded ends, at the strip's bottom edge. */
    /**
     * The indicator: core's 2 px accent bar, fully rounded. NativeCapsule draws it from these values (round caps of this
     * height and a scaled middle, on the native driver); its box keeps the placement, the colour paints the pieces.
     */
    indicator: {
      position: 'absolute',
      bottom: 0,
      height: TAB_INDICATOR_HEIGHT,
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.accent,
    },
  };
});

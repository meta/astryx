// Copyright (c) Meta Platforms, Inc. and affiliates.

// OverflowList styles (rn-library.md section 4; proposal B §2.2). Gaps are the `gap` spacing step through Stack's
// spaceValue (core default 2). The ruler is the invisible copy the widths are read from: laid out out of flow at the
// row's start, never painted (opacity 0 hides it; it is not a disabled state) and never touched. Fit tolerance: half
// a point, so sub-pixel layout rounding does not collapse an item that fits. The indicator never shrinks: when the floor
// (minVisibleItems) forces more than fits, the shown items give up the width (a clipped "···" read as a stray dot).
import {createStyles} from '../styles/createStyles';

export const OVERFLOW_FIT_TOLERANCE = 0.5;

export const useOverflowListStyles = createStyles(a => ({
  root: {alignSelf: 'stretch', overflow: 'hidden'},
  row: {flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch'},
  wrap: {flexWrap: 'wrap'},
  hug: {alignSelf: 'flex-start'},
  item: {flexShrink: 0},
  shownItem: {flexShrink: 1, minWidth: 0},
  indicator: {flexShrink: 0},
  ruler: {
    position: 'absolute',
    top: 0,
    start: 0,
    flexDirection: 'row',
    opacity: 0,
  },
  /**
   * Doc-site examples only. The frame draws the width the list collapses against (a fixed width: a list that sizes to
   * its stage would shrink with what it shows), edged so the room left after the indicator reads as "the next item does
   * not fit".
   */
  sample: {
    frame: {
      width: a.tokens.space.s12 * 6,
      borderColor: a.border(),
      borderWidth: a.tokens.size.borderWidth,
      borderRadius: a.tokens.radius.container,
      padding: a.tokens.space.s2,
    },
    column: {gap: a.tokens.space.s3},
  },
}));

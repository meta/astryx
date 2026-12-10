// Copyright (c) Meta Platforms, Inc. and affiliates.

// Pager styles (rn-library.md section 4; proposal B §2.2). A pager paints nothing of its own: the frame clips its
// pages, and each page is as wide as the measured frame. No token is needed beyond layout.
// Fill (gap gap-art-pager-fill): the frame grows into the height its parent gives (a full-screen viewer, `flex: 1`),
// and the pages take the frame's height there: the scroller's content row and each page stretch across the scroller's
// height (flexbox's default cross-axis stretch), so a page's own scroll view has a height to scroll in. In a parent that
// sizes to its content (a ScrollView, a card, a column with a sibling below) there is no height to grow into: the frame
// is as tall as its tallest page. The row once had `minHeight: '100%'`, a percentage of the scroller, which is the row's
// own content height in such a parent: each layout pass resolved it against the previous pass's height, so the pager
// grew by its siblings' height and pushed them out of their box (the doc stage clipped PageDots, pager-dots-clipped).
import {createStyles} from '../styles/createStyles';

export const usePagerStyles = createStyles(() => ({
  root: {alignSelf: 'stretch', overflow: 'hidden', flexGrow: 1},
  scroller: {flexGrow: 1},
  row: {},
  page: {flexShrink: 0},
}));

/** Doc-site sample frame: a bounded height for the fill example (a screen gives the pager one in an app). */
export const usePagerSampleStyles = createStyles(a => ({
  frame: {height: a.tokens.space.s12 * 6},
}));

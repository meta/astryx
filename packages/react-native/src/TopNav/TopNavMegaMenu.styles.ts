// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNavMegaMenu styles (rn-library.md section 4; proposal B §2.2). The trigger is the bar item look
// (TopNavItem.styles). The anchored panel is B09's floating surface (Popover.styles: `color.backgroundPopover`,
// `radius.container`, `a.border()`, `shadow.med`). With the bar's width known, items (a two-column grid) and the
// featured column sit side by side, 2 : 1, `space.s6` apart inside `space.s3` padding (core `panelContent`); otherwise
// one column, featured below the items (the compact form, as core's mobile drawer). In MobileNav the section indents its content by `space.s3`. The hover delays are core's
// contract defaults (150 ms / 250 ms), read from the generated contract.
import {createStyles} from '../styles/createStyles';

export const useTopNavMegaMenuStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    host: {inline: {alignSelf: 'flex-start'}, fill: {alignSelf: 'stretch'}},
    panel: {
      row: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: space.s6,
        padding: space.s3,
      },
      column: {flexDirection: 'column', gap: space.s3, padding: space.s1},
    },
    items: {
      grid: {flexDirection: 'row', flexWrap: 'wrap', flexGrow: 2, flexBasis: 0},
      list: {flexDirection: 'column', alignSelf: 'stretch'},
    },
    featured: {grid: {flexGrow: 1, flexBasis: 0}, list: {alignSelf: 'stretch'}},
    sheet: {gap: space.s3},
    drawer: {
      alignSelf: 'stretch',
      gap: space.s2,
      paddingStart: space.s3,
      paddingVertical: space.s1,
    },
    section: {alignSelf: 'stretch'},
    /** Doc-site examples only. */
    sample: {frame: {alignSelf: 'stretch', paddingVertical: space.s3}},
  };
});

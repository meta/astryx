// Copyright (c) Meta Platforms, Inc. and affiliates.

// SideNav styles (rn-library.md section 4). The column, its zones and the collapsed icon rail. Zone padding is core's:
// header / top content `space.s2`; the list `space.s2` inline and `space.s1` toward a header or footer zone (`space.s2`
// at an open end); the footer zones `space.s2` inline and bottom, `space.s1` top, with no rule above them.
import type {SlotSize} from '../internal/size';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';

/** Core's default width (its resizable default, 260 px); the width is fixed here (resizable is web-only). */
export const SIDE_NAV_WIDTH = 260;
/** The footer icon row cascades `sm` to the controls in it (core). */
export const SIDE_NAV_FOOTER_SLOT: SlotSize = 'sm';

export const useSideNavStyles = createStyles(a => {
  const sp = a.tokens.space;
  const zone = {paddingHorizontal: sp.s2, paddingVertical: sp.s2};
  const footerZone = {
    paddingHorizontal: sp.s2,
    paddingTop: sp.s1,
    paddingBottom: sp.s2,
  };
  return {
    root: {flexGrow: 1, flexDirection: 'column', overflow: 'hidden'},
    width: {
      expanded: {width: SIDE_NAV_WIDTH},
      /** The rail: one touch target plus the zone padding on both sides. */
      collapsed: {
        width:
          Math.max(MIN_TOUCH_TARGET, a.scaled(a.tokens.size.elementMd)) +
          sp.s2 * 2,
      },
      /** In AppShell's mobile drawer the nav fills the drawer panel and does not collapse. */
      drawer: {width: '100%'},
    },
    header: zone,
    top: zone,
    /** Top content under a header zone: the header zone's bottom padding is core's `stickyTop` gap (`space.s2`). */
    topAfterHeader: {paddingTop: 0},
    scroll: {flexGrow: 1, flexShrink: 1},
    list: {paddingHorizontal: sp.s2, paddingVertical: sp.s1},
    listOpenTop: {paddingTop: sp.s2},
    listOpenBottom: {paddingBottom: sp.s2},
    footer: footerZone,
    footerIcons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: sp.s1,
      ...footerZone,
    },
    footerIconsCollapsed: {flexDirection: 'column'},
    /** The icon row under a footer zone: the footer zone's bottom padding is core's `stickyBottom` gap (`space.s2`). */
    footerIconsAfterFooter: {paddingTop: 0},
    /** The built-in toggle sits at the row's end (core). */
    footerSpacer: {flexGrow: 1},
  };
});

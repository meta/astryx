// Copyright (c) Meta Platforms, Inc. and affiliates.

// MobileNav styles (rn-library.md section 4; proposal B §2.2). The drawer is B09's Drawer (Drawer.styles:
// `color.backgroundSurface` panel, `color.overlay` scrim, `shadow.high`, `space.s4` padding, its width rule) and the header
// is B09's DrawerHeader (Heading 4, the close IconButton, a hairline divider). This table holds the doc-site sample frame
// and the drawer's navigation rows: `space.s2` under the header and `space.s0_5` between rows (core MobileNav `content`
// block padding and TopNav's `drawerItems` gap).
import {DRAWER_METRICS} from '../Drawer/Drawer.styles';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

export const useMobileNavStyles = createStyles(a => {
  const {color, space, radius, shadow} = a.tokens;
  return {
    content: {alignSelf: 'stretch', gap: space.s0_5, paddingTop: space.s2},
    /** Doc-site examples only. */
    sample: {
      row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s2,
        paddingVertical: space.s3,
      },
      column: {alignSelf: 'stretch', gap: space.s2, paddingVertical: space.s3},
    },
    /**
     * The doc site's drawing of the open drawer (internal/DrawerPreview): a screen-shaped frame under the scrim, the
     * panel on its edge with Drawer's 56 dp page reveal beside it.
     */
    preview: {
      frame: {
        alignSelf: 'stretch',
        minWidth: space.s12 * 6,
        flexDirection: 'row',
        borderRadius: radius.container,
        overflow: 'hidden',
        backgroundColor: color.backgroundBody,
      },
      frameEnd: {justifyContent: 'flex-end'},
      panel: {
        flexGrow: 1,
        flexShrink: 1,
        backgroundColor: color.backgroundSurface,
        ...shadowStyle(shadow.high),
      },
      panelStart: {marginEnd: DRAWER_METRICS.reveal},
      panelEnd: {marginStart: DRAWER_METRICS.reveal},
    },
  };
});

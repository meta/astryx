// Copyright (c) Meta Platforms, Inc. and affiliates.

// AppShell styles (rn-library.md section 4; proposal B §2.2). Variants (core: how nav areas contrast with content):
// `wash` paints nav and content `color.backgroundBody`; `surface` paints both `color.backgroundSurface`; `section`
// paints the surface and divides nav from content with core Layout's 1 px `color.border` rules (APP_SHELL_DIVIDER_WIDTH);
// `elevated` paints the nav `color.backgroundBody` and the content `color.backgroundSurface`; with a top nav and an
// inline side nav on a wide window the content's top-start corner is rounded by `radius.page` (core `elevatedBackdrop`;
// no shadow). The mobile drawer's scrim is Overlay's dark
// scrim (`color.overlay`, B04 `scrimColors`).
import {scrimColors} from '../Overlay/Overlay.styles';
import {createStyles} from '../styles/createStyles';

/**
 * Core switches to the wider layout at its `md` width breakpoint ("at equality"), resolved through the Theme's
 * widthBreakpoints. The React Native token set carries no width breakpoints, so the value is fixed here (dp).
 */
export const APP_SHELL_MOBILE_BREAKPOINT = 768;

/** core LayoutHeader `divider` / LayoutPanel `dividerEnd`: a literal `1px` rule (not the theme border width). */
export const APP_SHELL_DIVIDER_WIDTH = 1;

export const useAppShellStyles = createStyles(a => {
  const {backgroundBody, backgroundSurface, border} = a.tokens.color;
  return {
    root: {
      fill: {flexGrow: 1, flexShrink: 1},
      auto: {},
    },
    nav: {
      wash: {backgroundColor: backgroundBody},
      surface: {backgroundColor: backgroundSurface},
      section: {backgroundColor: backgroundSurface},
      elevated: {backgroundColor: backgroundBody},
    },
    content: {
      wash: {backgroundColor: backgroundBody},
      surface: {backgroundColor: backgroundSurface},
      section: {backgroundColor: backgroundSurface},
      elevated: {backgroundColor: backgroundSurface},
    },
    /** `elevated` with both navs on a wide window: the content sheet's corner under the two navs (core `elevatedBackdrop`). */
    elevatedCorner: {borderTopStartRadius: a.tokens.radius.page},
    headerDivider: {
      borderBottomColor: border,
      borderBottomWidth: APP_SHELL_DIVIDER_WIDTH,
    },
    sideDivider: {
      borderEndColor: border,
      borderEndWidth: APP_SHELL_DIVIDER_WIDTH,
    },
    body: {
      fill: {flexDirection: 'row', flexGrow: 1, flexShrink: 1},
      auto: {flexDirection: 'row'},
    },
    side: {flexShrink: 0},
    main: {flexGrow: 1, flexShrink: 1, flexBasis: 0},
    mainContent: {flexGrow: 1},
    drawer: {
      root: {flex: 1, flexDirection: 'row'},
      // Core's Drawer keeps a reveal of the page behind on phones; the panel takes most of the width.
      panel: {width: '80%', flexShrink: 0},
      scrim: {flexGrow: 1, backgroundColor: scrimColors(a).dark},
    },
  };
});

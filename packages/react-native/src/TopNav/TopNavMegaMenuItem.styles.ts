// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNavMegaMenuItem styles (rn-library.md section 4; proposal B §2.2). Core's desktop item: a row press target with
// `space.s3` padding, the element radius and a `space.s3` gap; title and description `space.s1` apart, the title in
// label type, semibold, `color.textPrimary`; the description in supporting type, normal weight, `color.textSecondary`;
// the icon at Icon `sm` in `color.iconSecondary` centred in a MEGA_MENU_ICON_BOX square on `color.neutral` with the
// element radius. In the bar's grid a tile takes half the panel's item column; in the sheet,
// a panel with no bar to span and MobileNav's drawer it takes the whole row.
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** core TopNavMegaMenuItem `desktopIcon`: a literal 40 px square (not a token). */
export const MEGA_MENU_ICON_BOX = 40;

export const useTopNavMegaMenuItemStyles = createStyles(a => {
  const {space, color: c, radius, focus} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s3,
      padding: space.s3,
      borderRadius: radius.element,
    },
    layout: {
      grid: {width: '50%'},
      list: {alignSelf: 'stretch'},
      drawer: {alignSelf: 'stretch'},
    },
    icon: {
      flexShrink: 0,
      width: MEGA_MENU_ICON_BOX,
      height: MEGA_MENU_ICON_BOX,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.element,
      backgroundColor: c.neutral,
      color: c.iconSecondary,
    },
    words: {flexShrink: 1, flexGrow: 1, gap: space.s1},
    title: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.semibold,
      color: c.textPrimary,
    },
    description: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.normal,
      color: c.textSecondary,
    },
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: focus.outlineWidth,
      outlineOffset: focus.outlineOffset,
      outlineColor: focus.outlineColor,
    },
    /** Doc-site examples only. */
    sample: {frame: {alignSelf: 'stretch', paddingVertical: space.s3}},
  };
});

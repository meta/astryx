// Copyright (c) Meta Platforms, Inc. and affiliates.

// TopNavItem styles (rn-library.md section 4; proposal B §2.2). The bar's item look, shared by TopNavItem and the
// TopNavMenu / TopNavMegaMenu triggers (internal/NavItemFrame), as core TopNavItem / TopNavMenu `trigger`: `space.s1_5`
// block and `space.s3` inline padding (`space.s2` inline when icon-only; the touch area is hitSlop), `space.s2` gap, the
// element radius; label words in medium weight `color.textSecondary`; selected words `color.textPrimary` semibold on
// `color.neutral`; an open menu trigger `color.textPrimary` on `color.overlayHover`; disabled words in
// `color.textDisabled` (never opacity). Icons are core's Icon `sm` (the slot size below).
import type {SlotSize} from '../internal/size';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** Core renders TopNavItem/TopNavMegaMenuItem icons at Icon `sm`. */
export const NAV_ITEM_ICON_SLOT: SlotSize = 'sm';

export const useTopNavItemStyles = createStyles(a => {
  const {space, color: c, radius, focus} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s2,
      paddingVertical: space.s1_5,
      paddingHorizontal: space.s3,
      borderRadius: radius.element,
      flexShrink: 0,
    },
    iconOnly: {paddingHorizontal: space.s2},
    drawer: {alignSelf: 'stretch', justifyContent: 'flex-start'},
    selected: {backgroundColor: c.neutral},
    /** An open menu trigger (core TopNavMenu / TopNavMegaMenu `triggerOpen`). */
    expanded: {backgroundColor: c.overlayHover},
    words: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.medium,
      color: c.textSecondary,
      flexShrink: 1,
    },
    wordsSelected: {...fontWeights(a).body.semibold, color: c.textPrimary},
    wordsExpanded: {color: c.textPrimary},
    wordsDisabled: {color: c.textDisabled},
    slot: {flexShrink: 0},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: focus.outlineWidth,
      outlineOffset: focus.outlineOffset,
      outlineColor: focus.outlineColor,
    },
    /** Doc-site examples only. */
    sample: {
      row: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space.s1,
        paddingVertical: space.s3,
      },
    },
  };
});

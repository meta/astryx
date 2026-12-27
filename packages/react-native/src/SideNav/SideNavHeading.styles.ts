// Copyright (c) Meta Platforms, Inc. and affiliates.

// SideNavHeading styles (rn-library.md section 4). Icon · (superheading / heading / subheading) · end content · chevron.
// Core's heading block: at least `space.s8` tall (grown with the text size), `space.s2` inline padding and gap,
// `radius.element` when it is pressable; the heading in large type, semibold, `textPrimary`; the minor lines in
// supporting type, `textSecondary`.
import type {SlotSize} from '../internal/size';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

export const SIDE_NAV_HEADING_ICON_SLOT: SlotSize = 'md';

export const useSideNavHeadingStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      minHeight: a.scaled(sp.s8),
      borderRadius: a.tokens.radius.element,
      paddingHorizontal: sp.s2,
    },
    rail: {justifyContent: 'center', paddingHorizontal: 0},
    icon: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    texts: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    heading: {
      ...textStyle(a, 'large'),
      ...fontWeights(a).body.semibold,
      color: c.textPrimary,
    },
    minor: {...textStyle(a, 'supporting'), color: c.textSecondary},
    end: {flexDirection: 'row', alignItems: 'center', gap: sp.s1},
    initial: {...textStyle(a, 'label'), color: c.textPrimary},
    underline: {textDecorationLine: 'underline'},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    link: {borderRadius: a.tokens.radius.inner, alignSelf: 'flex-start'},
  };
});

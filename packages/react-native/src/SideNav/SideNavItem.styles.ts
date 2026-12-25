// Copyright (c) Meta Platforms, Inc. and affiliates.

// SideNavItem styles (rn-library.md section 4). A row: icon · label · end content · toggle · actions; nested rows
// indent their content one step per level. The row is core's NavItem: element height per size, `space.s2` inline padding
// (`space.s1` at `sm`), `space.s2` gap, `radius.element`; label words at every size in normal weight `textPrimary`; the
// selected row sits on `color.neutral` with medium words; disabled words `textDisabled`.
import type {SlotSize} from '../internal/size';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle} from '../theme/typography';

/** Row icons draw at `sm` (md row) or `md` (lg row); actions and the toggle take the row's control size (core). */
export const SIDE_NAV_ITEM_ICON_SLOT: Readonly<
  Record<'sm' | 'md' | 'lg', SlotSize>
> = {sm: 'sm', md: 'sm', lg: 'md'};
export const SIDE_NAV_ITEM_CONTROL_SLOT: Readonly<
  Record<'sm' | 'md' | 'lg', SlotSize>
> = {sm: 'sm', md: 'sm', lg: 'md'};

/** A collapsed rail's sub-menu is at least this wide (DropdownMenu's flyout minimum, 160 dp). */
export const SIDE_NAV_FLYOUT_MIN_WIDTH = 160;

export const useSideNavItemStyles = createStyles(a => {
  const c = a.tokens.color;
  const sp = a.tokens.space;
  const size = a.tokens.size;
  return {
    container: {alignSelf: 'stretch'},
    line: {flexDirection: 'row', alignItems: 'center', gap: sp.s0_5},
    row: {
      flexGrow: 1,
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: sp.s2,
      paddingHorizontal: sp.s2,
      borderRadius: a.tokens.radius.element,
      minWidth: 0,
    },
    height: {
      sm: {minHeight: a.scaled(size.elementSm), paddingHorizontal: sp.s1},
      md: {minHeight: a.scaled(size.elementMd)},
      lg: {minHeight: a.scaled(size.elementLg)},
    },
    /** One indent step per nesting level (core: content indented, the row spans the list). */
    indent: {paddingStart: sp.s6},
    rail: {justifyContent: 'center', paddingHorizontal: 0},
    selected: {backgroundColor: c.neutral},
    label: {
      sm: {...textStyle(a, 'label'), ...fontWeights(a).body.normal},
      md: {...textStyle(a, 'label'), ...fontWeights(a).body.normal},
      lg: {...textStyle(a, 'label'), ...fontWeights(a).body.normal},
    },
    ink: {
      rest: {color: c.textPrimary},
      selected: {...fontWeights(a).body.medium, color: c.textPrimary},
      disabled: {color: c.textDisabled},
    },
    labelBox: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    slot: {flexDirection: 'row', alignItems: 'center', gap: sp.s1},
    toggle: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: a.tokens.radius.element,
      paddingHorizontal: sp.s1,
    },
    hidden: {display: 'none'},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
    flyout: {minWidth: a.scaled(SIDE_NAV_FLYOUT_MIN_WIDTH), gap: sp.s0_5},
  };
});

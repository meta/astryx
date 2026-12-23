// Copyright (c) Meta Platforms, Inc. and affiliates.

// SideNavCollapseButton styles (rn-library.md section 4). The built-in forms are B03 IconButton/Button (their own
// tables); this file draws the custom-content form and names the glyphs.
import type {IconName} from '../icons/registry';
import {createStyles} from '../styles/createStyles';

/** Core's chevron, pointing where the nav will go; mirrored under RTL by Icon. */
export const COLLAPSE_ICON: Readonly<
  Record<'expanded' | 'collapsed', IconName>
> = {expanded: 'chevronsLeft', collapsed: 'chevronsRight'};

export const useSideNavCollapseButtonStyles = createStyles(a => ({
  custom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: a.tokens.space.s1,
    borderRadius: a.tokens.radius.element,
    paddingHorizontal: a.tokens.space.s2,
  },
  height: {
    sm: {minHeight: a.scaled(a.tokens.size.elementSm)},
    md: {minHeight: a.scaled(a.tokens.size.elementMd)},
    lg: {minHeight: a.scaled(a.tokens.size.elementLg)},
  },
  ink: {color: a.tokens.color.textPrimary},
  focusRing: {
    outlineStyle: 'solid',
    outlineWidth: a.tokens.focus.outlineWidth,
    outlineOffset: a.tokens.focus.outlineOffset,
    outlineColor: a.tokens.focus.outlineColor,
  },
}));

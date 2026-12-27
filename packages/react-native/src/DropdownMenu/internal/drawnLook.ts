// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/drawnLook.ts
 * @input The open menu (MenuContext) and the platform
 * @output `useDrawnMenu()`: the platform look (`ios` | `android`) and its style table for the rows, section titles,
 *   dividers and panel of an anchored drawn menu or the doc-site preview frame — or `null` for core's look (web, the
 *   bottom sheet's touch rows, NavHeadingMenu's list, a row outside any menu)
 * @position Read by MenuRow, MenuViews, MenuSurface, MenuPreview, DropdownMenuGroup and DropdownMenuDivider. Not exported.
 */
import {drawnMenuLook} from '../../platform/drawnMenu';
import {
  useDrawnMenuAndroidStyles,
  useDrawnMenuIOSStyles,
  type DrawnMenuStyles,
} from './drawnMenu.styles';
import {useMenuContext, type MenuContextValue} from './context';

export interface DrawnMenu {
  readonly look: 'ios' | 'android';
  readonly s: DrawnMenuStyles;
}

/** The platform look for a menu drawn on `surface` (an anchored popover or the preview frame), else null. */
export function useDrawnMenuFor(
  surface: MenuContextValue['surface'] | null,
): DrawnMenu | null {
  const ios = useDrawnMenuIOSStyles();
  const android = useDrawnMenuAndroidStyles();
  if (surface !== 'popover' && surface !== 'preview') {
    return null;
  }
  const look = drawnMenuLook();
  if (look === 'ios') {
    return {look, s: ios};
  }
  if (look === 'android') {
    return {look, s: android};
  }
  return null;
}

/** The platform look of the menu this row, title or divider sits in (see the file comment). */
export function useDrawnMenu(): DrawnMenu | null {
  const menu = useMenuContext();
  return useDrawnMenuFor(
    menu && menu.density !== 'touch' && menu.list !== 'nav'
      ? menu.surface
      : null,
  );
}

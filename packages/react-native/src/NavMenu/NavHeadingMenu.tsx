// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NavHeadingMenu — the menu a nav heading presents (core NavHeadingMenu).
 * @input children (NavHeadingMenuItem rows, dividers, custom content), size, minWidth; id/isHidden
 * @output A column of rows at the size's density and minimum width. On its own: role menu. Inside an open B12 menu
 *   surface (TopNavHeading's `menu`), the surface already is the menu, so it adds no second menu role
 * @position The `menu` prop of TopNavHeading (and of B17's SideNavHeading)
 * RN/system control: none fits: RN core bridges no menu (UIMenu / PopupMenu). The rows are B12's MenuRow; this
 *   container re-provides B12's MenuContext with its size as the row density (the sheet keeps its touch density).
 * Close: core's heading injects the close callback (NavHeadingCloseContext); without one, the enclosing B12 menu's
 *   close; rows close the menu on selection. Keyboard: no arrow-key/Home/End/typeahead navigation (no hardware-keyboard
 *   focus model here); Escape is the surface's (Android back, the VoiceOver escape gesture).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {
  MenuContext,
  useMenuContext,
  type MenuContextValue,
} from '../DropdownMenu/internal/context';
import {baseTargetProps} from '../internal/base';
import {useNavHeadingClose} from '../internal/navHeadingClose';
import type {NavHeadingMenuCoreProps} from './NavHeadingMenu.contract';
import {useNavHeadingMenuStyles} from './NavHeadingMenu.styles';
import {
  NavHeadingMenuContext,
  type NavHeadingMenuValue,
} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type NavHeadingMenuProps = NavHeadingMenuCoreProps & RNBaseProps;

const NOTHING = () => undefined;

export function NavHeadingMenu({
  children,
  size = 'md',
  minWidth,
  ...base
}: NavHeadingMenuProps): React.JSX.Element {
  useInspectable('NavHeadingMenu', base, undefined, size);
  const s = useNavHeadingMenuStyles();
  const outer = useMenuContext();
  const heading = useNavHeadingClose();
  const closeRef = React.useRef<() => void>(NOTHING);
  closeRef.current = heading?.closeMenu ?? outer?.close ?? NOTHING;
  const menu = React.useMemo<MenuContextValue>(
    () =>
      outer
        ? {
            ...outer,
            density: outer.surface === 'sheet' ? outer.density : size,
            list: 'nav',
          }
        : {
            surface: 'preview',
            list: 'nav',
            density: size,
            canFlyOut: false,
            close: () => closeRef.current(),
            markInside: NOTHING,
            openView: NOTHING,
            closeView: NOTHING,
            isViewOpen: () => false,
            publishView: NOTHING,
            claimFirst: NOTHING,
          },
    [outer, size],
  );
  const value = React.useMemo<NavHeadingMenuValue>(
    () => ({size, closeMenu: () => closeRef.current()}),
    [size],
  );
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      {...(outer ? null : {accessibilityRole: 'menu' as const})}
      style={[
        s.root,
        s.size[size],
        minWidth !== undefined ? {minWidth} : null,
        baseProps.style,
      ]}>
      <MenuContext.Provider value={menu}>
        <NavHeadingMenuContext.Provider value={value}>
          {children}
        </NavHeadingMenuContext.Provider>
      </MenuContext.Provider>
    </View>
  );
}
NavHeadingMenu.astryxPart = 'NavHeadingMenu';

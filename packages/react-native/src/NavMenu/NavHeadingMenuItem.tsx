// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * NavHeadingMenuItem — one action or destination row of a NavHeadingMenu (core NavHeadingMenuItem).
 * @input label, description, icon, href, onClick, isDisabled; id/isHidden
 * @output One menu row (role menuitem, named by label + description, disabled state) at the menu's size
 * @position Inside NavHeadingMenu
 * RN/system control: React Native `Pressable` through B12's MenuRow (why no system
 *   row fits). Core's `label`/`description` content is narrowed to words (hand-written contract).
 * Activation: onClick, then an `href` the navigation rule accepts through the app's opener (LinkProvider / useOpenURL;
 *   a rejected href opens nothing), then the heading's menu closes. A disabled row ignores presses, says it is disabled
 *   and opens nothing (core drops its href); its words use the disabled colour, never opacity.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useMenuContext} from '../DropdownMenu/internal/context';
import {MenuRow} from '../DropdownMenu/internal/MenuRow';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import type {NavHeadingMenuItemCoreProps} from './NavHeadingMenuItem.contract';
import {useNavHeadingMenu} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';

export type NavHeadingMenuItemProps = NavHeadingMenuItemCoreProps & RNBaseProps;

export function NavHeadingMenuItem({
  icon,
  label,
  description,
  href,
  onClick: onClickProp,
  onPress,
  isDisabled = false,
  ...base
}: NavHeadingMenuItemProps): React.JSX.Element {
  useInspectable('NavHeadingMenuItem', base);
  const onClick = pressHandler(onPress, onClickProp);
  const navMenu = useNavHeadingMenu();
  const menu = useMenuContext();
  const openURL = useOpenURL();
  const accepted = href !== undefined && isAcceptedHref(href);
  return (
    <MenuRow
      part="NavHeadingMenuItem"
      look="nav"
      label={label}
      description={description}
      icon={icon}
      isDisabled={isDisabled}
      base={base}
      onActivate={() => {
        onClick?.();
        if (accepted) {
          openURL(href);
        }
        if (navMenu) {
          navMenu.closeMenu();
        } else {
          menu?.close();
        }
      }}
    />
  );
}
NavHeadingMenuItem.astryxPart = 'NavHeadingMenuItem';

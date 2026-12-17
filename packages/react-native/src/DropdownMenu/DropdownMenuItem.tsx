// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuItem — one action or destination row of a menu (core DropdownMenuItem; also ContextMenuItem).
 * @input label, description, icon, glyph (an emoji or short text in the icon's place), endContent,
 *   onClick, href, isDisabled, hasCloseOnSelect, variant; id/isHidden
 * @output One menu row (role menuitem, named by label + description, disabled state)
 * @position Inside DropdownMenu, ContextMenu, DropdownMenuGroup or a DropdownMenuSubMenu
 * RN/system control: React Native `Pressable` (why no system row or B06 Item fits).
 * Activation: onClick, then an `href` the navigation rule accepts through the app's opener (useOpenURL; a rejected
 *   href opens nothing), then the menu closes unless hasCloseOnSelect is false. Disabled rows ignore presses.
 * Composition: reads the menu through MenuContext (close, density); sets `astryxPart` for slot checks.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import type {DropdownMenuItemCoreProps} from './DropdownMenuItem.contract';
import {useMenuContext} from './internal/context';
import {MenuRow} from './internal/MenuRow';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';

export type DropdownMenuItemProps = DropdownMenuItemCoreProps & RNBaseProps;

export function DropdownMenuItem({
  icon,
  glyph,
  label,
  description,
  onClick: onClickProp,
  onPress,
  href,
  isDisabled = false,
  endContent,
  hasCloseOnSelect = true,
  variant = 'default',
  ...base
}: DropdownMenuItemProps): React.JSX.Element {
  useInspectable('DropdownMenuItem', base, variant);
  const onClick = pressHandler(onPress, onClickProp);
  const menu = useMenuContext();
  const openURL = useOpenURL();
  const accepted = href !== undefined && isAcceptedHref(href);
  return (
    <MenuRow
      part="DropdownMenuItem"
      label={label}
      description={description}
      icon={icon}
      glyph={glyph}
      endContent={endContent}
      variant={variant}
      isDisabled={isDisabled}
      base={base}
      onActivate={() => {
        onClick?.();
        if (accepted) {
          openURL(href);
        }
        if (hasCloseOnSelect) {
          menu?.close();
        }
      }}
    />
  );
}
DropdownMenuItem.astryxPart = 'DropdownMenuItem';

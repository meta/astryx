// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuCheckboxItem — a menu row that toggles an independent boolean (core DropdownMenuCheckboxItem).
 * @input label, description, icon, glyph (an emoji or short text in the icon's place), endContent, value,
 *   onChange, isDisabled, hasCloseOnSelect; id/isHidden
 * @output One menu row (role menuitem with `checked`, A §4.1) led by B06's decorative CheckboxIndicator
 * @position Inside DropdownMenu, ContextMenu, DropdownMenuGroup or a DropdownMenuSubMenu
 * RN/system control: React Native `Pressable`. RN `Switch` was considered: it is a setting control,
 *   not a menu row, and cannot sit in a menu's row order with the menu's look.
 * Controlled: a press reports the next state through onChange(checked); the menu stays open unless hasCloseOnSelect.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {useControlledWarning} from '../internal/controlled';
import type {DropdownMenuCheckboxItemCoreProps} from './DropdownMenuCheckboxItem.contract';
import {useMenuContext} from './internal/context';
import {MenuRow} from './internal/MenuRow';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DropdownMenuCheckboxItemProps = DropdownMenuCheckboxItemCoreProps &
  RNBaseProps;

export function DropdownMenuCheckboxItem({
  label = '',
  description,
  icon,
  glyph,
  value,
  onChange,
  isDisabled = false,
  hasCloseOnSelect = false,
  endContent,
  ...base
}: DropdownMenuCheckboxItemProps): React.JSX.Element {
  useInspectable('DropdownMenuCheckboxItem', base);
  useControlledWarning('DropdownMenuCheckboxItem', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const menu = useMenuContext();
  const checked = value === true;
  return (
    <MenuRow
      part="DropdownMenuCheckboxItem"
      label={label}
      description={description}
      icon={icon}
      glyph={glyph}
      endContent={endContent}
      isDisabled={isDisabled}
      check={{kind: 'checkbox', checked}}
      base={base}
      onActivate={() => {
        onChange?.(!checked);
        if (hasCloseOnSelect) {
          menu?.close();
        }
      }}
    />
  );
}
DropdownMenuCheckboxItem.astryxPart = 'DropdownMenuCheckboxItem';

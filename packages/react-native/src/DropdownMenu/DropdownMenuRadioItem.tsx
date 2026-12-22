// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuRadioItem — one option of a DropdownMenuRadioGroup (core DropdownMenuRadioItem).
 * @input value, label, description, icon, isDisabled, endContent; id/isHidden
 * @output One menu row (role menuitem with `checked`, A §4.1) led by B06's decorative RadioIndicator
 * @position Inside a DropdownMenuRadioGroup (outside one it draws unchecked and a press does nothing)
 * RN/system control: React Native `Pressable`.
 * Selection: a press on an unselected row calls the group's onChange(value); the menu then closes when the group's
 *   hasCloseOnSelect is true (core default), also for the already selected row.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import type {DropdownMenuRadioItemCoreProps} from './DropdownMenuRadioItem.contract';
import {RadioGroupContext, useMenuContext} from './internal/context';
import {MenuRow} from './internal/MenuRow';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DropdownMenuRadioItemProps = DropdownMenuRadioItemCoreProps &
  RNBaseProps;

export function DropdownMenuRadioItem({
  value,
  label,
  description,
  icon,
  isDisabled = false,
  endContent,
  ...base
}: DropdownMenuRadioItemProps): React.JSX.Element {
  useInspectable('DropdownMenuRadioItem', base);
  const menu = useMenuContext();
  const group = React.useContext(RadioGroupContext);
  const checked = group !== null && group.value === value;
  return (
    <MenuRow
      part="DropdownMenuRadioItem"
      label={label}
      description={description}
      icon={icon}
      endContent={endContent}
      isDisabled={isDisabled}
      check={{kind: 'radio', checked}}
      base={base}
      onActivate={() => {
        if (!group) {
          return;
        }
        if (!checked) {
          group.onChange(value);
        }
        if (group.hasCloseOnSelect) {
          menu?.close();
        }
      }}
    />
  );
}
DropdownMenuRadioItem.astryxPart = 'DropdownMenuRadioItem';

// Copyright (c) Meta Platforms, Inc. and affiliates.

// An overflowed child as a More menu row: its label, icon, press (either name: onPress runs when both are given, owner
// the same press), link and disabled state, read from the child's props.
import React from 'react';
import type {DropdownMenuOption} from '../../DropdownMenu/DropdownMenu.contract';
import type {IconName} from '../../icons/registry';
import type {OverflowItem} from '../OverflowList.contract';

interface ItemProps {
  label?: unknown;
  icon?: unknown;
  onClick?: unknown;
  onPress?: unknown;
  href?: unknown;
  isDisabled?: unknown;
}

export function overflowOption(
  item: OverflowItem,
  fallback: string,
): DropdownMenuOption {
  const props = (
    React.isValidElement<ItemProps>(item.child) ? item.child.props : {}
  ) as ItemProps;
  const option: {
    -readonly [K in keyof DropdownMenuOption]: DropdownMenuOption[K];
  } = {label: typeof props.label === 'string' ? props.label : fallback};
  if (typeof props.icon === 'string') {
    option.icon = props.icon as IconName;
  }
  // Either name of the press: onPress runs when both are given.
  const press =
    typeof props.onPress === 'function' ? props.onPress : props.onClick;
  if (typeof press === 'function') {
    option.onClick = press as () => void;
  }
  if (typeof props.href === 'string') {
    option.href = props.href;
  }
  if (props.isDisabled === true) {
    option.isDisabled = true;
  }
  return option;
}

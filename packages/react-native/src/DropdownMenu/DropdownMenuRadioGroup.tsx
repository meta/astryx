// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuRadioGroup — a named single-select group of DropdownMenuRadioItem rows (core DropdownMenuRadioGroup).
 * @input value, onChange, label, hasCloseOnSelect, children; id/isHidden
 * @output A group View (not an element, no label on it) led by its name as a VisuallyHidden element, then the rows
 * @position Inside DropdownMenu, ContextMenu, DropdownMenuGroup or a DropdownMenuSubMenu
 * RN/system control: none fits (a context boundary). Group naming is the X5 pattern (A §4.2, B04's VisuallyHidden):
 *   RN exposes no group-name role on iOS, so the name is read first as its own element.
 * Composition: RadioGroupContext carries value, onChange and the close policy to the rows; checkSlotChildren in dev.
 *   Core passes `undefined` for "nothing selected yet"; the RN contract keeps `string` (the parser drops the
 *   undefined arm), so `''` (or any value no row has) means nothing selected.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {DropdownMenuRadioGroupCoreProps} from './DropdownMenuRadioGroup.contract';
import {useDropdownMenuRadioGroupStyles} from './DropdownMenuRadioGroup.styles';
import {RadioGroupContext, type RadioGroupValue} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DropdownMenuRadioGroupProps = DropdownMenuRadioGroupCoreProps &
  RNBaseProps;

export function DropdownMenuRadioGroup({
  value,
  onChange,
  label,
  hasCloseOnSelect = true,
  children,
  ...base
}: DropdownMenuRadioGroupProps): React.JSX.Element {
  useInspectable('DropdownMenuRadioGroup', base);
  const s = useDropdownMenuRadioGroupStyles();
  checkSlotChildren('DropdownMenuRadioGroup', 'children', children, [
    'DropdownMenuRadioItem',
  ]);
  const group = React.useMemo<RadioGroupValue>(
    () => ({value, onChange, hasCloseOnSelect}),
    [value, onChange, hasCloseOnSelect],
  );
  const baseProps = baseTargetProps(base);
  return (
    <View accessible={false} {...baseProps} style={[s.root, baseProps.style]}>
      <VisuallyHidden>{label}</VisuallyHidden>
      <RadioGroupContext.Provider value={group}>
        {children}
      </RadioGroupContext.Provider>
    </View>
  );
}
DropdownMenuRadioGroup.astryxPart = 'DropdownMenuRadioGroup';

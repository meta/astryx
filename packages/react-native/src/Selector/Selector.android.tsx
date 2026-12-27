// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Selector — a dropdown for choosing one value from a list (core Selector), Android view.
 * @input label, options ({value, label?, disabled?}), value + onChange, hasClear, hasSearch, searchPlaceholder, emptyText,
 *   emptySearchText, placeholder, size, variant, isDisabled + disabledMessage, isReadOnly, isLabelHidden, description,
 *   isOptional/isRequired, status + statusVariant, indicatorPosition, startIcon, isLoading, menuStyle (dropdown | bottomSheet); id/isHidden on the trigger
 * @output label block, the painted control (start icon, value or placeholder, spinner, clear, status icon or chevron),
 *   the status; the option panel (search row, rows with a check, empty words) under the control (dropdown, the default) or in a bottom sheet
 * @position forms, settings, filter bars and toolbars (secondary/ghost); inside an InputGroup it joins the group's row
 * RN/system control: none fits — RN core has no picker (its Picker left core; UIMenu/PopupMenu are not bridged and cannot
 *   carry the theme). A Pressable control box (B07 field table) and Item rows (B06) in B04's layer or B09's BottomSheet.
 * Accessibility: the trigger is one combobox element (name = label, required, error; value = the selected label;
 *   expanded/disabled/busy); each row is one element (button + selected); the search match count is announced.
 * Composition: Selector/internal (field, SelectorControl, OptionList, picker); one body in Selector.shared.tsx.
 */
import type React from 'react';
import type {RNBaseProps} from '../contract/base';
import type {
  SelectorAndroidProps,
  SelectorCoreProps,
} from './Selector.contract';
import {SelectorBody} from './Selector.shared';

export type SelectorProps = SelectorCoreProps &
  SelectorAndroidProps &
  RNBaseProps;

export const Selector: (props: SelectorProps) => React.JSX.Element =
  SelectorBody;

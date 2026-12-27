// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxListItem — one checkbox row of a CheckboxList, or a standalone checkbox row (core CheckboxListItem).
 * @input label, value (collection mode), description, endContent, align, isDisabled, isLoading, isChecked + onCheck
 *   (standalone mode); id/isHidden on the row
 * @output a pressable row (B06 Item: CheckboxIndicator box, label, description, end content) read as one checkbox
 * @position inside CheckboxList; collection mode when the list has a value array (the list's onChange gets the
 *   change, isChecked/onCheck are ignored), standalone otherwise (a select-all row, or outside a list)
 * RN/system control: none fits — React Native core has no checkbox. A Pressable around a static Item row.
 * Accessibility: the row is the element: role checkbox, `checked` true/false/'mixed', named by the label and hinted
 *   by the description and the group's disabled reason; busy while loading. The row's words are its own children.
 * Composition: reads CheckboxListContext (value, toggle, group disabled/read-only, density); B06 Item lays it out.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {ChoicePressable} from '../CheckboxInput/internal/ChoicePressable';
import {
  accessibilityChecked,
  indicatorState,
  nextChecked,
  type CheckboxValue,
} from '../CheckboxInput/internal/checkboxValue';
import {useStrings} from '../i18n/strings';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {Item} from '../Item/Item';
import {Spinner} from '../Spinner/Spinner';
import type {CheckboxListItemCoreProps} from './CheckboxListItem.contract';
import {
  LIST_ITEM_INDICATOR_SIZE,
  LIST_ITEM_SPINNER_SIZE,
  useCheckboxListItemStyles,
} from './CheckboxListItem.styles';
import {useCheckboxList} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CheckboxListItemProps = CheckboxListItemCoreProps & RNBaseProps;

export function CheckboxListItem({
  label,
  value,
  description,
  endContent,
  align = 'center',
  isDisabled: isDisabledProp = false,
  isLoading = false,
  isChecked = false,
  onCheck,
  ...base
}: CheckboxListItemProps): React.JSX.Element {
  useInspectable('CheckboxListItem', base);
  const s = useCheckboxListItemStyles();
  const strings = useStrings();
  const list = useCheckboxList();
  const isCollection = list !== null && list.value !== undefined;
  if (isCollection && value === undefined) {
    // core throws here: in collection mode the value is the item's identity.
    throw new Error(
      `CheckboxListItem "${label}": value is required inside a CheckboxList with a value array`,
    );
  }
  const checked: CheckboxValue = isCollection
    ? list.value?.includes(value as string) === true
    : isChecked;
  const isGroupDisabled = list?.isDisabled === true;
  const isDisabled = isDisabledProp || isGroupDisabled;
  // The group's reason applies to the whole-group disabled state only (core).
  const reason = isGroupDisabled ? list?.disabledMessage : undefined;
  const hint = composeLabel(strings, [description, isDisabled && reason]);

  const density = list?.density ?? 'balanced';
  // core: a checked row that is neither disabled nor read-only is filled `accentMuted`.
  const isSelectedRow =
    checked === true && !isDisabled && list?.isReadOnly !== true;

  const select = () => {
    const next = nextChecked(checked);
    if (isCollection) {
      list.toggle(value as string, next);
    } else {
      onCheck?.(next);
    }
  };

  return (
    <ChoicePressable
      component="CheckboxListItem"
      role="checkbox"
      accessibilityLabel={label}
      accessibilityHint={hint || undefined}
      checked={accessibilityChecked(checked)}
      isDisabled={isDisabled}
      isBlocked={isDisabled || isLoading || list?.isReadOnly === true}
      isBusy={isLoading}
      disabledMessage={reason}
      onSelect={select}
      baseProps={baseTargetProps(base)}
      style={[s.row, isSelectedRow && s.selected]}>
      <Item
        label={label}
        {...(description !== undefined ? {description} : null)}
        startContent={
          <CheckboxIndicator
            state={indicatorState(checked)}
            size={LIST_ITEM_INDICATOR_SIZE[density]}
            isDisabled={isDisabled}>
            {isLoading && (
              <Spinner size={LIST_ITEM_SPINNER_SIZE[density]} shade="inherit" />
            )}
          </CheckboxIndicator>
        }
        {...(endContent !== undefined ? {endContent} : null)}
        align={align}
        density={density}
        isDisabled={isDisabled}
      />
    </ChoicePressable>
  );
}

CheckboxListItem.astryxPart = 'CheckboxListItem';

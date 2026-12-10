// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RadioListItem — one option of a RadioList (core RadioListItem).
 * @input label, value, description, align, isDisabled, startContent (before the circle), endContent; id/isHidden on the row
 * @output a pressable row (B06 Item: start content and RadioIndicator, label, description, end content) read as one radio
 * @position inside RadioList, which owns the selection; outside one an option is drawn unchosen and does nothing
 * RN/system control: none fits — React Native core has no radio button. A Pressable around a static Item row.
 * Accessibility: the row is the element: role radio, `checked` when chosen, named by the label and hinted by the
 *   description and the group's disabled reason. Choosing the chosen option again reports nothing (core).
 * Composition: reads RadioListContext (value, select, group disabled, size); B06 Item lays it out.
 */
import React from 'react';
import {View} from 'react-native';
import {ChoicePressable} from '../CheckboxInput/internal/ChoicePressable';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {RadioIndicator} from '../Indicator/RadioIndicator';
import {composeLabel} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {Item} from '../Item/Item';
import {useRadioList} from './internal/context';
import type {RadioListItemCoreProps} from './RadioListItem.contract';
import {useRadioListItemStyles} from './RadioListItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type RadioListItemProps = RadioListItemCoreProps & RNBaseProps;

export function RadioListItem({
  label,
  value,
  description,
  align = 'center',
  isDisabled: isDisabledProp = false,
  startContent,
  endContent,
  ...base
}: RadioListItemProps): React.JSX.Element {
  useInspectable('RadioListItem', base);
  const s = useRadioListItemStyles();
  const strings = useStrings();
  const list = useRadioList();
  const isChecked = list?.value === value;
  const isGroupDisabled = list?.isDisabled === true;
  const isDisabled = isDisabledProp || isGroupDisabled;
  const reason = isGroupDisabled ? list?.disabledMessage : undefined;
  const hint = composeLabel(strings, [description, isDisabled && reason]);
  const hasStart =
    startContent !== undefined &&
    startContent !== null &&
    startContent !== false;
  const circle = (
    <RadioIndicator
      state={isChecked ? 'checked' : 'unchecked'}
      size={list?.size ?? 'md'}
      isDisabled={isDisabled}
    />
  );

  return (
    <ChoicePressable
      component="RadioListItem"
      role="radio"
      accessibilityLabel={label}
      accessibilityHint={hint || undefined}
      checked={isChecked}
      isDisabled={isDisabled}
      isBlocked={isDisabled || list === null}
      disabledMessage={reason}
      onSelect={() => list?.select(value)}
      baseProps={baseTargetProps(base)}
      style={s.row}>
      <Item
        label={label}
        {...(description !== undefined ? {description} : null)}
        startContent={
          hasStart ? (
            <View style={s.start}>
              {startContent}
              {circle}
            </View>
          ) : (
            circle
          )
        }
        {...(endContent !== undefined ? {endContent} : null)}
        align={align}
        isDisabled={isDisabled}
      />
    </ChoicePressable>
  );
}

RadioListItem.astryxPart = 'RadioListItem';

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FieldLabel — a standalone label group for one control or a caller-labelled group (core FieldLabel).
 * @input label, labelID (nativeID of the label words: a control names it with accessibilityLabelledBy / aria-labelledby),
 *   labelIcon, labelTooltip, isOptional/isRequired, description (+ descriptionID), isLabelHidden, isDisabled; id/isHidden
 * @output the label row (icon, words, localized optional/required word, info tooltip) and the description below
 * @position above a custom control or group the caller lays out; Field draws the same block with the control and status
 * RN/system control: RN `Text` for the words (RN has no label element; `inputID`/`isGroupLabel` are web-only).
 * Accessibility: the label and description are text elements of their own (read before the control);
 *   isLabelHidden keeps both for screen readers as VisuallyHidden words. The tooltip opens on a tap (B04 Tooltip).
 * Composition: the shared LabelBlock, the same one every library field draws.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useFormOptionality} from '../internal/formLayout';
import type {FieldLabelCoreProps} from './FieldLabel.contract';
import {useFieldLabelStyles} from './FieldLabel.styles';
import {LabelBlock} from './internal/LabelBlock';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type FieldLabelProps = FieldLabelCoreProps & RNBaseProps;

export function FieldLabel({
  label,
  labelID,
  isLabelHidden = false,
  isDisabled = false,
  isOptional = false,
  isRequired = false,
  labelIcon,
  labelTooltip,
  description,
  descriptionID,
  ...base
}: FieldLabelProps): React.JSX.Element {
  useInspectable('FieldLabel', base);
  const s = useFieldLabelStyles();
  // The word shown is only the exception to the nearest FormLayout's defaultOptionality (core).
  const {marker} = useFormOptionality(isRequired, isOptional);
  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <LabelBlock
        label={label}
        labelID={labelID}
        isLabelHidden={isLabelHidden}
        isDisabled={isDisabled}
        isOptional={marker === 'optional'}
        isRequired={marker === 'required'}
        labelIcon={labelIcon}
        labelTooltip={labelTooltip}
        description={description}
        descriptionID={descriptionID}
        exposure="own"
        isAlone
      />
    </View>
  );
}

FieldLabel.astryxPart = 'FieldLabel';

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RadioList — a labelled group of options where exactly one is chosen (core RadioList).
 * @input label, value + onChange(value), children (RadioListItem), orientation, size, description, isLabelHidden,
 *   labelTooltip, isRequired/isOptional, isDisabled + disabledMessage, status; id/isHidden on the field column
 * @output the field column: the label block (its own text elements: the group's name, read first), the options in a
 *   column or a wrapping row (each its own radio element), the status below
 * @position forms and settings with a small set of mutually exclusive choices; Selector for long lists
 * RN/system control: none fits — React Native core has no radio button or radio group (iOS has none; Android's
 *   RadioGroup is not in core). Views around the options; the options container carries role `radiogroup`.
 * Accessibility: X5 group pattern: the column is not an element; the label/description are text elements read
 *   before the options; each option is a radio (role radio, `checked`) named by its own label.
 * Composition: RadioListContext gives options the value, select, disabled state and size;
 *   B07 FieldShell draws label, optional/required word, label tooltip and status.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {FieldShell} from '../Field/internal/FieldShell';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import type {RadioListCoreProps} from './RadioList.contract';
import {useRadioListStyles} from './RadioList.styles';
import {RadioListContext, type RadioListContextValue} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type RadioListProps = RadioListCoreProps & RNBaseProps;

export function RadioList({
  label,
  value,
  onChange,
  children,
  isLabelHidden = false,
  description,
  orientation = 'vertical',
  isDisabled = false,
  disabledMessage,
  isRequired = false,
  isOptional = false,
  status,
  size = 'md',
  labelTooltip,
  ...base
}: RadioListProps): React.JSX.Element {
  useInspectable('RadioList', base, undefined, size);
  const s = useRadioListStyles();
  const form = useFormInteraction();
  useControlledWarning('RadioList', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  checkSlotChildren('RadioList', 'children', children, ['RadioListItem']);
  const latest = React.useRef({value, onChange});
  latest.current = {value, onChange};
  const select = React.useCallback(
    (next: string) => {
      // A radio reports a change only when the choice changes (core: a native radio input).
      if (next === latest.current.value) {
        return;
      }
      form.markInteracted();
      latest.current.onChange(next);
    },
    [form],
  );
  const context = React.useMemo<RadioListContextValue>(
    () => ({value, select, isDisabled, disabledMessage, size}),
    [value, select, isDisabled, disabledMessage, size],
  );

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      labelTooltip={labelTooltip}
      description={description}
      exposure="own"
      status={status}
      statusVariant="detached"
      overlapSize={null}
      rootProps={baseTargetProps(base)}>
      <RadioListContext.Provider value={context}>
        <View
          accessible={false}
          accessibilityRole="radiogroup"
          style={s.options[orientation]}>
          {children}
        </View>
      </RadioListContext.Provider>
    </FieldShell>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxList — a labelled group of checkboxes whose checked items form a list of values (core CheckboxList).
 * @input label, children (CheckboxListItem), value + onChange(values), description, isLabelHidden, density,
 *   hasDividers, isDisabled + disabledMessage, isReadOnly, status; id/isHidden on the field column
 * @output the field column: the label block (its own text elements: the group's name, read first), the items
 *   (each its own checkbox element), optional dividers, the status below
 * @position settings pages, filter panels and forms with a few options; MultiSelector for long lists
 * RN/system control: none fits — React Native core has no checkbox or checkbox group. Views around the items.
 * Accessibility: X5 group pattern: the column is not an element; the visible (or VisuallyHidden) label and
 *   description are text elements read before the items; each item is a checkbox named by its own label.
 * Composition: CheckboxListContext gives items the value array, toggle, disabled/read-only
 *   state and density; withPositions gives each item its place (no cloneElement); B07 FieldShell draws label and status.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Divider} from '../Divider/Divider';
import {FieldShell} from '../Field/internal/FieldShell';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, withPositions} from '../internal/composition';
import {useFormInteraction} from '../internal/interaction';
import type {CheckboxListCoreProps} from './CheckboxList.contract';
import {useCheckboxListStyles} from './CheckboxList.styles';
import {
  CheckboxListContext,
  type CheckboxListContextValue,
} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CheckboxListProps = CheckboxListCoreProps & RNBaseProps;

export function CheckboxList({
  label,
  children,
  value,
  onChange,
  isLabelHidden = false,
  description,
  density = 'balanced',
  hasDividers = false,
  isDisabled = false,
  disabledMessage,
  isReadOnly = false,
  status,
  ...base
}: CheckboxListProps): React.JSX.Element {
  useInspectable('CheckboxList', base);
  const s = useCheckboxListStyles();
  const form = useFormInteraction();
  checkSlotChildren('CheckboxList', 'children', children, ['CheckboxListItem']);
  const latest = React.useRef({value, onChange});
  latest.current = {value, onChange};
  const toggle = React.useCallback(
    (itemValue: string, checked: boolean) => {
      const current = latest.current.value ?? [];
      const next = checked
        ? current.includes(itemValue)
          ? current
          : [...current, itemValue]
        : current.filter(entry => entry !== itemValue);
      form.markInteracted();
      latest.current.onChange?.(next);
    },
    [form],
  );
  const context = React.useMemo<CheckboxListContextValue>(
    () => ({value, toggle, isDisabled, disabledMessage, isReadOnly, density}),
    [value, toggle, isDisabled, disabledMessage, isReadOnly, density],
  );
  const items = React.Children.toArray(withPositions(children));

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={false}
      isRequired={false}
      description={description}
      exposure="own"
      status={status}
      statusVariant="detached"
      overlapSize={null}
      rootProps={baseTargetProps(base)}>
      <CheckboxListContext.Provider value={context}>
        <View style={s.items}>
          {hasDividers
            ? items.flatMap((item, index) =>
                index === 0
                  ? [item]
                  : [<Divider key={`divider-${index}`} />, item],
              )
            : items}
        </View>
      </CheckboxListContext.Provider>
    </FieldShell>
  );
}

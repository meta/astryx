// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ToggleButtonGroup — toggle buttons with single or multiple selection (core ToggleButtonGroup).
 * @input children (ToggleButton with a value), label, type, value (selected values), onChange, orientation, size,
 *   isDisabled; id/isHidden
 * @output a plain row (or column) of separate toggles `spacing-1` apart (core: no connected surface); members pressed
 *   when their value is selected; the label read first
 * @position toolbars for formatting (single: alignment; multiple: bold/italic/underline) and view options
 * RN/system control: none fits — iOS UISegmentedControl is single-select only and React Native core does not ship
 *   it; neither has a multiple mode or carries the theme. ToggleButtons in the shared group frame's `spaced` layout.
 * Composition: the group owns members' pressed state through ToggleButtonGroupContext (members ignore
 *   isPressed/onPressedChange, core); value is the selected values as a list in both modes (type override: core's
 *   `string | null` / `string[]` union has no portable form) — single holds zero or one. Controlled only.
 */
import React from 'react';
import {GroupFrame} from '../ButtonGroup/internal/GroupFrame';
import type {RNBaseProps} from '../contract/base';
import {checkSlotChildren} from '../internal/composition';
import {useControlledWarning} from '../internal/controlled';
import {
  nextSelection,
  ToggleButtonGroupContext,
  type ToggleButtonGroupContextValue,
} from './internal/group';
import type {ToggleButtonGroupCoreProps} from './ToggleButtonGroup.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ToggleButtonGroupProps = ToggleButtonGroupCoreProps & RNBaseProps;

export function ToggleButtonGroup({
  children,
  label,
  type = 'single',
  value,
  onChange,
  orientation = 'horizontal',
  size = 'md',
  isDisabled = false,
  ...base
}: ToggleButtonGroupProps): React.JSX.Element {
  useInspectable('ToggleButtonGroup', base, undefined, size);
  useControlledWarning('ToggleButtonGroup', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  checkSlotChildren('ToggleButtonGroup', 'children', children, [
    'ToggleButton',
  ]);
  const context = React.useMemo<ToggleButtonGroupContextValue>(
    () => ({
      type,
      value,
      isDisabled,
      toggle: pressed => onChange(nextSelection(type, value, pressed)),
    }),
    [type, value, isDisabled, onChange],
  );
  return (
    <ToggleButtonGroupContext.Provider value={context}>
      <GroupFrame
        label={label}
        orientation={orientation}
        size={size}
        isDisabled={isDisabled}
        elevation="none"
        ownsElevation={false}
        isMemberPressScaled
        members="spaced"
        base={base}>
        {children}
      </GroupFrame>
    </ToggleButtonGroupContext.Provider>
  );
}

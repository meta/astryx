// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CollapsibleGroup — coordinates its Collapsible items as an accordion (core CollapsibleGroup).
 * @input type, defaultValue, value, onChange, hasDividers, density, chevronPosition, children; id/isHidden
 * @output a column holding the items; one (single) or many (multiple) open values, dividers between items
 * @position FAQ lists, settings sections
 * RN/system control: React Native `View`; no system accordion exists in React Native core.
 * Composition: items with `value` read the open values, mode, density, divider and chevron position through
 *   CollapsibleGroupContext; withPositions tells each item whether it is first (no divider above it). The group is
 *   not an accessibility element; each trigger is (A §4.2). `value`/`onChange` are lists in both modes (DECISIONS I2).
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren, withPositions} from '../internal/composition';
import {useControlledWarning} from '../internal/controlled';
import type {CollapsibleGroupCoreProps} from './CollapsibleGroup.contract';
import {useCollapsibleGroupStyles} from './CollapsibleGroup.styles';
import {
  CollapsibleGroupContext,
  nextOpenValues,
  type CollapsibleGroupValue,
} from './internal/group';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CollapsibleGroupProps = CollapsibleGroupCoreProps & RNBaseProps;

const EMPTY: ReadonlyArray<string> = [];

export function CollapsibleGroup({
  type = 'single',
  defaultValue,
  value,
  onChange,
  hasDividers = false,
  density,
  chevronPosition = 'end',
  children,
  ...base
}: CollapsibleGroupProps): React.JSX.Element {
  useInspectable('CollapsibleGroup', base);
  const s = useCollapsibleGroupStyles();
  useControlledWarning('CollapsibleGroup', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  checkSlotChildren('CollapsibleGroup', 'children', children, ['Collapsible']);
  const [own, setOwn] = React.useState<ReadonlyArray<string>>(() =>
    type === 'single'
      ? (defaultValue ?? EMPTY).slice(0, 1)
      : (defaultValue ?? EMPTY),
  );
  const openValues = value ?? own;
  const latest = React.useRef({
    openValues,
    type,
    onChange,
    isControlled: value !== undefined,
  });
  latest.current = {
    openValues,
    type,
    onChange,
    isControlled: value !== undefined,
  };
  const toggle = React.useCallback((item: string) => {
    const {
      openValues: current,
      type: mode,
      onChange: notify,
      isControlled,
    } = latest.current;
    const next = nextOpenValues(current, item, mode);
    if (!isControlled) {
      setOwn(next);
    }
    notify?.(next);
  }, []);
  const context = React.useMemo<CollapsibleGroupValue>(
    () => ({openValues, toggle, chevronPosition, density, hasDividers}),
    [openValues, toggle, chevronPosition, density, hasDividers],
  );
  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <CollapsibleGroupContext.Provider value={context}>
        {withPositions(children)}
      </CollapsibleGroupContext.Provider>
    </View>
  );
}

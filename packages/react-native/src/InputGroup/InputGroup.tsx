// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InputGroup — one input with prefix/suffix addons in a single bordered unit (core InputGroup).
 * @input children (InputGroupText and Button/IconButton addons around one TextInput or NumberInput), label,
 *   isLabelHidden, description, isOptional/isRequired, isDisabled, size, status, labelTooltip; id/isHidden on the row
 * @output the label block, a row with one shared border/fill/radius holding the parts, the status attached below
 * @position URL, currency and search-with-action fields; never around TextArea, Slider or Switch (as core)
 * RN/system control: none fits (no system input-group view); an RN `View` row. The input inside is the RN TextInput.
 * Accessibility: the grouped input is the element, named "group label, its own label" with the group's description
 *   and status (core's combination rule); the visible group label is not read twice. Addons stay their own elements.
 * Composition: InputGroupContext (size, disabled, status, focus report) read by TextInput/NumberInput, which drop
 *   their own shell and border; PositionContext tells InputGroupText which edge it sits on; SlotSizeContext sizes
 *   Button/IconButton addons; ConnectedGroupContext (`join: 'flush'`) makes Button,
 *   IconButton and ToggleButton addons leave their border, radius and shadow to the group and disable with it.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {FieldShell} from '../Field/internal/FieldShell';
import {useFocusVisible} from '../Field/internal/focusVisible';
import {baseTargetProps} from '../internal/base';
import {withPositions} from '../internal/composition';
import {
  ConnectedGroupContext,
  type ConnectedGroupValue,
} from '../internal/connectedGroup';
import {SlotSizeContext} from '../internal/size';
import type {InputGroupCoreProps} from './InputGroup.contract';
import {useComponentOverrides} from '../theme/componentOverrides';
import {useInputGroupStyles} from './InputGroup.styles';
import {InputGroupContext, type InputGroupValue} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type InputGroupProps = InputGroupCoreProps & RNBaseProps;

export function InputGroup({
  children,
  label,
  isLabelHidden = false,
  description,
  isDisabled = false,
  isOptional = false,
  isRequired = false,
  size = 'md',
  status,
  labelTooltip,
  id,
  isHidden,
}: InputGroupProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('InputGroup', inspectBase, undefined, size);
  const s = useInputGroupStyles();
  // Theme component overrides (DECISIONS I13) on the frame, as a field box takes them (iOS Default fills it).
  const o = useComponentOverrides('InputGroup', {
    size,
    status: status?.type,
    disabled: isDisabled,
    inputGroup: false,
  });
  const [isFocused, setFocused] = React.useState(false);
  const focus = useFocusVisible(isFocused);
  const value = React.useMemo<InputGroupValue>(
    () => ({
      label,
      size,
      isDisabled,
      isRequired,
      description,
      status,
      setFocused,
    }),
    [label, size, isDisabled, isRequired, description, status],
  );
  const connected = React.useMemo<ConnectedGroupValue>(
    () => ({
      orientation: 'horizontal',
      isDisabled,
      join: 'flush',
      isMemberPressScaled: true,
    }),
    [isDisabled],
  );
  const hidden = isHidden !== undefined ? {isHidden} : null;
  const container = baseTargetProps(inspectBase);
  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      labelTooltip={labelTooltip}
      description={description}
      exposure="control"
      status={status}
      statusVariant="attached"
      overlapSize={size}
      rootProps={baseTargetProps({...hidden})}>
      <View
        {...container}
        onTouchStart={focus.onTouchStart}
        style={[
          s.row,
          s.size[size],
          isDisabled && s.disabled,
          !isDisabled && status !== undefined && s.status[status.type],
          o.root,
          !isDisabled && isFocused && status === undefined && s.focused,
          !isDisabled && isFocused && s.focusInset,
          !isDisabled && focus.isFocusVisible && s.focusRing,
          container.style,
        ]}>
        <InputGroupContext.Provider value={value}>
          <ConnectedGroupContext.Provider value={connected}>
            <SlotSizeContext.Provider value={size}>
              {withPositions(children)}
            </SlotSizeContext.Provider>
          </ConnectedGroupContext.Provider>
        </InputGroupContext.Provider>
      </View>
    </FieldShell>
  );
}

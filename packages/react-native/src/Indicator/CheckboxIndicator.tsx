// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckboxIndicator — the checkbox picture: a box, a check or an indeterminate bar (core CheckboxIndicator).
 * @input state, size, isDisabled, children (replaces the mark: an owner's busy Spinner); id/isHidden
 * @output a token-drawn box in every state (unchecked is an empty box), hidden from screen readers
 * @position inside an owning control (CheckboxInput, CheckboxList, menu rows) that keeps the role, name, state,
 *   focus and the press target; `indicatorHitSlop` (internal) pads the box when it is the whole target
 * RN/system control: none fits — React Native has no checkbox view (Android's CheckBox is not in RN core and
 * would carry its own role). A View drawn from tokens; the check is the theme's `check` glyph.
 * Composition: children replace the mark per core's shallow isRenderable rule; their ink comes through SurroundingText.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import type {CheckboxIndicatorCoreProps} from './CheckboxIndicator.contract';
import {
  CHECKBOX_MARK_ICON,
  paintState,
  useCheckboxIndicatorStyles,
} from './CheckboxIndicator.styles';
import {DECORATIVE} from './internal/indicator';
import {isRenderable} from '../internal/isRenderable';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CheckboxIndicatorProps = CheckboxIndicatorCoreProps & RNBaseProps;

export function CheckboxIndicator({
  state,
  size = 'md',
  isDisabled = false,
  children,
  ...base
}: CheckboxIndicatorProps): React.JSX.Element {
  useInspectable('CheckboxIndicator', base, undefined, size);
  const s = useCheckboxIndicatorStyles();
  const isChecked = state === 'checked';
  const isIndeterminate = state === 'indeterminate';
  const paint = paintState(isChecked || isIndeterminate, isDisabled);
  const ink = s.ink[paint].color;
  const baseProps = baseTargetProps(base);
  let mark: React.ReactNode = null;
  if (isRenderable(children)) {
    mark = children;
  } else if (isChecked) {
    mark = <Icon icon="check" size={CHECKBOX_MARK_ICON[size]} />;
  } else if (isIndeterminate) {
    mark = <View style={[s.dash[size], {backgroundColor: ink}]} />;
  }
  return (
    <View
      {...DECORATIVE}
      {...baseProps}
      style={[s.box, s.size[size], s.paint[paint], baseProps.style]}>
      <SurroundingText color={ink}>{mark}</SurroundingText>
    </View>
  );
}

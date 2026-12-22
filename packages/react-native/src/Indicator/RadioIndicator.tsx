// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * RadioIndicator — the radio picture: a circle with an inner dot when chosen (core RadioIndicator).
 * @input state, size, isDisabled, children (replaces the dot); id/isHidden
 * @output a token-drawn circle in both states (unchosen is an empty circle), hidden from screen readers
 * @position inside an owning control (RadioList, menu rows, a selection slot themed to radios) that keeps the
 *   role, name, state, focus and press target
 * RN/system control: none fits — React Native has no radio view. A View drawn from tokens.
 * Composition: children replace the dot per core's shallow isRenderable rule; their ink comes through SurroundingText.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import {paintState} from './CheckboxIndicator.styles';
import {DECORATIVE} from './internal/indicator';
import {isRenderable} from '../internal/isRenderable';
import type {RadioIndicatorCoreProps} from './RadioIndicator.contract';
import {useRadioIndicatorStyles} from './RadioIndicator.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type RadioIndicatorProps = RadioIndicatorCoreProps & RNBaseProps;

export function RadioIndicator({
  state,
  size = 'md',
  isDisabled = false,
  children,
  ...base
}: RadioIndicatorProps): React.JSX.Element {
  useInspectable('RadioIndicator', base, undefined, size);
  const s = useRadioIndicatorStyles();
  // core: a radio has no partial state; anything other than unchecked reads as chosen.
  const isChecked = state !== 'unchecked';
  const paint = paintState(isChecked, isDisabled);
  const ink = s.ink[paint].color;
  const baseProps = baseTargetProps(base);
  let mark: React.ReactNode = null;
  if (isRenderable(children)) {
    mark = children;
  } else if (isChecked) {
    mark = <View style={[s.dot[size], {backgroundColor: ink}]} />;
  }
  return (
    <View
      {...DECORATIVE}
      {...baseProps}
      style={[s.circle, s.size[size], s.paint[paint], baseProps.style]}>
      <SurroundingText color={ink}>{mark}</SurroundingText>
    </View>
  );
}

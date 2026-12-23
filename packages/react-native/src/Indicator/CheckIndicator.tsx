// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CheckIndicator — the mark on a chosen option: a check when chosen, nothing when not (core CheckIndicator).
 * @input state, size, isDisabled, children (replaces the check in every state); id/isHidden
 * @output the theme's `check` glyph in the accent colour, or nothing when unchecked, hidden from screen readers
 * @position in a selector option or menu row that keeps the role, `selected` state, name and press target
 * RN/system control: none — it IS a glyph (core renders Icon directly); the library Icon (RN Image mask).
 * Composition: children take the glyph's place in a box of the icon's size, with the ink through SurroundingText.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {baseTargetProps} from '../internal/base';
import {SurroundingText} from '../internal/surroundingText';
import type {CheckIndicatorCoreProps} from './CheckIndicator.contract';
import {
  CHECK_ICON_SIZE,
  useCheckIndicatorStyles,
} from './CheckIndicator.styles';
import {DECORATIVE} from './internal/indicator';
import {isRenderable} from '../internal/isRenderable';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CheckIndicatorProps = CheckIndicatorCoreProps & RNBaseProps;

export function CheckIndicator({
  state,
  size = 'md',
  isDisabled = false,
  children,
  ...base
}: CheckIndicatorProps): React.JSX.Element | null {
  useInspectable('CheckIndicator', base, undefined, size);
  const s = useCheckIndicatorStyles();
  // Children are checked before state: a host passes a busy visual through whichever state the row is in.
  if (isRenderable(children)) {
    const baseProps = baseTargetProps(base);
    return (
      <View {...DECORATIVE} {...baseProps} style={[s.slot, baseProps.style]}>
        <SurroundingText
          color={(isDisabled ? s.ink.disabled : s.ink.enabled).color}>
          {children}
        </SurroundingText>
      </View>
    );
  }
  // Nothing to draw and no box to reserve: an unmarked row keeps the layout it would have without the indicator.
  if (state !== 'checked') {
    return null;
  }
  // Icon without a label is decorative (hidden from screen readers), as core's aria-hidden glyph.
  return (
    <Icon
      icon="check"
      size={CHECK_ICON_SIZE[size]}
      color={isDisabled ? 'disabled' : 'accent'}
      {...base}
    />
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Divider — a line that separates sections, with an optional centred label (core Divider).
 * @input orientation, variant, label, isFullBleed; id/isHidden
 * @output a row (or column) of one line, or line · label · line, in the theme's border colour and width
 * @position between sections of a stack or container; vertical between items of a row
 * RN/system control: none fits — React Native has no separator view or separator role, so the line is a View
 * drawn from tokens. Unlabelled it is decorative (hidden from screen readers); a label reads as text.
 * Composition: reads StackContext so `isFullBleed` can cancel the padding of the stack it sits in.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useParentStack} from '../Stack/internal/StackFrame';
import {textRamp} from '../theme/typography';
import type {DividerCoreProps} from './Divider.contract';
import {useDividerStyles} from './Divider.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DividerProps = DividerCoreProps & RNBaseProps;

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function Divider({
  orientation = 'horizontal',
  label,
  variant = 'subtle',
  isFullBleed = false,
  ...base
}: DividerProps): React.JSX.Element {
  useInspectable('Divider', base, variant);
  const s = useDividerStyles();
  const stack = useParentStack();
  const hasLabel = label !== undefined && label !== '';
  // Full bleed cancels the padding of the stack the divider sits in, along the divider's own axis.
  const bleed =
    isFullBleed && stack
      ? orientation === 'horizontal'
        ? {marginStart: -stack.padding.start, marginEnd: -stack.padding.end}
        : {marginTop: -stack.padding.top, marginBottom: -stack.padding.bottom}
      : undefined;
  const line = (
    <View
      style={[s.line[orientation], s.variant[variant]]}
      {...(hasLabel ? DECORATIVE : null)}
    />
  );
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...(hasLabel ? null : DECORATIVE)}
      {...baseProps}
      style={[s.root[orientation], bleed, baseProps.style]}>
      {line}
      {hasLabel ? (
        <>
          <RNText
            style={[s.label, orientation === 'vertical' && s.labelVertical]}
            {...textRamp('supporting')}>
            {label}
          </RNText>
          {line}
        </>
      ) : null}
    </View>
  );
}

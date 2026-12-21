// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DateRangeInput/internal/PresetButton.tsx
 * @input A preset's label, whether it is the current range, whether its range breaks min/max or the span rules, onPick
 * @output One quick-select ghost button (role button, selected and disabled states) on the platform touch floor
 * @position DateRangeInput draws its presets with it above the calendar in the bottom sheet. A library Button has no
 *   selected state, so the preset is its own RN `Pressable` (usePressFeedback, useHitSlopLayout, useTargetAudit).
 */
import React from 'react';
import {Text} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance} from 'react-native';
import {useTargetAudit} from '../../internal/a11y';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {usePressFeedback} from '../../platform/usePressFeedback';
import {useAstryx} from '../../theme/useAstryx';
import {textRamp} from '../../theme/typography';
import {useDateRangeInputStyles} from '../DateRangeInput.styles';

export interface PresetButtonProps {
  readonly label: string;
  readonly isSelected: boolean;
  readonly isDisabled: boolean;
  readonly onPick: () => void;
}

export function PresetButton({
  label,
  isSelected,
  isDisabled,
  onPick,
}: PresetButtonProps): React.JSX.Element {
  const s = useDateRangeInputStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(ref, {component: 'DateRangeInput', part: 'preset', hitSlop});
  const feedback = usePressFeedback(a.tokens.radius.element);
  return (
    <Pressable
      ref={ref}
      onLayout={onLayout}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isDisabled) {
          onPick();
        }
      }}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{selected: isSelected, disabled: isDisabled}}
      style={[
        s.preset,
        isSelected && s.presetSelected,
        isDisabled && s.presetDisabled,
      ]}>
      {state => (
        <>
          {isDisabled ? null : feedback.overlay(state)}
          <Text
            style={[
              s.presetWords,
              isSelected && s.presetWordsSelected,
              isDisabled && s.presetWordsDisabled,
            ]}
            {...textRamp('label')}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

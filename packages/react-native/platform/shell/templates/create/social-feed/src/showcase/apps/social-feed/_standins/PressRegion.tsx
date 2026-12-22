// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {
  AccessibilityRole,
  AccessibilityState,
  Insets,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {
  Pressable,
  useHitSlopLayout,
  usePressFeedback,
} from '@astryxdesign/react-native';

export interface PressRegionProps {
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
  /** The overlay's corner radius (default the element radius). */
  radius?: number;
  style?: StyleProp<ViewStyle>;
  /**
   * A fixed touch padding in place of the measured one, for a target that needs more than the 44 pt floor's padding
   * (the floor gives a 40 pt face only 2 pt a side). Draws nothing.
   */
  hitSlop?: Insets;
  children: React.ReactNode;
  testID?: string;
}

export function PressRegion({
  onPress,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
  accessibilityState,
  radius,
  style,
  hitSlop: fixedSlop,
  children,
  testID,
}: PressRegionProps): React.JSX.Element {
  const a = useAstryx();
  const feedback = usePressFeedback(radius ?? a.tokens.radius.element);
  const {hitSlop, onLayout} = useHitSlopLayout();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLayout={onLayout}
      hitSlop={fixedSlop ?? hitSlop}
      android_ripple={feedback.androidRipple}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      style={style}>
      {state => (
        <>
          {children}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {feedback.overlay(state)}
          </View>
        </>
      )}
    </Pressable>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {AccessibilityState, StyleProp, ViewStyle} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {
  Pressable,
  useHitSlopLayout,
  usePressFeedback,
} from '@astryxdesign/react-native';

export interface PressableAreaProps {
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityState?: AccessibilityState;
  /** The overlay's corner radius (default the element radius). */
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  testID?: string;
}

export function PressableArea({
  onPress,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  radius,
  style,
  children,
  testID,
}: PressableAreaProps): React.JSX.Element {
  const a = useAstryx();
  const feedback = usePressFeedback(radius ?? a.tokens.radius.element);
  const {hitSlop, onLayout} = useHitSlopLayout();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLayout={onLayout}
      hitSlop={hitSlop}
      android_ripple={feedback.androidRipple}
      accessibilityRole="button"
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

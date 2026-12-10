// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PressableArea — HAND-BUILT STAND-IN for a plain pressable region with the library's press feedback (rulebook R5: the
 * iOS overlay / Android ripple on press-in, never opacity-only) and its minimum hit area (R8: `useHitSlopLayout` pads a
 * small target to 44 pt). The library exports the pieces (`usePressFeedback`, `useHitSlopLayout`) but no composed
 * region for an arbitrary layout (an avatar-and-name row, a grid cell, a text link). No long-press handler: a plain
 * target fires on release even after a hold (R3).
 */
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

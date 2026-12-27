// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PressableArea — HAND-BUILT STAND-IN for a plain pressable region with the library's press feedback (rulebook R5: the
 * iOS overlay / Android ripple on press-in, never opacity-only) and its minimum hit area (R8: `useHitSlopLayout` pads a
 * small target to 44 pt). The library exports the pieces (`usePressFeedback`, `useHitSlopLayout`) but no composed
 * region for an arbitrary layout (a note card, an author row, a tag, the heart and count on a card). This copy also
 * takes accessibility actions, so a card can offer Like to a screen reader (its heart is not a separate element inside
 * the card's button on iOS). Same gap as the Photo feed's and Social feed's stand-ins.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  AccessibilityRole,
  AccessibilityState,
  StyleProp,
  ViewStyle,
} from 'react-native';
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
  accessibilityRole?: AccessibilityRole;
  accessibilityActions?: readonly AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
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
  accessibilityRole = 'button',
  accessibilityActions,
  onAccessibilityAction,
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
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={accessibilityState}
      {...(accessibilityActions
        ? {accessibilityActions: [...accessibilityActions]}
        : null)}
      {...(onAccessibilityAction ? {onAccessibilityAction} : null)}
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

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconToggle — HAND-BUILT STAND-IN for an animated icon toggle (G7: the library's ToggleButton draws a pressed fill,
 * not a bare glyph that pops, and takes no custom active colour). A borderless glyph button (Like, Save) that swaps to
 * its filled glyph when on: turning on pops it (grows past its size and settles), turning off dips it. Under Reduce
 * Motion the glyph only swaps. The touch target is the library's minimum, with its press feedback (the iOS overlay,
 * the Android ripple), and the library's toggle semantics (iOS: a toggle button that is checked; Android: a button
 * that is selected). A press plays the library's `toggle` haptic moment, as the library's ToggleButton does (rulebook
 * R37: the documented meaning for a value change, never a plain tap's).
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {useAstryx, useHaptics, useStrings} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {toggleButtonAccessibility} from '@astryxdesign/react-native';
import {
  MIN_TOUCH_TARGET,
  Pressable,
  useMotion,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {ICON_MD_DP} from '../tokens';
import {Glyph} from './Glyph';

/** How far the pop grows and the dip shrinks (no Astryx emphasis-scale token; gap ledger). */
const POP_SCALE = 1.25;
const DIP_SCALE = 0.85;

export interface IconToggleProps {
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  icon: IconName;
  onIcon: IconName;
  /** The glyph's colour while on (off is the primary icon colour). */
  onColor?: ColorValue;
  testID?: string;
}

/** The glyph's side: the one a large IconButton draws (the library Icon's md size), grown with the text. */
export function toggleGlyphSize(a: ReturnType<typeof useAstryx>): number {
  return a.scaled(ICON_MD_DP);
}

export function IconToggle({
  label,
  isOn,
  onChange,
  icon,
  onIcon,
  onColor,
  testID,
}: IconToggleProps): React.JSX.Element {
  const a = useAstryx();
  const strings = useStrings();
  const motion = useMotion();
  const haptics = useHaptics();
  const feedback = usePressFeedback(a.tokens.radius.full);
  const [scale] = useState(() => new Animated.Value(1));
  const running = useRef<Animated.CompositeAnimation | null>(null);
  const size = toggleGlyphSize(a);

  const animate = useCallback(
    (on: boolean) => {
      if (motion.reduced) {
        return;
      }
      running.current?.stop();
      const half = Math.max(1, a.tokens.motion.fast);
      running.current = Animated.sequence([
        Animated.timing(scale, {
          toValue: on ? POP_SCALE : DIP_SCALE,
          duration: half,
          easing: motion.easing,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: half * 2,
          easing: Easing.out(Easing.back(2)),
          useNativeDriver: true,
        }),
      ]);
      running.current.start();
    },
    [motion.reduced, motion.easing, a.tokens.motion.fast, scale],
  );

  // Animates every change of state, so a like from elsewhere (a double-tap on the media) pops the glyph too.
  const previous = useRef(isOn);
  useEffect(() => {
    if (previous.current === isOn) {
      return;
    }
    previous.current = isOn;
    animate(isOn);
  }, [isOn, animate]);
  const press = useCallback(() => {
    haptics.toggle(!isOn);
    onChange(!isOn);
  }, [isOn, onChange, haptics]);

  const a11y = toggleButtonAccessibility({strings: strings, isPressed: isOn});
  // The large IconButton's frame (so Like, Comment, Share and Save line up), its touch area grown to the minimum.
  const target = a.tokens.size.elementLg;
  const slop = Math.max(0, (MIN_TOUCH_TARGET - target) / 2);
  return (
    <Pressable
      testID={testID}
      onPress={press}
      hitSlop={slop}
      android_ripple={feedback.androidRipple}
      accessibilityRole={a11y.accessibilityRole}
      accessibilityState={a11y.accessibilityState}
      {...(a11y.accessibilityValue
        ? {accessibilityValue: a11y.accessibilityValue}
        : null)}
      accessibilityLabel={label}
      style={[
        styles.frame,
        {width: target, height: target, borderRadius: a.tokens.radius.full},
      ]}>
      {state => (
        <>
          <Animated.View style={{transform: [{scale}]}}>
            <Glyph
              icon={isOn ? onIcon : icon}
              size={size}
              color={
                isOn && onColor !== undefined
                  ? onColor
                  : a.tokens.color.iconPrimary
              }
            />
          </Animated.View>
          <View
            pointerEvents="none"
            style={[styles.overlay, {width: target, height: target}]}>
            {feedback.overlay(state)}
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  overlay: {position: 'absolute'},
});

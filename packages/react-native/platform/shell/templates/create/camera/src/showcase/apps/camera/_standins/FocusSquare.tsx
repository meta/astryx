// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for the tap-to-focus indicator (gap: no camera overlay pieces in Astryx); not an Astryx component.
 *
 * A square outline in the camera's highlight (`iconYellow`) centred on the tapped point, `space.s12 + space.s8` across
 * (80 pt in Neutral, the system Camera's size). It lands from 1.4× to its size over the theme's medium timing, then
 * dims; the app removes it after `FOCUS_SQUARE_MS`. Under Reduce Motion it appears at its size and only fades.
 * Decorative (the app announces "Focus and exposure set"); touches pass through.
 */
import React from 'react';
import {Animated, StyleSheet} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {useMotion} from '@astryxdesign/react-native';

export interface FocusSquareProps {
  x: number;
  y: number;
}

export function focusSquareSize(space: {s8: number; s12: number}): number {
  return space.s12 + space.s8;
}

export function FocusSquare({x, y}: FocusSquareProps): React.JSX.Element {
  const a = useAstryx();
  const motion = useMotion();
  const size = focusSquareSize(a.tokens.space);
  const [scale] = React.useState(
    () => new Animated.Value(motion.reduced ? 1 : 1.4),
  );
  const [opacity] = React.useState(
    () => new Animated.Value(motion.reduced ? 0 : 1),
  );

  React.useEffect(() => {
    const land = motion.reduced
      ? Animated.timing(opacity, {
          toValue: 1,
          duration: a.tokens.motion.fast,
          useNativeDriver: true,
          isInteraction: false,
        })
      : Animated.timing(scale, {
          toValue: 1,
          duration: motion.duration,
          easing: motion.easing,
          useNativeDriver: true,
          isInteraction: false,
        });
    const dim = Animated.timing(opacity, {
      toValue: 0.5,
      duration: a.tokens.motion.slow,
      delay: a.tokens.motion.slow,
      useNativeDriver: true,
      isInteraction: false,
    });
    const sequence = Animated.sequence([land, dim]);
    sequence.start();
    return () => sequence.stop();
  }, [scale, opacity, motion, a.tokens.motion]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="camera-focus-square"
      style={[
        styles.square,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderWidth: a.tokens.size.borderWidth * 2,
          borderColor: a.tokens.color.iconYellow,
          opacity,
          transform: [{scale}],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({square: {position: 'absolute'}});

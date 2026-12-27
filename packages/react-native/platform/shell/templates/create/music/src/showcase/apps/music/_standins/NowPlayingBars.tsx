// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HAND-BUILT STAND-IN — the "now playing" bars glyph shown on the playing track's row: three bars that bounce while
 * playing and rest (short and even) while paused. Still under Reduce Motion. Decorative: the row says "Now playing".
 * (Gap: a tiny animated glyph the icon set could carry.)
 */
import React, {useEffect, useState} from 'react';
import {Animated, Easing, StyleSheet, View} from 'react-native';
import type {ColorValue} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {useMotion} from '@astryxdesign/react-native';

const REST = 0.35;
/** Each bar's peak and phase (fractions of the glyph's height / of one cycle). */
const BARS = [
  {peak: 1, delay: 0},
  {peak: 0.7, delay: 0.33},
  {peak: 0.9, delay: 0.66},
] as const;

export function NowPlayingBars({
  isPlaying,
  size,
  color,
  testID,
}: {
  isPlaying: boolean;
  size: number;
  color?: ColorValue;
  testID?: string;
}): React.JSX.Element {
  const a = useAstryx();
  const motion = useMotion();
  const [values] = useState(() => BARS.map(() => new Animated.Value(REST)));
  const animate = isPlaying && !motion.reduced;
  const cycle = a.tokens.motion.slow * 2;
  useEffect(() => {
    if (!animate) {
      values.forEach(value => value.setValue(REST));
      return undefined;
    }
    const loops = values.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(BARS[i]!.delay * cycle),
          Animated.timing(value, {
            toValue: BARS[i]!.peak,
            duration: cycle / 2,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
            isInteraction: false,
          }),
          Animated.timing(value, {
            toValue: REST,
            duration: cycle / 2,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
            isInteraction: false,
          }),
        ]),
      ),
    );
    loops.forEach(loop => loop.start());
    return () => loops.forEach(loop => loop.stop());
  }, [animate, values, cycle]);
  const bar = size / 5;
  return (
    <View
      testID={testID}
      style={[
        styles.row,
        {width: size, height: size, paddingHorizontal: bar / 2},
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {values.map((value, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            {
              width: bar,
              height: size,
              borderRadius: bar / 2,
              backgroundColor: color ?? a.tokens.color.accent,
              transform: [{scaleY: value}],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  bar: {transformOrigin: 'bottom'},
});

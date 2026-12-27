// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HAND-BUILT STAND-IN (gap: no voice/audio-level visual in the library; React Native has no speech runtime here).
 * Voice mode's orb: an accent disc on an accent-muted halo whose scale follows a scripted amplitude array (one step
 * every AMPLITUDE_STEP_MS, looping), with five level bars below it drawn from the same script. Under Reduce Motion the
 * disc does not scale (the halo's opacity changes instead) and the bars stand still (R40). Muted, everything rests.
 * Decorative: one element named "Voice activity" with the state in words.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {MIN_TOUCH_TARGET, useMotion} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ORB_TARGETS} from '../styles';

/** The scripted loudness, 0–1, one value per step (deterministic). */
export const AMPLITUDES: readonly number[] = [
  0.2, 0.5, 0.8, 0.6, 0.9, 0.4, 0.7, 1, 0.5, 0.3, 0.6, 0.85, 0.45, 0.25,
];
export const AMPLITUDE_STEP_MS = 160;
const BAR_COUNT = 5;
/** How far the disc grows at full loudness, as a fraction of its size. */
const ORB_GROWTH = 0.18;

const useStyles = createStyles(a => {
  const c = a.tokens.color;
  const {radius, space} = a.tokens;
  const side = MIN_TOUCH_TARGET * ORB_TARGETS;
  return {
    frame: {alignItems: 'center', gap: space.s6},
    halo: {
      width: side * (1 + ORB_GROWTH * 2),
      height: side * (1 + ORB_GROWTH * 2),
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.accentMuted,
    },
    disc: {
      width: side,
      height: side,
      borderRadius: radius.full,
      backgroundColor: c.accent,
    },
    bars: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      height: space.s8,
    },
    bar: {
      width: space.s1,
      borderRadius: radius.full,
      backgroundColor: c.accent,
    },
  };
});

export function VoiceOrb({
  isMuted,
  label,
}: {
  isMuted: boolean;
  label: string;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useStyles();
  const motion = useMotion();
  const [step, setStep] = React.useState(0);
  const level = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    if (isMuted) {
      return undefined;
    }
    const timer = setInterval(
      () => setStep(current => (current + 1) % AMPLITUDES.length),
      AMPLITUDE_STEP_MS,
    );
    return () => clearInterval(timer);
  }, [isMuted]);
  const amplitude = isMuted ? 0 : AMPLITUDES[step]!;
  React.useEffect(() => {
    if (motion.reduced) {
      level.setValue(amplitude);
    } else {
      Animated.timing(level, {
        toValue: amplitude,
        duration: AMPLITUDE_STEP_MS,
        easing: motion.easing,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    }
  }, [amplitude, level, motion.reduced, motion.easing]);
  const discStyle = motion.reduced
    ? null
    : {
        transform: [
          {
            scale: level.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 1 + ORB_GROWTH],
            }),
          },
        ],
      };
  const haloStyle = motion.reduced
    ? {opacity: level.interpolate({inputRange: [0, 1], outputRange: [0.5, 1]})}
    : null;
  const barMax = a.tokens.space.s8;
  return (
    <View
      style={s.frame}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      testID="assistant-voice-orb">
      <Animated.View style={[s.halo, haloStyle]}>
        <Animated.View style={[s.disc, discStyle]} />
      </Animated.View>
      <View style={s.bars}>
        {Array.from({length: BAR_COUNT}, (_, index) => {
          const value =
            isMuted || motion.reduced
              ? 0.2
              : AMPLITUDES[(step + index * 3) % AMPLITUDES.length]!;
          return (
            <View
              key={index}
              style={[
                s.bar,
                {
                  height: Math.max(
                    a.tokens.space.s1,
                    Math.round(barMax * value),
                  ),
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

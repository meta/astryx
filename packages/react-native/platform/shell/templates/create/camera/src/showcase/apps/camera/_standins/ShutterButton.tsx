// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Showcase stand-in for the camera shutter (gap: no shutter / large circular capture button); not an Astryx component.
 *
 * A ring with a filled disc, `space.s12 + space.s6` across (72 pt in Neutral, past the touch floor on both platforms):
 * - `photo`: a light disc in the ring (`onDark`, the camera chrome being dark under MediaTheme);
 * - `video`: a red disc (`error`); `recording`: the disc shrinks to a red rounded square (the stop control);
 * - `countdown`: the photo look, pressed to cancel the timer.
 * The library Pressable (the shared press controller) decides activation, so a touch that slides off or is taken by a
 * gesture never fires. Press state: the disc shrinks (scale 0.9 over the theme's fast timing) and takes the theme's
 * pressed overlay; under Reduce Motion it does not scale and the disc → square change is a jump. No haptic here: the
 * capture itself plays the `commit` moment when the photo is taken (the app's call, a moment not a tap).
 */
import React from 'react';
import {Animated, View} from 'react-native';
import {
  Pressable,
  useMotion,
  usePressFeedback,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useAstryx} from '@astryxdesign/react-native';

export type ShutterKind = 'photo' | 'video' | 'recording' | 'countdown';

/** How far the disc shrinks while pressed (the system Camera's shutter press reads about this much). */
export const SHUTTER_PRESS_SCALE = 0.9;

export function shutterMetrics(space: {s1: number; s6: number; s12: number}) {
  const size = space.s12 + space.s6;
  const ring = space.s1;
  const gap = space.s1;
  return {size, ring, gap, disc: size - 2 * (ring + gap)};
}

const useShutterStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  const m = shutterMetrics(space);
  return {
    hit: {
      width: m.size,
      height: m.size,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ring: {
      width: m.size,
      height: m.size,
      borderRadius: radius.full,
      borderWidth: m.ring,
      borderColor: color.onDark,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disc: {
      width: m.disc,
      height: m.disc,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    stop: {
      width: m.disc / 2,
      height: m.disc / 2,
      borderRadius: radius.inner,
      overflow: 'hidden',
    },
  };
});

export interface ShutterButtonProps {
  kind: ShutterKind;
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
  testID?: string;
}

export function ShutterButton({
  kind,
  label,
  onPress,
  isDisabled = false,
  testID,
}: ShutterButtonProps): React.JSX.Element {
  const a = useAstryx();
  const s = useShutterStyles();
  const motion = useMotion();
  const feedback = usePressFeedback(a.tokens.radius.full);
  const [scale] = React.useState(() => new Animated.Value(1));
  const animateTo = React.useCallback(
    (toValue: number) => {
      if (motion.reduced || isDisabled) {
        return;
      }
      Animated.timing(scale, {
        toValue,
        duration: motion.fast,
        easing: motion.easing,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    },
    [motion, isDisabled, scale],
  );
  const fill =
    kind === 'video' || kind === 'recording'
      ? a.tokens.color.error
      : a.tokens.color.onDark;
  const isStop = kind === 'recording';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled: isDisabled}}
      disabled={isDisabled}
      onPress={onPress}
      onPressIn={() => animateTo(SHUTTER_PRESS_SCALE)}
      onPressOut={() => animateTo(1)}
      {...(feedback.androidRipple
        ? {android_ripple: {...feedback.androidRipple, borderless: true}}
        : null)}
      style={s.hit}>
      {state => (
        <View style={s.ring}>
          <Animated.View
            style={[
              isStop ? s.stop : s.disc,
              {backgroundColor: fill, transform: [{scale}]},
            ]}
            testID={
              testID ? `${testID}-${isStop ? 'stop' : 'disc'}` : undefined
            }>
            {feedback.overlay(state)}
          </Animated.View>
        </View>
      )}
    </Pressable>
  );
}

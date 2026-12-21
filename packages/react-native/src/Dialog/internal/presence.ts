// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Enter/exit presence for the animated B09 surfaces (BottomSheet, Drawer). Not exported.
 * `progress` runs 0 → 1 on open and 1 → 0 on close over the theme's medium duration and standard easing
 * (useMotion; 0 under Reduce Motion), with the native driver (transform and opacity only). `presented` stays true
 * until the exit finishes, so the surface can animate out before its window or layer goes away. With `curve` (a duration
 * and easing; BottomSheet passes its UIKit-style spring as a curve) the open and close use it instead of the theme's;
 * under Reduce Motion they are still immediate.
 */
import React from 'react';
import {Animated} from 'react-native';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';
import {useMotion} from '../../platform/useMotion';

export interface PresenceCurve {
  readonly duration: number;
  readonly easing: (t: number) => number;
}

/**
 * `onEntered`: called once an open has finished. `exitAtOnce`: a close skips its exit (BottomSheet's replaced sheet,
 * already faded out, leaves in the frame its replacer takes the scrim).
 */
export function usePresence(
  isOpen: boolean,
  options?: {
    curve?: PresenceCurve;
    onEntered?: () => void;
    exitAtOnce?: boolean;
  },
): {presented: boolean; progress: Animated.Value; reduced: boolean} {
  const motion = useMotion();
  const progress = React.useRef(new Animated.Value(0)).current;
  const [presented, setPresented] = React.useState(isOpen);
  const curve = options?.curve;
  const onEntered = React.useRef(options?.onEntered);
  onEntered.current = options?.onEntered;
  const exitAtOnce = options?.exitAtOnce === true;
  React.useEffect(
    () => {
      if (isOpen) {
        setPresented(true);
      }
      if (!isOpen && exitAtOnce) {
        progress.setValue(0);
        setPresented(false);
        return undefined;
      }
      const timed =
        curve && !motion.reduced
          ? curve
          : {duration: motion.duration, easing: motion.easing};
      const animation = Animated.timing(progress, {
        toValue: isOpen ? 1 : 0,
        duration: timed.duration,
        easing: timed.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
        isInteraction: false,
      });
      animation.start(({finished}) => {
        if (finished && !isOpen) {
          setPresented(false);
        }
        if (finished && isOpen) {
          onEntered.current?.();
        }
      });
      return () => animation.stop();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- a curve is a constant per caller; exitAtOnce is read when a close starts
    [isOpen, motion.duration, motion.easing, motion.reduced, progress],
  );
  return {presented: presented || isOpen, progress, reduced: motion.reduced};
}

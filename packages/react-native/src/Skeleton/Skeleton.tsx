// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Skeleton — a pulsing placeholder in the shape of content that is loading (core Skeleton).
 * @input width, height (dp; omitted fills the parent), radius (token step), index (stagger); id/isHidden
 * @output a `color.skeleton` block with a hairline edge whose fill pulses; static under Reduce Motion
 * @position in place of content of known size (avatars, lines of text, cards) while it loads
 * RN/system control: none fits — React Native has no placeholder view. A View drawn from tokens, pulsed with
 * `Animated` (native driver, opacity only).
 * Composition: none. Decorative: hidden from screen readers, because the region that owns it says it is loading.
 */
import React from 'react';
import {Animated, Easing} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useMotion} from '../platform/useMotion';
import {useAstryx} from '../theme/useAstryx';
import type {SkeletonCoreProps} from './Skeleton.contract';
import {SKELETON_OPACITY, useSkeletonStyles} from './Skeleton.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type SkeletonProps = SkeletonCoreProps & RNBaseProps;

export function Skeleton({
  width,
  height,
  radius = '3',
  index = 0,
  ...base
}: SkeletonProps): React.JSX.Element {
  useInspectable('Skeleton', base);
  const s = useSkeletonStyles();
  const {reduced} = useMotion();
  // Timing from the theme's motion tokens (Skeleton.styles.ts header): first pulse after medium + fast × index.
  const {medium, fast, slow} = useAstryx().tokens.motion;
  const level = React.useRef(new Animated.Value(SKELETON_OPACITY.rest)).current;
  const delay = medium + fast * Math.max(0, index);
  React.useEffect(() => {
    level.setValue(reduced ? SKELETON_OPACITY.still : SKELETON_OPACITY.rest);
    if (reduced) {
      return undefined;
    }
    const half = slow / 2;
    const ease = Easing.inOut(Easing.quad);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(level, {
          toValue: SKELETON_OPACITY.peak,
          duration: half,
          easing: ease,
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(level, {
          toValue: SKELETON_OPACITY.rest,
          duration: half,
          easing: ease,
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    );
    const start = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [delay, level, reduced, slow]);
  // Omitted sides fill the parent (core default '100%'); a number is density-independent pixels.
  const size = {
    ...(width !== undefined ? {width} : null),
    ...(height !== undefined ? {height} : null),
  };
  const baseProps = baseTargetProps(base);
  return (
    <Animated.View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...baseProps}
      style={[
        s.root,
        s.fill,
        s.radius[radius],
        size,
        {opacity: level},
        baseProps.style,
      ]}
    />
  );
}

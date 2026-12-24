// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/AppHeader/internal/edge.tsx
 * @input The header (children), the scroll edge's look, the screen's scroll view (its chrome scroll `nativeID`) and
 *   offset, whether the header lies over the screen, the bar's height
 * @output The header inside the platform's ScrollEdgeView (the scroll view's top edge effect, soft or hard,
 *   following the header's parts: UIScrollEdgeElementContainerInteraction), or, without one, a drawn band behind the
 *   bar: `backgroundBody` (hard) or `backgroundBody` at 0.82 (soft), fading in over the first 12 pt of scroll (native
 *   driver). The drawn band is an approximation: no blur, a straight edge.
 * @position AppHeader's (and the floating variant's) scroll edge (library addition)
 */
import React from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import {translucentFill} from '../../platform/capabilities/MaterialSurface.styles';
import {useScrollEdge} from '../../platform/capabilities/glassEngine';
import {useAstryx} from '../../theme/useAstryx';
import {SOFT_EDGE_ALPHA} from '../AppHeader.styles';

/** The offset over which the drawn band fades in (pt). */
export const DRAWN_EDGE_FADE = 12;

export function HeaderScrollEdge({
  effect,
  scrollViewNativeID,
  scrollY,
  isScreen,
  height,
  bandHeight,
  children,
}: {
  effect: 'soft' | 'hard';
  scrollViewNativeID: string;
  scrollY: Animated.Value;
  isScreen: boolean;
  height: number;
  bandHeight?: number;
  children: React.ReactNode;
}): React.JSX.Element {
  // The wrapper spans the whole header (so its parts stay inside it for touches); over a screen it lies over the top.
  const frame = [isScreen ? styles.screen : null, {height}];
  const a = useAstryx();
  const ScrollEdge = useScrollEdge();
  if (ScrollEdge !== null) {
    return (
      <ScrollEdge
        edge="top"
        effect={effect}
        scrollViewNativeID={scrollViewNativeID}
        pointerEvents="box-none"
        style={frame}>
        {children}
      </ScrollEdge>
    );
  }
  const body = a.tokens.color.backgroundBody;
  const band =
    effect === 'hard' ? body : translucentFill(body, SOFT_EDGE_ALPHA);
  return (
    <View pointerEvents="box-none" style={frame}>
      <Animated.View
        pointerEvents="none"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.band,
          {height: bandHeight ?? height},
          {
            backgroundColor: band,
            opacity: scrollY.interpolate({
              inputRange: [0, DRAWN_EDGE_FADE],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {position: 'absolute', top: 0, left: 0, right: 0},
  band: {position: 'absolute', top: 0, left: 0, right: 0},
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

// BottomAccessory styles (LIBRARY ADDITION). iOS 26's tab accessory: expanded, a 48 pt glass
// capsule spanning the bar's width, `space.s2` above it; inline (beside the minimized bar), a 44 pt capsule taking the
// room between the bar's circles. Content sits `space.s3` in. Android: a 56 dp `backgroundSurface` card (Material 3,
// `radius.container`) above the navigation bar; the tab bar places it the theme's `s4` space from the screen edges
// (16 dp in most themes; 24 dp in Matcha and Y2K), as iOS's accessory line does.
// These heights are minimums: content laid out taller (large text sizes) grows the surface to its own height, as
// Material 3's text-resizing guidance asks of containers, so nothing is clipped. The bars around it measure it.
import React from 'react';
import type {LayoutChangeEvent, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';

export const ACCESSORY_EXPANDED_HEIGHT = 48;
export const ACCESSORY_INLINE_HEIGHT = 44;
export const M3_ACCESSORY_HEIGHT = 56;

export const useBottomAccessoryStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space.s3,
      gap: space.s2,
    } satisfies ViewStyle,
    expanded: {
      alignSelf: 'stretch',
      minHeight: ACCESSORY_EXPANDED_HEIGHT,
    } satisfies ViewStyle,
    inline: {flex: 1, minHeight: ACCESSORY_INLINE_HEIGHT} satisfies ViewStyle,
    m3: {
      alignSelf: 'stretch',
      minHeight: M3_ACCESSORY_HEIGHT,
      borderRadius: radius.container,
      backgroundColor: c.backgroundSurface,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    } satisfies ViewStyle,
    press: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    } satisfies ViewStyle,
    content: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
    } satisfies ViewStyle,
  };
});

/**
 * The drawn surface's corner as it grows (BottomAccessory and the drawn tabs' accessory, iOS): `'capsule'` while the
 * surface keeps its default height; past it, a fixed radius of half that height, so a surface taller than its default
 * (content laid out at large text sizes) reads as the same surface with more room. A capsule at that height would round
 * its whole short side into a semicircle. The default size keeps `'capsule'` itself, so its paint does not change.
 */
/** Taller than this past the minimum height counts as grown (sub-point layout rounding does not). */
const GROWN_TOLERANCE = 0.5;

export function useGrowingAccessoryCorner(minHeight: number): {
  cornerRadius: number | 'capsule';
  onLayout: (event: LayoutChangeEvent) => void;
} {
  const [isGrown, setIsGrown] = React.useState(false);
  const measure = React.useCallback(
    (event: LayoutChangeEvent) => {
      const next =
        event.nativeEvent.layout.height > minHeight + GROWN_TOLERANCE;
      setIsGrown(previous => (previous === next ? previous : next));
    },
    [minHeight],
  );
  return {
    cornerRadius: isGrown ? minHeight / 2 : 'capsule',
    onLayout: measure,
  };
}

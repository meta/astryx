// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The drawn accessory surface's corner as it grows (BottomAccessory, the drawn tabs' accessory).
 * @input the surface's minimum height (its default height)
 * @output `'capsule'` while the surface keeps its default height; past it, a fixed radius of half that height
 * @position the iOS glass capsule (expanded 48 pt, inline 44 pt)
 * A surface taller than its default (content laid out at large text sizes) keeps the default capsule's corner radius, so
 * it reads as the same surface with more room. A capsule at that height would round its whole short side into a
 * semicircle. The default size keeps `'capsule'` itself, so its paint does not change.
 */
import React from 'react';
import type {LayoutChangeEvent} from 'react-native';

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

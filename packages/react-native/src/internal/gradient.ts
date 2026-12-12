// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/gradient.ts
 * @input Colour stops and an angle
 * @output A view style: a solid first colour under a linear gradient through every stop
 * @position The library's one gradient primitive (React Native has no gradient view): React Native 0.88's
 *   `backgroundImage` linear-gradient style, registered for views under that name (New Architecture), no dependency.
 *   A renderer without gradients draws the solid first colour. PlaceholderArt (wave 1) and AvatarRing (gap wave 3) draw
 *   through it. Never exported from the package root.
 */
import type {ColorValue, ViewStyle} from 'react-native';

/** A solid first colour under a linear gradient through `stops` (two or more), at `angle` degrees (CSS: 0 points up). */
export function linearGradientFill(
  stops: readonly ColorValue[],
  angle: number,
): ViewStyle {
  return {
    backgroundColor: stops[0],
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: `${angle}deg`,
        colorStops: stops.map(color => ({color})),
      },
    ],
  };
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/gradient.ts
 * @input Colour stops and an angle
 * @output A view style: a solid first colour under a linear gradient through every stop
 * @position The library's one gradient primitive (React Native has no gradient view): React Native 0.88's
 *   `backgroundImage` linear-gradient style, registered for views under that name (New Architecture), no dependency.
 *   A renderer without gradients draws the solid first colour. The placeholder art of the component examples draws
 *   through it. Every stop carries its position (evenly spaced, where CSS would place a stop without one): Android reads
 *   a stop with no position as a null length and logs a warning for it each time the gradient is applied to a view.
 *   Never exported from the package root.
 */
import type {ColorValue, ViewStyle} from 'react-native';

/**
 * The position CSS gives stop `index` of `count` stops that state none: evenly spaced from 0% to 100% (one stop: 0%),
 * as the percentage string React Native's gradient style takes.
 */
function evenStopPosition(index: number, count: number): string {
  if (count <= 1) {
    return '0%';
  }
  return `${Number(((index * 100) / (count - 1)).toFixed(4))}%`;
}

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
        colorStops: stops.map((color, index) => ({
          color,
          positions: [evenStopPosition(index, stops.length)],
        })),
      },
    ],
  };
}

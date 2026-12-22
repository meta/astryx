// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ColorValue, ViewStyle} from 'react-native';

/**
 * Where stop `index` of `count` sits: spread evenly from 0% to 100%, the places CSS gives stops without one. Every stop
 * names its place, because React Native sends a stop without one to Android as a null position, which Android logs as
 * an unsupported radius value once per stop on every view it draws.
 */
export function evenStopPositions(
  index: number,
  count: number,
): [`${number}%`] {
  return [count > 1 ? `${(index / (count - 1)) * 100}%` : '0%'];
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
          positions: evenStopPositions(index, stops.length),
        })),
      },
    ],
  };
}

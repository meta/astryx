// Copyright (c) Meta Platforms, Inc. and affiliates.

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

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Motion (rn-library.md section 3.4; proposal B §5.8): the theme's medium duration, its fast duration (core
 * `--duration-fast`: state feedback such as the press shrink) and its standard easing; under Reduce Motion both
 * durations are 0 and `reduced` tells the caller to cross-fade or not animate.
 */
import {useMemo} from 'react';
import {Easing} from 'react-native';
import {useAstryx} from '../theme/useAstryx';

export interface Motion {
  duration: number;
  fast: number;
  easing: (t: number) => number;
  reduced: boolean;
}

export function useMotion(): Motion {
  const {tokens, isReduceMotion} = useAstryx();
  const [x1, y1, x2, y2] = tokens.motion.easeStandard;
  const {medium, fast} = tokens.motion;
  return useMemo(
    () => ({
      duration: isReduceMotion ? 0 : medium,
      fast: isReduceMotion ? 0 : fast,
      easing: Easing.bezier(x1, y1, x2, y2),
      reduced: isReduceMotion,
    }),
    [isReduceMotion, medium, fast, x1, y1, x2, y2],
  );
}

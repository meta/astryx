// Copyright (c) Meta Platforms, Inc. and affiliates.

// RadioIndicator styles (rn-library.md section 4; proposal B §2.2). Core metrics (RadioIndicator.tsx at the pinned
// checkout): circle 20/24 px, inner dot 8/10 px, both fully rounded with `radius.full`; colours shared with the
// checkbox (CheckboxIndicator.styles.ts `indicatorPaint`).
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {Astryx} from '../theme/useAstryx';
import {
  INDICATOR_BOX_DP,
  indicatorPaint,
  indicatorStroke,
  type IndicatorPaintState,
  type IndicatorSize,
} from './CheckboxIndicator.styles';

/** Core `dotSizeStyles`. */
const DOT_DP: Readonly<Record<IndicatorSize, number>> = {sm: 8, md: 10};

const square = (a: Astryx, px: number): ViewStyle => ({
  width: a.scaled(px),
  height: a.scaled(px),
});

export const useRadioIndicatorStyles = createStyles(a => {
  const paint = indicatorPaint(a);
  return {
    circle: {
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      borderWidth: indicatorStroke(a),
      borderRadius: a.tokens.radius.full,
    },
    size: {
      sm: square(a, INDICATOR_BOX_DP.sm),
      md: square(a, INDICATOR_BOX_DP.md),
    },
    paint: {
      unchecked: paint.unchecked.chrome,
      checked: paint.checked.chrome,
      disabledUnchecked: paint.disabledUnchecked.chrome,
      disabledChecked: paint.disabledChecked.chrome,
    } satisfies Record<IndicatorPaintState, ViewStyle>,
    dot: {
      sm: {...square(a, DOT_DP.sm), borderRadius: a.tokens.radius.full},
      md: {...square(a, DOT_DP.md), borderRadius: a.tokens.radius.full},
    },
    ink: {
      unchecked: {color: paint.unchecked.ink},
      checked: {color: paint.checked.ink},
      disabledUnchecked: {color: paint.disabledUnchecked.ink},
      disabledChecked: {color: paint.disabledChecked.ink},
    } satisfies Record<IndicatorPaintState, TextStyle>,
  };
});

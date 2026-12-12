// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Indicator/internal/indicator.tsx
 * @input An indicator's size, state and disabled flag
 * @output The decorative accessibility props every indicator sets, and `indicatorHitSlop` for owners
 * @position Shared by CheckIndicator, CheckboxIndicator and RadioIndicator. Indicators are pictures of a state:
 *   the owning control (CheckboxInput, RadioList, a menu row) keeps the role, name, state and the press target.
 */
import type {Insets} from 'react-native';
import {hitSlopFor} from '../../platform/hitTarget';
import type {Astryx} from '../../theme/useAstryx';
import {
  INDICATOR_BOX_DP,
  type IndicatorSize,
} from '../CheckboxIndicator.styles';

/** Hidden from VoiceOver and TalkBack: core renders every indicator `aria-hidden`; the owner names the control. */
export const DECORATIVE = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/**
 * The padding an owner gives a press target that is only the drawn box (no label row around it), so it reaches
 * MIN_TOUCH_TARGET at the current text size. An owner whose row already meets the floor needs none.
 */
export function indicatorHitSlop(
  a: Astryx,
  size: IndicatorSize,
): Insets | undefined {
  const side = a.scaled(INDICATOR_BOX_DP[size]);
  return hitSlopFor(side, side);
}

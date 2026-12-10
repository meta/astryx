// Copyright (c) Meta Platforms, Inc. and affiliates.

// Page dots styles (Carousel's page indicator; also the deprecated PageDots's) (rn-library.md section 4; proposal B §2.2). Core Pagination's dots: `space.s2` circles in
// `color.border`, the current one in `color.accent`, `space.s1` apart; the current dot is drawn long (`space.s5`,
// a pill in `radius.full`), sm uses `space.s1_5` dots and a `space.s4` pill. Disabled: `color.iconDisabled` (no
// opacity). The numeric readout is a `color.backgroundMuted` pill with `color.textSecondary` supporting words. An
// interactive row is at least MIN_TOUCH_TARGET tall. The long dot grows over `motion.fast` (none under Reduce Motion).
import type {TextStyle, ViewStyle} from 'react-native';
import {MIN_TOUCH_TARGET} from '../../platform/constants';
import {createStyles} from '../../styles/createStyles';
import {textStyle} from '../../theme/typography';
import type {Astryx} from '../../theme/useAstryx';
import type {PageDotsCoreProps} from '../../Pager/PageDots.contract';

type DotsSize = NonNullable<PageDotsCoreProps['size']>;

/** Resting and current widths of one dot, in dp. */
export function dotWidths(
  a: Astryx,
  size: DotsSize,
): {rest: number; current: number} {
  const {space} = a.tokens;
  return size === 'sm'
    ? {rest: space.s1_5, current: space.s4}
    : {rest: space.s2, current: space.s5};
}

export const dotGrowDuration = (a: Astryx): number =>
  a.isReduceMotion ? 0 : a.tokens.motion.fast;

export const usePageDotsStyles = createStyles(a => {
  const {color: c, space, radius} = a.tokens;
  return {
    root: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
    },
    interactive: {minHeight: MIN_TOUCH_TARGET, paddingHorizontal: space.s2},
    row: {
      sm: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
      md: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
    } satisfies Record<DotsSize, ViewStyle>,
    dot: {
      sm: {height: space.s1_5, borderRadius: radius.full},
      md: {height: space.s2, borderRadius: radius.full},
    } satisfies Record<DotsSize, ViewStyle>,
    rest: {backgroundColor: c.border},
    current: {backgroundColor: c.accent},
    disabled: {backgroundColor: c.iconDisabled},
    readout: {
      backgroundColor: c.backgroundMuted,
      borderRadius: radius.full,
      paddingHorizontal: space.s2,
      paddingVertical: space.s0_5,
    },
    readoutWords: {
      sm: {...textStyle(a, 'supporting'), color: c.textSecondary},
      md: {...textStyle(a, 'label'), color: c.textSecondary},
    } satisfies Record<DotsSize, TextStyle>,
    readoutDisabled: {color: c.textDisabled},
    focusRing: {
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
      outlineStyle: 'solid',
    },
  };
});

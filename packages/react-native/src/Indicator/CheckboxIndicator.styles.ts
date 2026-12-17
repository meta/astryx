// Copyright (c) Meta Platforms, Inc. and affiliates.

// Indicator styles (rn-library.md section 4; proposal B §2.2). The checkbox box and the colour table the three
// indicators share. Metrics are core's (CheckboxIndicator.tsx / RadioIndicator.tsx at the pinned checkout): box
// 20/24 px, indeterminate bar 10×2/12×2 px, drawn at `a.scaled()` so the box grows with the text it sits beside.
// Core dims a disabled indicator with 50 % opacity; here disabled is drawn with its own token colours instead.
import type {TextStyle, ViewStyle} from 'react-native';
import type {IconProps} from '../Icon/Icon';
import {createStyles} from '../styles/createStyles';
import type {ColorValue} from '../theme/generated/Tokens';
import type {Astryx} from '../theme/useAstryx';
import {controlBoundary} from '../theme/contrast';

export type IndicatorSize = 'sm' | 'md';
/** Core box/circle side (CheckboxIndicator `boxSizeStyles`, RadioIndicator `circleSizeStyles`). */
export const INDICATOR_BOX_DP: Readonly<Record<IndicatorSize, number>> = {
  sm: 20,
  md: 24,
};
/** Core indeterminate bar (`indeterminateSizeStyles`). */
const DASH_DP: Readonly<
  Record<IndicatorSize, {width: number; height: number}>
> = {sm: {width: 10, height: 2}, md: {width: 12, height: 2}};
/** Core's check is a 12/14 px stroke; the theme's `check` glyph is drawn at the nearest Icon size (12/16 px). */
export const CHECKBOX_MARK_ICON: Readonly<
  Record<IndicatorSize, NonNullable<IconProps['size']>>
> = {sm: 'xsm', md: 'sm'};

/**
 * The outline of the box and the circle: the theme's border width, never under 1 pt. A theme with hairline borders (iOS
 * Default, 0.33 pt) keeps a visible stroke on its controls, as iOS draws them; other themes' 1 pt is unchanged.
 */
const INDICATOR_MIN_STROKE = 1;
export const indicatorStroke = (a: Astryx): number =>
  Math.max(a.tokens.size.borderWidth, INDICATOR_MIN_STROKE);

export type IndicatorPaintState =
  'unchecked' | 'checked' | 'disabledUnchecked' | 'disabledChecked';
export interface IndicatorPaint {
  readonly chrome: ViewStyle;
  /** Foreground: the mark, and the colour an inherit-shade Spinner in `children` reads. */
  readonly ink: ColorValue;
}

/** core: unchecked = emphasized border on the surface, accent ink; checked = accent fill, on-accent ink; disabled = plain
 *  `color.border` in both states (core `disabled`), the fill and ink muted by token instead of core's opacity. */
export function indicatorPaint(
  a: Astryx,
): Record<IndicatorPaintState, IndicatorPaint> {
  const c = a.tokens.color;
  return {
    // Dark: the outline is mixed up to 3:1 over the surface (theme/contrast `boundaryColor`, visual audit VA-27).
    unchecked: {
      chrome: {
        borderColor: controlBoundary(a, 'choiceOutline'),
        backgroundColor: c.backgroundSurface,
      },
      ink: c.accent,
    },
    checked: {
      chrome: {borderColor: c.accent, backgroundColor: c.accent},
      ink: c.onAccent,
    },
    disabledUnchecked: {
      chrome: {borderColor: c.border, backgroundColor: c.backgroundMuted},
      ink: c.iconDisabled,
    },
    disabledChecked: {
      chrome: {borderColor: c.border, backgroundColor: c.iconDisabled},
      ink: c.backgroundSurface,
    },
  };
}

export function paintState(
  isChecked: boolean,
  isDisabled: boolean,
): IndicatorPaintState {
  if (isDisabled) {
    return isChecked ? 'disabledChecked' : 'disabledUnchecked';
  }
  return isChecked ? 'checked' : 'unchecked';
}

const side = (a: Astryx, size: IndicatorSize): ViewStyle => ({
  width: a.scaled(INDICATOR_BOX_DP[size]),
  height: a.scaled(INDICATOR_BOX_DP[size]),
});

export const useCheckboxIndicatorStyles = createStyles(a => {
  const paint = indicatorPaint(a);
  return {
    box: {
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      borderWidth: indicatorStroke(a),
      borderRadius: a.tokens.radius.inner,
    },
    size: {sm: side(a, 'sm'), md: side(a, 'md')},
    paint: {
      unchecked: paint.unchecked.chrome,
      checked: paint.checked.chrome,
      disabledUnchecked: paint.disabledUnchecked.chrome,
      disabledChecked: paint.disabledChecked.chrome,
    } satisfies Record<IndicatorPaintState, ViewStyle>,
    dash: {
      sm: {
        width: a.scaled(DASH_DP.sm.width),
        height: a.scaled(DASH_DP.sm.height),
        borderRadius: a.tokens.radius.full,
      },
      md: {
        width: a.scaled(DASH_DP.md.width),
        height: a.scaled(DASH_DP.md.height),
        borderRadius: a.tokens.radius.full,
      },
    },
    /** Used only for its `color`, read by the mark and by an inherit-shade child. */
    ink: {
      unchecked: {color: paint.unchecked.ink},
      checked: {color: paint.checked.ink},
      disabledUnchecked: {color: paint.disabledUnchecked.ink},
      disabledChecked: {color: paint.disabledChecked.ink},
    } satisfies Record<IndicatorPaintState, TextStyle>,
  };
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

// ProgressBar styles (rn-library.md section 4; proposal B §2.2). The only ProgressBar file with visual values.
// Metrics and colours follow core ProgressBar's stylex: an 8 dp (TRACK_HEIGHT) fully rounded track in
// `color.backgroundMuted`; the fill in the variant's semantic colour (`neutral` and a disabled bar: `textDisabled`);
// marks are `space.s0_5` wide ticks the height of the track, their labels supporting-size secondary words under it. Mark colours: inside the fill the variant's on-colour
// (`neutral`: `textPrimary`, a disabled fill: `textSecondary`), out on the bare track `textPrimary` (`textSecondary`
// on a disabled bar). The label is body size in medium weight, the value body size in normal weight and
// `textSecondary`; disabled words are `textDisabled`. The indeterminate segment is INDETERMINATE_SHARE of the track.
// The label may shrink to the row (minWidth 0) beside the value; at large text sizes (useStackAtLargeText, text scale
// 1.6 and up, as Switch and FormLayout) the value moves under the label, so the label has the row's whole width and
// breaks between words.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';
import type {ProgressBarCoreProps} from './ProgressBar.contract';

export type ProgressBarVariant = NonNullable<ProgressBarCoreProps['variant']>;

/** Track height in dp: core ProgressBar `styles.track` height `8px` (a literal, not a token). */
export const TRACK_HEIGHT = 8;
/** Share of the track the indeterminate segment covers while it slides. */
export const INDETERMINATE_SHARE = 0.4;
/** The lowest opacity of the reduced-motion pulse (an animation value, not a disabled treatment). */
export const PULSE_LOW = 0.4;

export const useProgressBarStyles = createStyles(a => {
  const c = a.tokens.color;
  const paint: Record<ProgressBarVariant, {fill: ColorValue; on: ColorValue}> =
    {
      accent: {fill: c.accent, on: c.onAccent},
      success: {fill: c.success, on: c.onSuccess},
      warning: {fill: c.warning, on: c.onWarning},
      error: {fill: c.error, on: c.onError},
      neutral: {fill: c.textDisabled, on: c.textPrimary},
    };
  return {
    root: {alignSelf: 'stretch', gap: a.tokens.space.s1},
    labelRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: a.tokens.space.s2,
    },
    /** Large text: the label on top across the row, the value under it at the start edge. */
    labelRowStacked: {
      flexDirection: 'column',
      alignItems: 'stretch',
      gap: a.tokens.space.s0_5,
    },
    label: {
      ...textStyle(a, 'body'),
      ...fontWeights(a).body.medium,
      flexShrink: 1,
      flexGrow: 1,
      minWidth: 0,
    },
    valueStacked: {alignSelf: 'flex-start'},
    value: {
      ...textStyle(a, 'body'),
      ...fontWeights(a).body.normal,
      color: c.textSecondary,
      fontVariant: ['tabular-nums'],
    } satisfies TextStyle,
    disabledWords: {color: c.textDisabled},
    track: {
      height: TRACK_HEIGHT,
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.backgroundMuted,
      overflow: 'hidden',
      justifyContent: 'center',
    },
    fillBase: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      borderRadius: a.tokens.radius.full,
    },
    segment: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      width: `${INDETERMINATE_SHARE * 100}%`,
      borderRadius: a.tokens.radius.full,
    },
    full: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      borderRadius: a.tokens.radius.full,
    },
    fill: Object.fromEntries(
      Object.entries(paint).map(([name, value]) => [
        name,
        {backgroundColor: value.fill},
      ]),
    ) as Record<ProgressBarVariant, ViewStyle>,
    disabledFill: {backgroundColor: c.textDisabled},
    mark: {position: 'absolute', top: 0, bottom: 0, width: a.tokens.space.s0_5},
    markOnFill: Object.fromEntries(
      Object.entries(paint).map(([name, value]) => [
        name,
        {backgroundColor: value.on},
      ]),
    ) as Record<ProgressBarVariant, ViewStyle>,
    markOnTrack: {backgroundColor: c.textPrimary},
    markOnDisabledTrack: {backgroundColor: c.textSecondary},
    markOnDisabledFill: {backgroundColor: c.textSecondary},
    /** The marks' labels under the track: one supporting-size line per row (the height is set per row count). */
    markLabels: {alignSelf: 'stretch'},
    markLabel: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      position: 'absolute',
      top: 0,
    },
    /** A label waits, invisible, until its width is known (it is placed from that width). */
    markLabelMeasuring: {opacity: 0},
  };
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Slider styles (rn-library.md section 4; proposal B §2.2). A token-drawn track: the neutral track colour with the
// accent fill up to the thumb, a round accent thumb with no border or shadow (core `thumb`), tick marks 2 × 8 px across
// the track (filled marks take the fill colour, as core), mark labels in the supporting style, the value as core's
// `textValue` (label size, primary ink). Core's metrics are px literals, kept as the named constants below. The touch
// area is the platform floor across the track; the drag starts past core's 10 px.
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {scaledLineHeight, textStyle} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';

/** Core: a drag claims the thumb past 10 px in any direction. */
export const SLIDER_DRAG_SLOP = 10;
/** Pressable's long-press time, so a disabled slider's reason opens on the same hold as other controls. */
export const SLIDER_LONG_PRESS_MS = 500;

/** Core `thumb` / `valueAnchor`: a 20 px thumb. */
export const SLIDER_THUMB_DP = 20;
/** Core `trackHorizontal` / `trackVertical` (and the fill clip): a 4 px track. */
export const SLIDER_TRACK_DP = 4;
/** Core `markHorizontal` / `markVertical`: a tick 2 px along the track and 8 px across it. */
export const SLIDER_MARK_DP = {along: 2, across: 8} as const;
/** Core `trackContainerVertical`: a vertical slider is 160 px tall. */
export const SLIDER_VERTICAL_LENGTH_DP = 160;

/** The value bubble's lane (dp): wide enough for any formatted value on one line; the bubble itself sizes to its words. */
export const BUBBLE_LANE_DP = 240;

/** Metrics the gesture math needs (dp): thumb diameter, how far from the thumb a touch still grabs it, mark extent along the track. */
export function sliderMetrics(_a: Astryx): {
  thumb: number;
  grab: number;
  mark: number;
} {
  return {
    thumb: SLIDER_THUMB_DP,
    grab: MIN_TOUCH_TARGET / 2,
    mark: SLIDER_MARK_DP.along,
  };
}

export const useSliderStyles = createStyles(a => {
  const c = a.tokens.color;
  const thumb = SLIDER_THUMB_DP;
  const track = SLIDER_TRACK_DP;
  const mark = SLIDER_MARK_DP;
  const supporting = textStyle(a, 'supporting');
  return {
    area: {justifyContent: 'center', paddingHorizontal: thumb / 2},
    areaHorizontal: {minHeight: MIN_TOUCH_TARGET, alignSelf: 'stretch'},
    areaVertical: {
      minWidth: MIN_TOUCH_TARGET,
      height: SLIDER_VERTICAL_LENGTH_DP,
      alignSelf: 'flex-start',
      alignItems: 'center',
      paddingHorizontal: 0,
      paddingVertical: thumb / 2,
    },
    track: {borderRadius: a.tokens.radius.full, backgroundColor: c.track},
    trackHorizontal: {height: track, alignSelf: 'stretch'},
    trackVertical: {width: track, flexGrow: 1},
    fill: {
      position: 'absolute',
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.accent,
    },
    fillHorizontal: {top: 0, bottom: 0, start: 0},
    fillVertical: {start: 0, end: 0, bottom: 0},
    fillDisabled: {backgroundColor: c.iconDisabled},
    thumb: {
      position: 'absolute',
      width: thumb,
      height: thumb,
      borderRadius: a.tokens.radius.full,
      alignItems: 'center',
      backgroundColor: c.accent,
    },
    thumbDisabled: {backgroundColor: c.backgroundMuted},
    thumbOffsetCross: {top: (track - thumb) / 2},
    thumbOffsetCrossVertical: {left: (track - thumb) / 2},
    /** A range thumb's own touch and screen-reader box, the platform floor across the track. */
    targetHorizontal: {
      position: 'absolute',
      height: MIN_TOUCH_TARGET,
      top: (track - MIN_TOUCH_TARGET) / 2,
    },
    targetVertical: {
      position: 'absolute',
      width: MIN_TOUCH_TARGET,
      left: (track - MIN_TOUCH_TARGET) / 2,
    },
    mark: {
      position: 'absolute',
      borderRadius: a.tokens.radius.full,
      backgroundColor: c.track,
    },
    /** The tick's box per orientation (core `markHorizontal` / `markVertical`), centred across the track. */
    markCross: {
      width: mark.along,
      height: mark.across,
      top: (track - mark.across) / 2,
    },
    markCrossVertical: {
      width: mark.across,
      height: mark.along,
      left: (track - mark.across) / 2,
    },
    markFilled: {backgroundColor: c.accent},
    markFilledDisabled: {backgroundColor: c.iconDisabled},
    markLabels: {
      minHeight: scaledLineHeight(a, 'supporting'),
      marginHorizontal: thumb / 2,
    },
    /** At its own width on one line (core `nowrap`); Slider centres it on its tick once measured. */
    markLabel: {position: 'absolute', alignItems: 'center'},
    /** Before the first layout the label's width is unknown: kept invisible so it never shows off-centre. */
    markLabelMeasuring: {opacity: 0},
    markLabelWords: {
      ...supporting,
      color: c.textSecondary,
      textAlign: 'center',
    },
    value: {...textStyle(a, 'label'), color: c.textPrimary},
    valueDisabled: {color: c.textDisabled},
    // The bubble's lane: an absolute box centred on the thumb and wider than any value, so the bubble sizes to its words.
    // Without it the bubble's width is bounded by the 20 px thumb (its containing block) and "42" wraps onto two lines.
    bubbleLane: {
      position: 'absolute',
      bottom: thumb + a.tokens.space.s1,
      width: BUBBLE_LANE_DP,
      left: (thumb - BUBBLE_LANE_DP) / 2,
      alignItems: 'center',
    },
    bubble: {
      paddingHorizontal: a.tokens.space.s1_5,
      paddingVertical: a.tokens.space.s0_5,
      borderRadius: a.tokens.radius.inner,
      backgroundColor: c.backgroundInverted,
      ...shadowStyle(a.tokens.shadow.med),
    },
    // The inverted surface: light words on it in light mode, dark words in dark mode (as B04's tooltip surface).
    bubbleWords: {
      ...supporting,
      color: a.mode === 'dark' ? c.onLight : c.onDark,
      fontVariant: ['tabular-nums'],
    },
    // The platform's slider (iOS UISlider): across the control's width, its height its own.
    nativeTrack: {alignSelf: 'stretch'},
  };
});

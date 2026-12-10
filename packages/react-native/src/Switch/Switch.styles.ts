// Copyright (c) Meta Platforms, Inc. and affiliates.

// Switch styles (rn-library.md section 4; proposal B §2.2). The system switch is tinted from tokens: the accent track
// when on, the theme's `color.backgroundGray` when off (core Switch `trackOff`; `color.track` is the same grey-blue in
// every generated theme, which read as a leak in Matcha and Chocolate), the `color.backgroundSurface` thumb (core
// `thumbOn`/`thumbOff`); disabled uses the muted pair (core dims with opacity; the platform control also dims itself,
// which the library does not add to). The row is floor-tall so the whole row is a touch target; the gap between label
// and switch is core's `space.s2` at both sizes. The label block is the field family's.
// At large text sizes (useStackAtLargeText) the switch moves under the label so the label has the row's whole width and
// breaks between words, not inside one (round-2 review: "Notificati / ons" beside the switch).
// Token track (round T1; the default since the drawn-defaults round): core draws the track and thumb with
// `--radius-full`, and so does the library, at core's literal px boxes (SWITCH_TRACK_DP, SWITCH_THUMB_DP): track sm
// 32 × 20 inset 2, md 40 × 24 inset 4; thumb off/on sm 14/16, md 16/20 (core `thumbOffSizeStyles` /
// `thumbOnSizeStyles`). The system switch draws only under a native opt-in (Switch.shared.tsx) and only where
// `radius.full` is a pill at the track's height: Y2K (0) asks for a square switch, which the system control cannot draw.
// The colour leaves are `backgroundColor` (the token track paints them; the system switch takes them as tints).
import type {Astryx} from '../theme/useAstryx';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {controlBoundary} from '../theme/contrast';

/** Core `trackSizeStyles` (px literals, not tokens): the track box and its padding (the thumb's inset). */
export const SWITCH_TRACK_DP = {
  sm: {width: 32, height: 20, inset: 2},
  md: {width: 40, height: 24, inset: 4},
} as const;
/** Core `thumbOffSizeStyles` / `thumbOnSizeStyles` (px literals): the thumb grows when on. */
export const SWITCH_THUMB_DP = {
  sm: {off: 14, on: 16},
  md: {off: 16, on: 20},
} as const;

/** The token track's height for a size (core's track box height). */
export function switchTrackHeight(
  _a: Pick<Astryx, 'tokens'>,
  size: 'sm' | 'md',
): number {
  return SWITCH_TRACK_DP[size].height;
}

/** The distance the drawn thumb's start edge moves between off and on (the track's inner width less the on thumb). */
export function switchThumbTravel(size: 'sm' | 'md'): number {
  const track = SWITCH_TRACK_DP[size];
  return track.width - 2 * track.inset - SWITCH_THUMB_DP[size].on;
}

/**
 * The drawn thumb's transform at rest, left to right (the caller mirrors translateX in right-to-left layouts). The thumb
 * is always laid out at the track's start in its on-state box, so a toggle changes no layout: off it is scaled to core's
 * off size about its centre and shifted back so its start edge meets the inset; on it is full size at the far end.
 */
export function switchThumbRest(
  size: 'sm' | 'md',
  isOn: boolean,
): {translateX: number; scale: number} {
  const {on, off} = SWITCH_THUMB_DP[size];
  return isOn
    ? {translateX: switchThumbTravel(size), scale: 1}
    : {translateX: -(on - off) / 2, scale: off / on};
}

/** True when the theme's full radius draws a pill at the track's height: the system switch (when asked for) keeps its shape. */
export function switchKeepsSystemControl(
  a: Pick<Astryx, 'tokens'>,
  size: 'sm' | 'md',
): boolean {
  return a.tokens.radius.full * 2 >= switchTrackHeight(a, size);
}

export const useSwitchStyles = createStyles(a => {
  const c = a.tokens.color;
  const thumb = (side: number) => ({width: side, height: side});
  return {
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: MIN_TOUCH_TARGET,
    },
    rowReversed: {flexDirection: 'row-reverse'},
    spread: {justifyContent: 'space-between', alignSelf: 'stretch'},
    hug: {alignSelf: 'flex-start'},
    gap: {sm: {gap: a.tokens.space.s2}, md: {gap: a.tokens.space.s2}},
    labelColumn: {flexShrink: 1, minWidth: 0},
    /** Large text: label on top across the whole row, the switch under it at the start edge. */
    stacked: {
      flexDirection: 'column-reverse',
      alignItems: 'stretch',
      alignSelf: 'stretch',
      justifyContent: 'flex-start',
    },
    controlsStacked: {alignSelf: 'flex-start'},
    labelColumnSpread: {flexGrow: 1},
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: a.tokens.space.s1,
    },
    // Dark: the off track is mixed up to 3:1 over the surface, so the surface-coloured thumb and the page both stand
    // apart from it (theme/contrast `boundaryColor`, visual audit VA-29).
    track: {
      off: {backgroundColor: controlBoundary(a, 'switchOffTrack')},
      on: {backgroundColor: c.accent},
      disabledOff: {backgroundColor: c.backgroundMuted},
      disabledOn: {backgroundColor: c.accentMuted},
    },
    thumb: {backgroundColor: c.backgroundSurface},
    /**
     * The token-drawn track and thumb (the default): radius.full corners. The thumb's box is the on-state size at the
     * track's start in both states; its transform (switchThumbRest) places and sizes it, so a toggle changes no layout.
     */
    tokenTrack: {
      box: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        borderRadius: a.tokens.radius.full,
      },
      sm: {
        width: SWITCH_TRACK_DP.sm.width,
        height: SWITCH_TRACK_DP.sm.height,
        padding: SWITCH_TRACK_DP.sm.inset,
      },
      md: {
        width: SWITCH_TRACK_DP.md.width,
        height: SWITCH_TRACK_DP.md.height,
        padding: SWITCH_TRACK_DP.md.inset,
      },
    },
    tokenThumb: {
      box: {borderRadius: a.tokens.radius.full},
      sm: thumb(SWITCH_THUMB_DP.sm.on),
      md: thumb(SWITCH_THUMB_DP.md.on),
    },
  };
});

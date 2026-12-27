// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Row press feedback (rn-library.md section 3.4): the touch press model core gives its rows and pressable cards
 * (core `pressGesture.ts`, `interactionOverlay.stylex.ts`: the `data-astryx-press` controller), for Item (so ListItem)
 * and the pressable cards. Buttons keep usePressFeedback and the press shrink.
 * - iOS: a fill tinted `color.overlayPressed` that the caller draws full-bleed. It has no radius of its own: pass the
 *   row's own corner radii (cornerRadiiOf), so a row that stands alone keeps its radius and a square row in a group is
 *   clipped only by the group's container.
 *   - Onset: Pressable's `unstable_pressDelay` holds press-in for PRESS_ONSET_MS (core; UIKit
 *     `delaysContentTouches`). A touch that becomes a scroll in that time is terminated before press-in: no paint.
 *   - Cancel: the shared press controller (platform/pressController, through the library Pressable) owns the decision,
 *     for the paint and the activation alike (rules.md R6): travel past PRESS_SLOP from touch-down (core 10 px), a
 *     slide off the row, a scroll or the system taking the touch, a gesture owner's claim or a consumed hold cancels
 *     the press, and the row's `onPressCancel` hides the fill at once, without a fade. A cancel during the onset means
 *     the delayed press-in is never delivered, so a scroll whose first scroll event comes after the delay does not
 *     flash the row (UIKit's scroll view never forwards a touch it turned into a pan). A cancelled press never
 *     activates, so the fill cannot vanish while the row still opens on lift (audit row 1, M1 regression 7).
 *   - Hold: full strength at press-in, at once.
 *   - Release (Pressable's onPress, a lift inside the row): the paint holds until PRESS_FLASH_MS after press-in, so a
 *     tap shorter than the onset still shows it (Pressability sends press-in at the lift), then fades to 0 over the
 *     theme's `motion.medium` with PRESS_RELEASE_EASING on the native driver. Core's release clock is 200 ms scaled by
 *     the theme's tempo; the RN theme has no tempo, so this uses the duration token. Reduce Motion: no fade; the paint
 *     still shows (the flash hold included) and then goes at once. Core keeps a fade under Reduce Motion.
 * - Android: Pressable's `android_ripple` in `color.overlayPressed`, bounded (`borderless: false`), in the foreground,
 *   with no radius setting; press-in is not delayed (unchanged from usePressFeedback).
 * Colour: `color.overlayPressed` is the closest token to UIKit's list highlight (`systemGray4`, HIG Color) on
 * `backgroundSurface`; see section 3.4 for the measured contrasts. It is translucent, so a selected row's fill shows
 * under it. These are what the code hands React Native; nothing here is device evidence.
 */
import React from 'react';
import {Animated, Easing, Platform, StyleSheet, View} from 'react-native';
import type {
  GestureResponderEvent,
  PressableAndroidRippleConfig,
  PressableStateCallbackType,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {useAstryx} from '../theme/useAstryx';
import {
  PRESS_FLASH_MS,
  PRESS_ONSET_MS,
  PRESS_RELEASE_EASING,
} from './constants';
import type {PressCancelReason} from './pressController';
import {useMotion} from './useMotion';

/** The props of the row press model for the library Pressable (platform/Pressable). Spread them on an enabled one only. */
export interface RowPressableProps {
  android_ripple?: PressableAndroidRippleConfig;
  unstable_pressDelay?: number;
  onPressIn?: (event: GestureResponderEvent) => void;
  /** The shared press controller cancelled the press: the fill goes at once. */
  onPressCancel?: (reason: PressCancelReason) => void;
}

/** A row's own corner radii, copied onto the fill. */
export type CornerRadii = Pick<
  ViewStyle,
  | 'borderRadius'
  | 'borderTopLeftRadius'
  | 'borderTopRightRadius'
  | 'borderBottomLeftRadius'
  | 'borderBottomRightRadius'
  | 'borderTopStartRadius'
  | 'borderTopEndRadius'
  | 'borderBottomStartRadius'
  | 'borderBottomEndRadius'
>;

export interface RowPressFeedback {
  readonly pressableProps: RowPressableProps;
  /** A release inside the row: call it first in the Pressable's onPress. */
  readonly release: () => void;
  /** The press ends with no fade (a press that only closes an open swipe row; the controller's cancel). */
  readonly cancel: () => void;
  /**
   * The press layer: iOS the fill and the pointer-hover tint, Android null. A row draws it as the Pressable's first
   * child (under the content, as core paints the row's own background); a card as its last (core's `::after`).
   */
  readonly layer: (
    state: PressableStateCallbackType,
    corners?: CornerRadii | null,
  ) => React.ReactNode;
}

const CORNER_KEYS = [
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderTopStartRadius',
  'borderTopEndRadius',
  'borderBottomStartRadius',
  'borderBottomEndRadius',
] as const satisfies ReadonlyArray<keyof CornerRadii>;

/** The corner radii a style resolves to; null when it sets none (a square row). */
export function cornerRadiiOf(style: StyleProp<ViewStyle>): CornerRadii | null {
  const flat = StyleSheet.flatten(style) as ViewStyle | undefined;
  if (!flat) {
    return null;
  }
  const corners: Record<string, unknown> = {};
  for (const key of CORNER_KEYS) {
    if (flat[key] !== undefined) {
      corners[key] = flat[key];
    }
  }
  return Object.keys(corners).length > 0 ? (corners as CornerRadii) : null;
}

/**
 * `cornerRadiiOf(styles)`, worked out again only when one of `styles` changes (each a stable style object or a value):
 * a row or card re-renders far more often than its frame changes, and flattening its frame on every render showed in
 * dense lists and card grids.
 */
export function useCornerRadii(
  styles: ReadonlyArray<StyleProp<ViewStyle>>,
): CornerRadii | null {
  const memo = React.useRef<{
    styles: ReadonlyArray<StyleProp<ViewStyle>>;
    corners: CornerRadii | null;
  } | null>(null);
  const previous = memo.current;
  if (
    previous &&
    previous.styles.length === styles.length &&
    previous.styles.every((style, i) => style === styles[i])
  ) {
    return previous.corners;
  }
  const corners = cornerRadiiOf(styles as StyleProp<ViewStyle>);
  memo.current = {styles, corners};
  return corners;
}

/** idle: nothing painted; pressed: painted; released: fading; dead: cancelled, no paint. */
type PressPhase = 'idle' | 'pressed' | 'released' | 'dead';

export function useRowPressFeedback({
  isDisabled = false,
}: {isDisabled?: boolean} = {}): RowPressFeedback {
  const {tokens} = useAstryx();
  const motion = useMotion();
  const {overlayPressed, overlayHover} = tokens.color;
  const isAndroid = Platform.select({android: true, default: false});
  const [opacity] = React.useState(() => new Animated.Value(0));
  // The iOS fill is mounted at the first press-in, not with the row: most rows and cards on a screen are never pressed,
  // and an always-mounted Animated view per row was a cost of every list and card grid. Once mounted it stays (its fade
  // runs after the release).
  const [hasPressed, setHasPressed] = React.useState(false);
  const hasPressedRef = React.useRef(false);
  const press = React.useRef<{phase: PressPhase; at: number}>({
    phase: 'idle',
    at: 0,
  });
  const timers = React.useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const clock = React.useRef({
    duration: tokens.motion.medium,
    reduced: motion.reduced,
  });
  clock.current = {duration: tokens.motion.medium, reduced: motion.reduced};

  const later = React.useCallback((ms: number, run: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      run();
    }, ms);
    timers.current.add(id);
  }, []);
  const clearTimers = React.useCallback(() => {
    for (const id of timers.current) {
      clearTimeout(id);
    }
    timers.current.clear();
  }, []);

  const hide = React.useCallback(() => {
    clearTimers();
    opacity.stopAnimation();
    opacity.setValue(0);
  }, [clearTimers, opacity]);

  const fade = React.useCallback(() => {
    const {duration, reduced} = clock.current;
    if (reduced) {
      opacity.setValue(0);
      return;
    }
    Animated.timing(opacity, {
      toValue: 0,
      duration,
      easing: Easing.bezier(...PRESS_RELEASE_EASING),
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [opacity]);

  const release = React.useCallback(() => {
    const current = press.current;
    if (current.phase !== 'pressed') {
      return;
    }
    current.phase = 'released';
    const wait = PRESS_FLASH_MS - (Date.now() - current.at);
    if (wait > 0) {
      later(wait, fade);
    } else {
      fade();
    }
  }, [fade, later]);

  const cancel = React.useCallback(() => {
    if (press.current.phase === 'idle') {
      return;
    }
    press.current.phase = 'dead';
    hide();
  }, [hide]);

  React.useEffect(() => {
    if (isDisabled) {
      press.current.phase = 'idle';
      hide();
    }
  }, [isDisabled, hide]);
  React.useEffect(() => hide, [hide]);

  const pressableProps = React.useMemo<RowPressableProps>(() => {
    if (isAndroid) {
      return {
        android_ripple: {
          color: overlayPressed,
          foreground: true,
          borderless: false,
        },
      };
    }
    return {
      unstable_pressDelay: PRESS_ONSET_MS,
      onPressIn: () => {
        // The controller delivers press-in only for a press it has not cancelled (never a re-armed one).
        clearTimers();
        opacity.stopAnimation();
        opacity.setValue(1);
        press.current = {phase: 'pressed', at: Date.now()};
        if (!hasPressedRef.current) {
          hasPressedRef.current = true;
          setHasPressed(true);
        }
      },
      onPressCancel: () => cancel(),
    };
  }, [isAndroid, overlayPressed, opacity, clearTimers, cancel]);

  const layer = React.useCallback<RowPressFeedback['layer']>(
    (state, corners) => {
      if (isAndroid) {
        return null;
      }
      const hovered =
        (state as PressableStateCallbackType & {hovered?: boolean}).hovered ===
        true;
      return React.createElement(
        React.Fragment,
        null,
        hovered
          ? React.createElement(View, {
              pointerEvents: 'none',
              style: [
                StyleSheet.absoluteFill,
                {backgroundColor: overlayHover},
                corners,
              ],
            })
          : null,
        hasPressed
          ? React.createElement(Animated.View, {
              pointerEvents: 'none',
              style: [
                StyleSheet.absoluteFill,
                {backgroundColor: overlayPressed, opacity},
                corners,
              ],
            })
          : null,
      );
    },
    [isAndroid, overlayHover, overlayPressed, opacity, hasPressed],
  );

  return React.useMemo(
    () => ({pressableProps, release, cancel, layer}),
    [pressableProps, release, cancel, layer],
  );
}

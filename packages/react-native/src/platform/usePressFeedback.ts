// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Press feedback (rn-library.md section 3.4; proposal B §5.1). Both platforms draw from the theme's
 * `color.overlayPressed` (brand carries) while the feedback is the platform's own:
 * - Android: Pressable's `android_ripple` bounded to the control, drawn in the foreground.
 * - iOS: an absolute overlay View tinted `color.overlayPressed` while pressed, `color.overlayHover` while a
 *   pointer hovers (iPad); rounded by the control's radius.
 * Pass `androidRipple` to `android_ripple` and render `overlay(state)` as the Pressable's last child.
 * Controls use this (Button and IconButton add the press shrink); Item and the pressable cards use useRowPressFeedback.
 *
 * Shape inside a rounded container (pressed, hover, focused and selected fills alike): a fill must never square off a
 * rounded edge it sits in. Either the fill is inset and takes the concentric radius (`concentricRadius`: the
 * container's radius less the inset, iOS 26 UIMenu's highlight platter: 10 pt in from the panel, 30 − 10 = 20 pt
 * corners, measured on the simulator), passed here as `shape.inset`; or the fill is full-bleed and the container clips
 * it (`overflow: 'hidden'` with the container's radius: iOS grouped-list first and last rows). On Android the ripple's
 * mask is a rectangle (React Native's bounded `android_ripple` is a RippleDrawable with a ColorDrawable mask), so a
 * rounded control clips its own ripple: spread `clip` on the Pressable (overflow hidden on its own radius); a row
 * inside a rounded group is clipped by the group.
 */
import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import type {
  PressableAndroidRippleConfig,
  PressableStateCallbackType,
  ViewStyle,
} from 'react-native';
import {useAstryx} from '../theme/useAstryx';
import type {CornerRadii} from './useRowPressFeedback';

export interface PressFeedback {
  androidRipple?: PressableAndroidRippleConfig;
  /**
   * The fill: pass `corners` when the control's own corners differ from `radius` (a connected group member's squared
   * shared corners), so the fill keeps the control's shape.
   */
  overlay: (
    state: PressableStateCallbackType,
    corners?: CornerRadii | null,
  ) => React.ReactNode;
  /**
   * Android: `{overflow: 'hidden'}` when the control is rounded, so the rectangular ripple is cut to the control's own
   * radius (the clip follows the Pressable's `borderRadius`); null elsewhere and for a square control. Spread it into
   * the Pressable's style only where nothing of the control's own draws outside its frame.
   */
  clip: ViewStyle | null;
}

/** Where the fill sits inside the control: inset from its edges (a menu row's platter), in dp. */
export interface PressFeedbackShape {
  readonly inset?: {readonly horizontal?: number; readonly vertical?: number};
  /**
   * iOS: the pressed fill dims instead of lightening — the scrim (`color.overlay`) at DIM_PRESS_OPACITY, no hover fill.
   * For drawn glass under Reduce Bright Effects in a dark appearance, where the pressed token would brighten the glass.
   */
  readonly dims?: boolean;
}

/** The scrim's share in a dimming press fill: dark themes' `color.overlay` is near-black at 0.6 (default) to 0.8 (neutral), so 0.15–0.2 of black. */
export const DIM_PRESS_OPACITY = 0.25;

/** The radius of a fill inset `inset` from a container whose corner radius is `outer`: concentric corners, never < 0. */
export function concentricRadius(outer: number, inset: number): number {
  return Math.max(0, outer - inset);
}

const ANDROID_CLIP: ViewStyle = {overflow: 'hidden'};

export function usePressFeedback(
  radius: number,
  shape?: PressFeedbackShape,
): PressFeedback {
  const {tokens} = useAstryx();
  const {overlayPressed, overlayHover} = tokens.color;
  const insetX = shape?.inset?.horizontal ?? 0;
  const insetY = shape?.inset?.vertical ?? 0;
  const dims = shape?.dims === true;
  const scrim = tokens.color.overlay;
  return React.useMemo<PressFeedback>(() => {
    if (Platform.OS === 'android') {
      return {
        androidRipple: {
          color: overlayPressed,
          foreground: true,
          borderless: false,
        },
        overlay: () => null,
        clip: radius > 0 ? ANDROID_CLIP : null,
      };
    }
    const frame: ViewStyle =
      insetX === 0 && insetY === 0
        ? StyleSheet.absoluteFill
        : {
            position: 'absolute',
            top: insetY,
            bottom: insetY,
            start: insetX,
            end: insetX,
          };
    return {
      clip: null,
      overlay: (state, corners) => {
        const hovered =
          (state as PressableStateCallbackType & {hovered?: boolean})
            .hovered === true;
        if (dims) {
          if (!state.pressed) {
            return null;
          }
          return React.createElement(View, {
            pointerEvents: 'none',
            style: [
              frame,
              {
                borderRadius: radius,
                backgroundColor: scrim,
                opacity: DIM_PRESS_OPACITY,
              },
              corners,
            ],
          });
        }
        if (!state.pressed && !hovered) {
          return null;
        }
        return React.createElement(View, {
          pointerEvents: 'none',
          style: [
            frame,
            {
              borderRadius: radius,
              backgroundColor: state.pressed ? overlayPressed : overlayHover,
            },
            corners,
          ],
        });
      },
    };
  }, [overlayPressed, overlayHover, radius, insetX, insetY, dims, scrim]);
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The haptic moment table (docs/research/native-platform-2026-11-05.md §4.1): one place maps Astryx's moments to
 * the platform's nine UIKit kinds and to Android `HapticFeedbackConstants` with API-level fallbacks. `createHaptics`
 * reads it before each `AstryxHaptics.play`; nothing else decides intensities. Intensities are the research defaults and wait for a device run (H6); presence and
 * mapping are unit-tested.
 *
 * The table is the library's semantic haptic tokens (`HAPTIC_TOKEN_DEFAULTS`, one per moment and detail), chosen to match
 * what each component's iOS counterpart plays (README, "Haptics": UISwitch, UISegmentedControl, UIPickerView, UISlider,
 * UIContextMenuInteraction, UIContextualAction, UINotificationFeedbackGenerator). A theme's `native.haptics` overrides
 * tokens (`'none'` silences one); `resolveHaptic` applies it.
 */
import {
  ANDROID_HAPTIC_CHAIN,
  ANDROID_HAPTIC_CONSTANTS,
} from '../../../platform/src/haptics/haptics';
import type {AndroidHapticConstant} from '../../../platform/src/haptics/haptics';
import type {ThemeHapticToken, ThemeHaptics} from '../../theme/themeNative';
import type {
  HapticEvent,
  HapticKind,
  HapticMoment,
  HapticOutcome,
} from './types';

export interface HapticRequest {
  readonly moment: HapticMoment;
  readonly outcome?: HapticOutcome;
  readonly on?: boolean;
  readonly armed?: boolean;
}

/**
 * The semantic haptic tokens' defaults: what each moment plays on iOS, matched to the native counterpart (README,
 * "Haptics", with sources). A theme overrides them in `native.haptics`.
 */
export const HAPTIC_TOKEN_DEFAULTS: Readonly<
  Record<ThemeHapticToken, HapticKind>
> = {
  // UIPickerView / UIDatePicker wheels, UISegmentedControl's sliding thumb, tab and detent changes: selection feedback
  // ("feedback while the values of a UI element are changing", HIG).
  select: 'selection',
  // UISwitch's click on a change (switches play system haptics, HIG); a light impact.
  toggle: 'impactLight',
  // UISlider reaching its minimum or maximum under the finger.
  edge: 'impactMedium',
  // UIContextualAction's full-swipe point: a light tick crossing in, a rigid one crossing back out.
  thresholdArm: 'impactLight',
  thresholdDisarm: 'impactRigid',
  // The swipe action fires (the row commits).
  commit: 'impactMedium',
  // UIContextMenuInteraction's menu appearing under a long press.
  open: 'impactMedium',
  // UINotificationFeedbackGenerator's three outcomes.
  outcomeSuccess: 'notificationSuccess',
  outcomeWarning: 'notificationWarning',
  outcomeError: 'notificationError',
};

/** The token a request plays. */
export function hapticTokenFor(request: HapticRequest): ThemeHapticToken {
  switch (request.moment) {
    case 'threshold':
      return request.armed === false ? 'thresholdDisarm' : 'thresholdArm';
    case 'outcome':
      return request.outcome === 'error'
        ? 'outcomeError'
        : request.outcome === 'warning'
          ? 'outcomeWarning'
          : 'outcomeSuccess';
    default:
      return request.moment;
  }
}

/** The UIKit kind a moment plays by default (iOS generators; the low-level impact/selection/notification calls map 1:1). */
export function hapticKindFor(request: HapticRequest): HapticKind {
  return HAPTIC_TOKEN_DEFAULTS[hapticTokenFor(request)];
}

/** A complete event for the platform: the request plus its resolved kind (the defaults; `resolveHaptic` applies a theme). */
export function hapticEvent(request: HapticRequest): HapticEvent {
  return {...request, kind: hapticKindFor(request)};
}

/** The event a request plays under a theme's tokens, or null when the theme silences it (`'none'`). */
export function resolveHaptic(
  request: HapticRequest,
  tokens?: ThemeHaptics,
): HapticEvent | null {
  const override = tokens?.[hapticTokenFor(request)];
  if (override === 'none') {
    return null;
  }
  return {...request, kind: override ?? hapticKindFor(request)};
}

/** The Android constants table is the platform's (one table: `ANDROID_HAPTIC_CONSTANTS`); this file maps moments onto it. */
// The platform layer's declaration (platform/src/haptics/haptics.ts), on `/platform` as composition plumbing for hosts.
export type {AndroidHapticConstant} from '../../../platform/src/haptics/haptics';
const C = ANDROID_HAPTIC_CONSTANTS;

/**
 * The Android constants for an event, preferred first: the platform plays the first whose `minApi` the device meets,
 * and nothing when none does (success and warning outcomes below API 30).
 */
export function androidHapticChain(
  event: HapticEvent,
): readonly AndroidHapticConstant[] {
  if (event.moment === undefined) {
    return androidChainForKind(event.kind);
  }
  // A theme token that changed the kind: Android follows the kind, not the moment.
  if (event.kind !== hapticKindFor(event as HapticRequest)) {
    return androidChainForKind(event.kind);
  }
  switch (event.moment) {
    case 'select':
      return [C.SEGMENT_TICK, C.CLOCK_TICK];
    case 'toggle':
      return [event.on === false ? C.TOGGLE_OFF : C.TOGGLE_ON, C.CONTEXT_CLICK];
    case 'edge':
      return [C.GESTURE_THRESHOLD_ACTIVATE, C.CONTEXT_CLICK];
    case 'threshold':
      return [
        event.armed === false
          ? C.GESTURE_THRESHOLD_DEACTIVATE
          : C.GESTURE_THRESHOLD_ACTIVATE,
        C.CLOCK_TICK,
      ];
    case 'commit':
      return [C.CONFIRM, C.VIRTUAL_KEY];
    case 'outcome':
      return event.outcome === 'error'
        ? [C.REJECT, C.LONG_PRESS]
        : event.outcome === 'warning'
          ? [C.REJECT]
          : [C.CONFIRM];
    case 'open':
      return [C.LONG_PRESS];
  }
}

/** Low-level kinds (app code's `impact`/`selection`/`notification`) on Android. */
function androidChainForKind(
  kind: HapticKind,
): readonly AndroidHapticConstant[] {
  return ANDROID_HAPTIC_CHAIN[kind].map(name => C[name]);
}

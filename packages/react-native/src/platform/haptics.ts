// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Haptics (DECISIONS B4 revisited by docs/research/native-platform-2026-11-05.md §4): components speak in Astryx's
 * seven moments; the platform's `AstryxHaptics` plays them (capabilities/hapticMap.ts maps each moment to a UIKit kind
 * and an Android `HapticFeedbackConstants` chain). Where the module is absent, or under the provider's `isHapticsEnabled={false}`
 * or `isPlatformEnabled={false}`, every call is a no-op. Never call these on a plain tap: the call sites are
 * Switch/ToggleButton (`toggle`), Slider ends (`edge`), SegmentedControl, TabList, Selector and BottomSheet detents
 * (`select`), Item swipe (`threshold`, `commit`), ContextMenu (`open`) and Toast (`outcome`). Reduce Motion does not
 * mute haptics; the system haptics setting governs (the platform does that). A theme's `native.haptics` tokens override
 * what a moment plays (`'none'` silences it); the defaults match each component's iOS counterpart (README, "Haptics").
 */
import React from 'react';
import {AstryxHaptics} from '../../platform/src/haptics/haptics';
import {probe, useCapabilities} from './capabilities/context';
import {
  androidHapticChain,
  resolveHaptic,
  type HapticRequest,
} from './capabilities/hapticMap';
import {useAstryxContextValue} from '../theme/internal/state';
import type {ThemeHaptics} from '../theme/themeNative';
import type {
  HapticEvent,
  HapticMoment,
  HapticOutcome,
} from './capabilities/types';

export interface Haptics {
  /** The provider's switches on and the platform's module available: whether a call can reach the platform at all. */
  readonly enabled: boolean;
  /** A value change: segment, tab, detent, picker tick. */
  select(): void;
  /** A toggle changed (token-drawn Switch, ToggleButton); `on` is the new state. */
  toggle(on: boolean): void;
  /** A drag reached a hard end (Slider min/max). */
  edge(): void;
  /** A drag crossed its commit point (`armed`), or back out of it (`armed` false). */
  threshold(armed: boolean): void;
  /** A gesture committed (a swipe action fired). */
  commit(): void;
  /** A result appeared (Toast). */
  outcome(kind: HapticOutcome): void;
  /** A long press opened a menu. */
  open(): void;
  /** Warms the generator on touch start of a drag that may play `moment`. */
  prepare(moment: HapticMoment): void;
  /** Low-level calls for app code, mapped 1:1 to the platform's kinds. */
  impact(style: 'light' | 'medium' | 'heavy' | 'soft' | 'rigid'): void;
  selection(): void;
  notification(kind: HapticOutcome): void;
}

export interface CreateHapticsOptions {
  /** The provider's switches (`isHapticsEnabled` and `isPlatformEnabled`): false makes every call a no-op. Default true. */
  readonly isEnabled?: boolean;
  /** Called with each event before it is sent to the platform (a call log; native os_log records it too). */
  readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  /** The theme's semantic haptic tokens (`native.haptics`): overrides of what a moment plays; `'none'` silences one. */
  readonly tokens?: ThemeHaptics | undefined;
}

const IMPACT = {
  light: 'impactLight',
  medium: 'impactMedium',
  heavy: 'impactHeavy',
  soft: 'impactSoft',
  rigid: 'impactRigid',
} as const;
const NOTIFICATION = {
  success: 'notificationSuccess',
  warning: 'notificationWarning',
  error: 'notificationError',
} as const;

/** The component-facing API over the platform's `AstryxHaptics` (exported for tests and app code outside React). */
export function createHaptics({
  isEnabled = true,
  onHaptic,
  tokens,
}: CreateHapticsOptions = {}): Haptics {
  const isOn = () => isEnabled && probe(() => AstryxHaptics.isAvailable());
  const send = (event: HapticEvent) => {
    if (!isOn()) {
      return;
    }
    try {
      onHaptic?.(event);
      AstryxHaptics.play(event.kind, {
        android: androidHapticChain(event).map(constant => constant.name),
      });
    } catch {
      // A platform failure must never break the interaction it accompanies.
    }
  };
  const moment = (request: HapticRequest) => {
    const event = resolveHaptic(request, tokens);
    if (event !== null) {
      send(event);
    }
  };
  return {
    enabled: isOn(),
    select: () => moment({moment: 'select'}),
    toggle: on => moment({moment: 'toggle', on}),
    edge: () => moment({moment: 'edge'}),
    threshold: armed => moment({moment: 'threshold', armed}),
    commit: () => moment({moment: 'commit'}),
    outcome: kind => moment({moment: 'outcome', outcome: kind}),
    open: () => moment({moment: 'open'}),
    prepare: name => {
      if (!isOn()) {
        return;
      }
      const event = resolveHaptic({moment: name}, tokens);
      if (event === null) {
        return;
      }
      try {
        AstryxHaptics.prepare(event.kind);
      } catch {
        // ignored, as play
      }
    },
    impact: style => send({kind: IMPACT[style]}),
    selection: () => send({kind: 'selection'}),
    notification: kind => send({kind: NOTIFICATION[kind]}),
  };
}

export function useHaptics(): Haptics {
  const {isPlatformEnabled, isHapticsEnabled, onHaptic} = useCapabilities();
  const tokens = useAstryxContextValue().inputs.theme.native?.haptics;
  return React.useMemo(
    () =>
      createHaptics({
        isEnabled: isPlatformEnabled && isHapticsEnabled,
        onHaptic,
        tokens,
      }),
    [isPlatformEnabled, isHapticsEnabled, onHaptic, tokens],
  );
}

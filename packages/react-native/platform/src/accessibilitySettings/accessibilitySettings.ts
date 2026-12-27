// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxAccessibilitySettings`: the system display settings native glass and system bars follow on their own, as one
 * snapshot, so drawn chrome can follow them too; `useAccessibilitySettings()` for components (the snapshot itself, as
 * `usePlatformAppearance()` / `useSafeAreaInsets()` return theirs).
 *
 * - With the native module (iOS): `current()` starts from its constants (`initialSettings`, read once per module), so
 *   the first frame is right; the first subscriber resyncs with `getSettings` and then follows `onSettingsChange`
 *   (a change that arrives before that read's answer wins: it is newer).
 * - Without it (web, Jest, an older binary, Android today) `isAvailable()` is false and `getSettings()` answers
 *   `no-module`. The snapshot is then a degraded answer from React Native's `AccessibilityInfo` — Reduce Motion, Reduce
 *   Transparency (iOS), Increase Contrast (iOS darker system colours; Android high text contrast), Bold Text (iOS) and
 *   Prefer Cross-Fade Transitions (iOS, read once: React Native has no change event for it) — and the settings React
 *   Native cannot read (`isReduceBrightEffects`, `isShowBorders`) stay false. Every value starts false and updates as
 *   React Native answers.
 * - Nothing here is a claim about what a device draws; Liquid Glass's Clear / Tinted appearance has no public API and is
 *   not part of the snapshot (spec header).
 */
import {useSyncExternalStore} from 'react';
import {AccessibilityInfo, Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {callNative, failed, failureFrom, str} from '../nativeCall';
import {LAUNCH_MEASURES, measureFirstRead} from '../performance/launch';
import type {AstryxResult} from '../result';
import type {
  AccessibilitySettingsSnapshot,
  Spec,
} from '../specs/NativeAstryxAccessibilitySettings';
import {accessibilitySettingsModule} from './module';

/** The settings snapshot: every key a boolean, false where the OS (or, without the module, React Native) has no such setting. */
export interface AccessibilitySettings {
  /** Reduce Transparency (iOS). */
  readonly isReduceTransparency: boolean;
  /** Increase Contrast (iOS darker system colours; Android high text contrast, fallback only). */
  readonly isIncreaseContrast: boolean;
  /** Reduce Motion (iOS; Android: animations off, fallback only). */
  readonly isReduceMotion: boolean;
  /** Reduce Motion's Prefer Cross-Fade Transitions (iOS 14+): the OS's own `prefers*` name. */
  readonly prefersCrossFadeTransitions: boolean;
  /** Bold Text (iOS). */
  readonly isBoldText: boolean;
  /** Reduce Bright Effects (iOS 26.4+; module only). */
  readonly isReduceBrightEffects: boolean;
  /** Show Borders (iOS 26.1+; Button Shapes before; module only). */
  readonly isShowBorders: boolean;
}

/** Besides the common reasons: `unavailable` — the module is linked but was torn down (a runtime reloading). */
export type AccessibilitySettingsReason = 'unavailable';
export type AccessibilitySettingsResult = AstryxResult<
  AccessibilitySettings,
  AccessibilitySettingsReason
>;

const REASONS: ReadonlySet<string> = new Set<
  AccessibilitySettingsReason | 'error'
>(['unavailable', 'error']);

/** Every setting off: the snapshot before anything answered. */
export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings =
  Object.freeze({
    isReduceTransparency: false,
    isIncreaseContrast: false,
    isReduceMotion: false,
    prefersCrossFadeTransitions: false,
    isBoldText: false,
    isReduceBrightEffects: false,
    isShowBorders: false,
  });

const KEYS = Object.keys(DEFAULT_ACCESSIBILITY_SETTINGS) as Array<
  keyof AccessibilitySettings
>;

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : accessibilitySettingsModule;

/** Reads a snapshot defensively: a key that is not `true` reads false. */
export function toAccessibilitySettings(
  raw:
    | Readonly<Record<string, unknown>>
    | Partial<AccessibilitySettingsSnapshot>
    | null
    | undefined,
): AccessibilitySettings {
  const read = (raw ?? {}) as Readonly<Record<string, unknown>>;
  const next = {} as Record<keyof AccessibilitySettings, boolean>;
  for (const key of KEYS) {
    next[key] = read[key] === true;
  }
  return Object.freeze(next);
}

function same(a: AccessibilitySettings, b: AccessibilitySettings): boolean {
  return KEYS.every(key => a[key] === b[key]);
}

/**
 * The module's constants. The first read in the runtime is a launch measure
 * (`astryx.launch.accessibility-settings-constants`), whichever call makes it: normally the first snapshot, needed by
 * the first render that follows the settings.
 */
const readConstants = (spec: Spec): unknown =>
  measureFirstRead(
    LAUNCH_MEASURES.accessibilitySettingsConstants,
    'AstryxAccessibilitySettings',
    () => spec.getConstants(),
  );

function initialFrom(spec: Spec | null): AccessibilitySettings {
  if (spec === null) {
    return DEFAULT_ACCESSIBILITY_SETTINGS;
  }
  try {
    const raw = (
      readConstants(spec) as {initialSettings?: unknown} | null | undefined
    )?.initialSettings;
    return raw !== null && typeof raw === 'object'
      ? toAccessibilitySettings(raw as Record<string, unknown>)
      : DEFAULT_ACCESSIBILITY_SETTINGS;
  } catch {
    return DEFAULT_ACCESSIBILITY_SETTINGS;
  }
}

// ---- The one store (process-wide): started by the first subscriber, stopped after the last ----------------------------

type Listener = (settings: AccessibilitySettings) => void;

let snapshot: AccessibilitySettings | null = null; // null: not read yet (initialFrom on first use)
const listeners = new Set<Listener>();
let stop: (() => void) | null = null;

function currentSnapshot(): AccessibilitySettings {
  if (snapshot === null) {
    snapshot = initialFrom(module());
  }
  return snapshot;
}

function publish(next: AccessibilitySettings): void {
  if (same(currentSnapshot(), next)) {
    return;
  }
  snapshot = next;
  for (const listener of [...listeners]) {
    listener(next);
  }
}

/** With the module: resync once, then follow its event (an event wins over a late answer). */
function startModule(spec: Spec): () => void {
  let alive = true;
  let changed = false;
  const on = (spec as {onSettingsChange?: unknown}).onSettingsChange;
  const subscription =
    typeof on === 'function'
      ? (on as Spec['onSettingsChange']).call(spec, raw => {
          if (!alive) {
            return;
          }
          changed = true;
          publish(
            toAccessibilitySettings(raw as unknown as Record<string, unknown>),
          );
        })
      : undefined;
  callNative(spec, 'getSettings', {}).then(
    raw => {
      if (!alive || changed || failed(raw) || str(raw?.status) !== 'ok') {
        return;
      }
      publish(toAccessibilitySettings(raw));
    },
    () => undefined,
  );
  return () => {
    alive = false;
    subscription?.remove();
  };
}

type Query = {key: keyof AccessibilitySettings; read: string; event?: string};

/** The React Native AccessibilityInfo reads the fallback makes on `os`. */
export function fallbackQueries(os: string = Platform.OS): Query[] {
  const queries: Query[] = [
    {
      key: 'isReduceMotion',
      read: 'isReduceMotionEnabled',
      event: 'reduceMotionChanged',
    },
  ];
  if (os === 'ios') {
    queries.push(
      {
        key: 'isReduceTransparency',
        read: 'isReduceTransparencyEnabled',
        event: 'reduceTransparencyChanged',
      },
      {
        key: 'isIncreaseContrast',
        read: 'isDarkerSystemColorsEnabled',
        event: 'darkerSystemColorsChanged',
      },
      {key: 'isBoldText', read: 'isBoldTextEnabled', event: 'boldTextChanged'},
      // React Native reads it but has no change event: read once per start.
      {key: 'prefersCrossFadeTransitions', read: 'prefersCrossFadeTransitions'},
    );
  } else if (os === 'android') {
    queries.push({
      key: 'isIncreaseContrast',
      read: 'isHighTextContrastEnabled',
      event: 'highTextContrastChanged',
    });
  }
  return queries;
}

type Info = Record<string, unknown>;

/** Without the module: React Native's AccessibilityInfo, one read and one listener per setting (an event wins over a late read). */
function startFallback(): () => void {
  let alive = true;
  const info = AccessibilityInfo as unknown as Info;
  const changed = new Set<keyof AccessibilitySettings>();
  const update = (
    key: keyof AccessibilitySettings,
    value: unknown,
    fromEvent: boolean,
  ) => {
    if (!alive || typeof value !== 'boolean') {
      return;
    }
    if (fromEvent) {
      changed.add(key);
    } else if (changed.has(key)) {
      return;
    }
    const now = currentSnapshot();
    if (now[key] === value) {
      return;
    }
    publish(Object.freeze({...now, [key]: value}));
  };
  const subscriptions: Array<{remove(): void} | undefined> = [];
  for (const query of fallbackQueries()) {
    const read = info[query.read];
    if (typeof read === 'function') {
      Promise.resolve()
        .then(() => (read as () => unknown).call(info))
        .then(
          value => update(query.key, value, false),
          () => undefined,
        );
    }
    const listen = info.addEventListener;
    if (query.event !== undefined && typeof listen === 'function') {
      const event = query.event;
      try {
        subscriptions.push(
          (
            listen as (
              event: string,
              handler: (value: unknown) => void,
            ) => {remove(): void} | undefined
          ).call(info, event, value => update(query.key, value, true)),
        );
      } catch {
        // An event this React Native does not know: the initial read stands.
      }
    }
  }
  return () => {
    alive = false;
    for (const subscription of subscriptions) {
      subscription?.remove();
    }
  };
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  if (stop === null) {
    const spec = module();
    stop = spec !== null ? startModule(spec) : startFallback();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && stop !== null) {
      stop();
      stop = null;
      // Nothing follows the settings now: the next read starts again from the module's constants (or false).
      snapshot = null;
    }
  };
}

/** The shape of `AstryxAccessibilitySettings` (what apps program against; `/testing` ships `mockAccessibilitySettings()` for it). */
export interface AstryxAccessibilitySettingsApi extends AstryxCapability {
  /** The settings now, from the module (`no-module` without it: the fallback snapshot is not the module's answer). */
  getSettings(): Promise<AccessibilitySettingsResult>;
  /** The latest snapshot (synchronous): the module's constants while nothing subscribes, the followed values while something does. */
  current(): AccessibilitySettings;
  /** Each change of the snapshot (not the current one); returns the unsubscribe function. The first subscriber starts listening. */
  subscribe(listener: (settings: AccessibilitySettings) => void): () => void;
}

export const AstryxAccessibilitySettings: AstryxAccessibilitySettingsApi = {
  isAvailable: () => module() !== null,
  async getSettings() {
    const raw = await callNative(module(), 'getSettings', {});
    if (failed(raw)) {
      return raw;
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<AccessibilitySettingsReason>(raw, REASONS);
    }
    return {ok: true, ...toAccessibilitySettings(raw)};
  },
  current: currentSnapshot,
  subscribe,
};

/**
 * The system accessibility settings for a component: the snapshot, re-rendering on each real change. Every key starts
 * from the module's constants (iOS) or false (the fallback: React Native's answers arrive after the first frame).
 * Where `AstryxAccessibilitySettings.isAvailable()` is false the snapshot is that degraded AccessibilityInfo fallback, so
 * a `false` there can also mean "not readable here".
 */
export function useAccessibilitySettings(): AccessibilitySettings {
  return useSyncExternalStore(subscribe, currentSnapshot, currentSnapshot);
}

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence); resets the store. */
export function setAccessibilitySettingsModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
  resetAccessibilitySettingsForTesting();
}

/**
 * @internal Test seam (`/testing`): forget the snapshot, stop listening and drop every listener, so the next subscriber
 * starts afresh on the module (or fake AccessibilityInfo) installed now. Trees a test left mounted keep their last
 * snapshot and no longer follow changes (as their own listeners did before a fake was reset).
 */
export function resetAccessibilitySettingsForTesting(): void {
  if (stop !== null) {
    stop();
  }
  stop = null;
  snapshot = null;
  listeners.clear();
}

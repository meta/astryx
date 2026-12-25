// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * System accessibility settings (rn-library.md section 3.4; proposal B §1.4). The root AstryxProvider reads them once,
 * through the platform's one store (`AstryxAccessibilitySettings`: the native module on iOS, React Native's
 * AccessibilityInfo where the module is absent); components read the booleans from useAstryx(). Astryx adds no
 * setting of its own for any of them.
 *   Reduce Motion          iOS + Android  isReduceMotion
 *   Prefer Cross-Fade      iOS 14+        prefersCrossFadeTransitions (Reduce Motion's sub-switch)
 *   Reduce Transparency    iOS only       isReduceTransparency (Android: false)
 *   Increase Contrast      iOS darker system colours; Android high text contrast (fallback)   isIncreaseContrast
 *   Bold Text              iOS only       isBoldText (Android: false)
 *   Reduce Bright Effects  iOS 26.4+      isReduceBrightEffects (module only)
 *   Show Borders           iOS 26.1+      isShowBorders (Button Shapes before 26.1; module only)
 *   Screen reader          iOS + Android  isScreenReaderEnabled / screenReaderChanged — useScreenReaderEnabled() below,
 *                                         read per caller (not through the provider)
 *   Accessibility service  Android only   isAccessibilityServiceEnabled / accessibilityServiceChanged —
 *                                         useAccessibilityServiceEnabled(), useAssistiveTechnologyEnabled() (round T1)
 * Liquid Glass's Clear / Tinted appearance has no public API, so drawn chrome cannot follow it (native glass does).
 * Values start from the module's constants (iOS) or false and update as the platform answers; nothing here is a claim
 * about what a device does.
 */
import {useMemo, useSyncExternalStore} from 'react';
import {AccessibilityInfo, Platform} from 'react-native';
import {
  AstryxAccessibilitySettings,
  DEFAULT_ACCESSIBILITY_SETTINGS,
} from '../../platform/src/accessibilitySettings/accessibilitySettings';
import type {AccessibilitySettings} from '../../platform/src/index';
import {fallbackQueries as accessibilitySettingsFallbackQueries} from '../../platform/src/accessibilitySettings/accessibilitySettings';
import {useAstryx} from '../theme/useAstryx';

export interface SystemSettings {
  readonly isReduceMotion: boolean;
  readonly isReduceTransparency: boolean;
  readonly isIncreaseContrast: boolean;
  readonly isBoldText: boolean;
  /** Reduce Motion's Prefer Cross-Fade Transitions (iOS): the OS's own `prefers*` name. */
  readonly prefersCrossFadeTransitions: boolean;
  /** Reduce Bright Effects (iOS 26.4+). */
  readonly isReduceBrightEffects: boolean;
  /** Show Borders (iOS 26.1+; Button Shapes before). */
  readonly isShowBorders: boolean;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  isReduceMotion: false,
  isReduceTransparency: false,
  isIncreaseContrast: false,
  isBoldText: false,
  prefersCrossFadeTransitions: false,
  isReduceBrightEffects: false,
  isShowBorders: false,
};

/** The AccessibilityInfo reads the platform store makes on this platform when its native module is absent. */
export const settingQueries = accessibilitySettingsFallbackQueries;

type Info = Record<string, unknown>;

const subscribeNothing = () => () => undefined;
const noSettings = (): AccessibilitySettings => DEFAULT_ACCESSIBILITY_SETTINGS;

/** Subscribes when `enabled` (the root provider); nested providers pass false and reuse the root's values. */
export function useSystemSettings(enabled = true): SystemSettings {
  const snapshot = useSyncExternalStore(
    enabled ? AstryxAccessibilitySettings.subscribe : subscribeNothing,
    enabled ? AstryxAccessibilitySettings.current : noSettings,
    enabled ? AstryxAccessibilitySettings.current : noSettings,
  );
  return useMemo(
    () => ({
      isReduceMotion: snapshot.isReduceMotion,
      isReduceTransparency: snapshot.isReduceTransparency,
      isIncreaseContrast: snapshot.isIncreaseContrast,
      isBoldText: snapshot.isBoldText,
      prefersCrossFadeTransitions: snapshot.prefersCrossFadeTransitions,
      isReduceBrightEffects: snapshot.isReduceBrightEffects,
      isShowBorders: snapshot.isShowBorders,
    }),
    [snapshot],
  );
}

/**
 * Whether a screen reader (VoiceOver / TalkBack) is running, per `AccessibilityInfo.isScreenReaderEnabled` and
 * `screenReaderChanged`. Starts false and follows React Native's answer; a change event wins over a late initial
 * read. Components call this instead of reading AccessibilityInfo; use it to make content that is otherwise
 * revealed by hover, focus or a gesture reachable (Overlay), never to change what the content says.
 * Each caller holds its own listener; it is not part of useAstryx() because only reveal rules need it.
 */
export function useScreenReaderEnabled(): boolean {
  return useAccessibilityFlag(
    'isScreenReaderEnabled',
    'screenReaderChanged',
    true,
  );
}

/**
 * Android: whether any accessibility service is enabled (`AccessibilityInfo.isAccessibilityServiceEnabled` /
 * `accessibilityServiceChanged`, Android's `AccessibilityManager.isEnabled`). React Native's `isScreenReaderEnabled`
 * on Android is touch exploration only, so TalkBack with explore-by-touch off, Switch Access or a keyboard-driven
 * service reads as "no screen reader" there (round T1: an Android popover kept its close button clipped to 1 dp under
 * TalkBack). Always false on iOS. Any enabled service counts, including ones that read no screen (an autofill service).
 */
export function useAccessibilityServiceEnabled(): boolean {
  return useAccessibilityFlag(
    'isAccessibilityServiceEnabled',
    'accessibilityServiceChanged',
    Platform.select({ios: false, default: true}),
  );
}

/**
 * The reveal rule's "assistive technology is running": iOS = `useScreenReaderEnabled()`; Android = a screen reader or
 * any enabled accessibility service (see useAccessibilityServiceEnabled). For surfaces whose dismiss or focus must be
 * reachable without touch (Popover's close button and focus-in), never for changing words.
 */
export function useAssistiveTechnologyEnabled(): boolean {
  const screenReader = useScreenReaderEnabled();
  const service = useAccessibilityServiceEnabled();
  return (
    screenReader || (service && Platform.select({ios: false, default: true}))
  );
}

/**
 * One AccessibilityInfo boolean shared by every component that reads it: a module-level store per flag with one change
 * listener however many components subscribe, and at most one native read in flight (a long list of rows each asking
 * whether a screen reader runs does not make one read and one listener per row; rows mounting together share one
 * read). A newly mounted reader asks again when no read is in flight, so an answer never goes stale. Ref-counted: the
 * listener goes when the last subscriber unmounts. Until a read lands a reader sees the last known value (a flag that
 * changed while nobody listened is stale for that one render, better than a false flash). An event wins over any read
 * that started before it. A different AccessibilityInfo (tests install a fresh one per test) starts the flag over.
 */
interface FlagStore {
  value: boolean;
  readonly listeners: Set<() => void>;
  subscription: {remove(): void} | undefined;
  /** The `addEventListener` the store listens through: a different one means a different AccessibilityInfo. */
  source: unknown;
  /** Bumped on every (re)start and stop: a read or event for an older start is ignored. */
  generation: number;
  /** Change events seen since the start: a read that began before one is ignored. */
  events: number;
  reading: boolean;
}

const flagStores = new Map<string, FlagStore>();

function flagStore(readName: string, eventName: string): FlagStore {
  const key = `${readName}|${eventName}`;
  let store = flagStores.get(key);
  if (store === undefined) {
    store = {
      value: false,
      listeners: new Set(),
      subscription: undefined,
      source: undefined,
      generation: 0,
      events: 0,
      reading: false,
    };
    flagStores.set(key, store);
  }
  return store;
}

function setFlag(store: FlagStore, value: boolean): void {
  if (store.value === value) {
    return;
  }
  store.value = value;
  for (const listener of [...store.listeners]) {
    listener();
  }
}

/** One native read unless one is already in flight; it lands only if no event came first and the store did not restart. */
function readFlag(store: FlagStore, info: Info, readName: string): void {
  const read = info[readName];
  if (typeof read !== 'function' || store.reading) {
    return;
  }
  store.reading = true;
  const generation = store.generation;
  const events = store.events;
  const done = () => {
    if (store.generation === generation) {
      store.reading = false;
    }
  };
  Promise.resolve((read as () => unknown).call(info)).then(value => {
    done();
    if (
      store.generation === generation &&
      store.events === events &&
      typeof value === 'boolean'
    ) {
      setFlag(store, value);
    }
  }, done);
}

function startFlag(
  store: FlagStore,
  readName: string,
  eventName: string,
): void {
  const info = AccessibilityInfo as unknown as Info;
  const listen = info.addEventListener;
  if (store.subscription === undefined || store.source !== listen) {
    store.subscription?.remove();
    if (store.source !== listen) {
      store.value = false;
    }
    store.source = listen;
    store.generation += 1;
    store.events = 0;
    store.reading = false;
    const generation = store.generation;
    store.subscription =
      typeof listen === 'function'
        ? ((
            listen as (
              event: string,
              handler: (value: unknown) => void,
            ) => {remove(): void} | undefined
          ).call(info, eventName, value => {
            if (store.generation !== generation || typeof value !== 'boolean') {
              return;
            }
            store.events += 1;
            setFlag(store, value);
          }) ?? {remove: () => undefined})
        : {remove: () => undefined};
  }
  readFlag(store, info, readName);
}

function useAccessibilityFlag(
  readName: string,
  eventName: string,
  isSupported: boolean,
): boolean {
  const store = flagStore(readName, eventName);
  const subscribe = useMemo(
    () => (listener: () => void) => {
      if (!isSupported) {
        return () => undefined;
      }
      store.listeners.add(listener);
      startFlag(store, readName, eventName);
      return () => {
        store.listeners.delete(listener);
        if (store.listeners.size === 0) {
          store.subscription?.remove();
          store.subscription = undefined;
          store.generation += 1;
        }
      };
    },
    [store, readName, eventName, isSupported],
  );
  // The value only once this store listens through the current AccessibilityInfo (an unsupported flag never starts).
  const read = () =>
    store.source === (AccessibilityInfo as unknown as Info).addEventListener
      ? store.value
      : false;
  return useSyncExternalStore(subscribe, read, read);
}

/** Two-column layouts stack when text is this large or larger (iOS AX1 and above; proposal B §3.3). */
export const STACK_AT_TEXT_SCALE = 1.6;

export function useStackAtLargeText(): boolean {
  return useAstryx().textScale >= STACK_AT_TEXT_SCALE;
}

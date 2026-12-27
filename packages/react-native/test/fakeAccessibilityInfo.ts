// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A scriptable AccessibilityInfo for library tests (rn-library.md section 3.9). `test/setup.ts` installs it
 * on React Native's jest mock before every test and resets it. It records announcements and lets a test
 * flip system settings; it checks what the code asks React Native for, not what VoiceOver or TalkBack do.
 */
import {AccessibilityInfo} from 'react-native';
import {act} from 'react-test-renderer';

/** `accessibilityService`: Android's isAccessibilityServiceEnabled (any enabled service; round T1). */
export type FakeSetting =
  | 'reduceMotion'
  | 'boldText'
  | 'reduceTransparency'
  | 'increaseContrast'
  | 'screenReader'
  | 'accessibilityService';

const EVENTS: Record<FakeSetting, string> = {
  reduceMotion: 'reduceMotionChanged',
  boldText: 'boldTextChanged',
  reduceTransparency: 'reduceTransparencyChanged',
  // iOS Increase Contrast (React Native's darker system colours).
  increaseContrast: 'darkerSystemColorsChanged',
  screenReader: 'screenReaderChanged',
  accessibilityService: 'accessibilityServiceChanged',
};

type Listener = (value: unknown) => void;

const settings: Record<FakeSetting, boolean> = {
  reduceMotion: false,
  boldText: false,
  reduceTransparency: false,
  increaseContrast: false,
  screenReader: false,
  accessibilityService: false,
};
const listeners = new Map<string, Set<Listener>>();
const announcements: string[] = [];
const focused: unknown[] = [];

type Mutable = Record<string, unknown>;

/** Writes the fake's implementations onto the AccessibilityInfo object the code under test imports. */
export function installFakeAccessibilityInfo(): void {
  const target = AccessibilityInfo as unknown as Mutable;
  target.announceForAccessibility = jest.fn((message: string) => {
    announcements.push(message);
  });
  target.announceForAccessibilityWithOptions = jest.fn((message: string) => {
    announcements.push(message);
  });
  target.sendAccessibilityEvent = jest.fn(
    (node: unknown, eventType: string) => {
      if (eventType === 'focus') {
        focused.push(node);
      }
    },
  );
  target.isReduceMotionEnabled = jest.fn(() =>
    Promise.resolve(settings.reduceMotion),
  );
  target.isBoldTextEnabled = jest.fn(() => Promise.resolve(settings.boldText));
  target.isReduceTransparencyEnabled = jest.fn(() =>
    Promise.resolve(settings.reduceTransparency),
  );
  target.isDarkerSystemColorsEnabled = jest.fn(() =>
    Promise.resolve(settings.increaseContrast),
  );
  target.isScreenReaderEnabled = jest.fn(() =>
    Promise.resolve(settings.screenReader),
  );
  target.isAccessibilityServiceEnabled = jest.fn(() =>
    Promise.resolve(settings.accessibilityService),
  );
  target.addEventListener = jest.fn((event: string, listener: Listener) => {
    const set = listeners.get(event) ?? new Set<Listener>();
    set.add(listener);
    listeners.set(event, set);
    return {remove: () => set.delete(listener)};
  });
}

export const fakeAccessibilityInfo: {
  /** Every string passed to announceForAccessibility / announceForAccessibilityWithOptions, in order. */
  announcements: string[];
  /** Every view passed to sendAccessibilityEvent(view, 'focus'), in order (useAccessibilityFocus and friends). */
  focused: unknown[];
  /** Clears announcements, listeners and settings (run before every test by setup.ts). */
  reset(): void;
  /** Sets a system setting and notifies its change listeners inside act(). */
  set(setting: FakeSetting, on: boolean): void;
} = {
  announcements,
  focused,
  reset() {
    announcements.length = 0;
    focused.length = 0;
    listeners.clear();
    for (const key of Object.keys(settings) as FakeSetting[]) {
      settings[key] = false;
    }
  },
  set(setting, on) {
    settings[setting] = on;
    act(() => {
      for (const listener of listeners.get(EVENTS[setting]) ?? []) {
        listener(on);
      }
    });
  },
};

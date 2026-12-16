// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Platform switch for library tests. Runs a body with `Platform.select` answering for
 * one platform, so a test can assert the iOS and the Android branch of a choice made at render time (the role and
 * value helpers in src/internal/platformRoles). Module-level constants (MIN_TOUCH_TARGET) keep the default platform's
 * value, and `Platform.OS` is unchanged; a split component's platform file still needs `jest.doMock` in an isolated
 * registry (rn-library.md section 8.1, item 6). It checks what the code asks React Native for, not what a device does.
 */
import {Platform} from 'react-native';

export type TestPlatform = 'ios' | 'android';

/** Runs `body` (render and assert inside it) while `Platform.select` picks `os`'s entry, else `default`. */
export function selectingPlatform<T>(os: TestPlatform, body: () => T): T {
  const pick = (spec: Record<string, unknown>) =>
    os in spec ? spec[os] : 'native' in spec ? spec.native : spec.default;
  const spy = jest
    .spyOn(Platform, 'select')
    .mockImplementation(pick as typeof Platform.select);
  try {
    return body();
  } finally {
    spy.mockRestore();
  }
}

/**
 * Draws the library's drawn menus in one platform's look for every test of the enclosing `describe` (or file):
 * `Platform.OS` is replaced before each test and restored after it. `web` is core's look (web parity: the tests that
 * pin core's row, surface, divider and heading tokens); `ios` and `android` are the platform looks
 * (src/platform/drawnMenu.ts). Only code that reads `Platform.OS` at render time follows it.
 */
export function useMenuLook(look: 'ios' | 'android' | 'web'): void {
  let restore: (() => void) | null = null;
  beforeEach(() => {
    const replaced = jest.replaceProperty(
      Platform,
      'OS',
      look as typeof Platform.OS,
    );
    restore = () => replaced.restore();
  });
  afterEach(() => {
    restore?.();
    restore = null;
  });
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Jest setup entry: the platform's native side as a plain Jest run sees it — every module absent, every view
// unregistered — put back before each test file, and, when the test framework is already installed, after each test.
// The navigation hosts' stand-ins (`mockNavigationHosts()`) are installed with it, so an app's own "renders correctly"
// test of a screen tree built with createStack / createTabs renders; a suite that checks the missing-hosts path
// calls `resetPlatformForTesting()` in the test, or opts out for the whole run with ASTRYX_NAVIGATION_DOUBLES=off (or
// false, 0, no) in the environment. A suite that installs `mockNavigationHosts()` itself keeps working (its controller replaces these).
// Usage, in the app's Jest config:
//   setupFiles: ['@astryxdesign/react-native/testing/jest-setup']           once per test file (a suite
//                                                                                           that forgot restore() does
//                                                                                           not leak into the next file)
//   setupFilesAfterEnv: ['@astryxdesign/react-native/testing/jest-setup']   also after every test (no
//                                                                                           leak between the tests of
//                                                                                           one file)
import {mockNavigationHosts, resetPlatformForTesting} from './index';

/** ASTRYX_NAVIGATION_DOUBLES set to off, false, 0 or no (any case) opts out. */
function navigationDoublesOff(): boolean {
  // Read through globalThis: this entry type-checks in an app whose TypeScript has no Node types.
  const value = (
    globalThis as {process?: {env?: {ASTRYX_NAVIGATION_DOUBLES?: string}}}
  ).process?.env?.ASTRYX_NAVIGATION_DOUBLES;
  return (
    value !== undefined &&
    ['off', 'false', '0', 'no'].includes(value.trim().toLowerCase())
  );
}

/** Everything back to the binary's (in Jest: absent), then the navigation hosts' stand-ins unless opted out. */
export function resetJestSetup(): void {
  resetPlatformForTesting();
  if (!navigationDoublesOff()) {
    mockNavigationHosts();
  }
}

resetJestSetup();
// `afterEach` exists only under setupFilesAfterEnv (and inside test files); under setupFiles this is a no-op.
if (typeof afterEach === 'function') {
  afterEach(resetJestSetup);
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Library Jest setup (setupFilesAfterEnv of the `library` project).
 * - Installs and resets the fake AccessibilityInfo (and restarts the platform's settings store on it) before every test, and forgets open sheets and sheet dismissals
 *   (platform/presentationSettle: trees are not unmounted between tests).
 * - Fails any test that logs console.error or console.warn: the gate is "no warning in the Jest output".
 *   A test that expects a development warning asserts it with its own
 *   `jest.spyOn(console, 'warn').mockImplementation(() => {})`, which replaces this guard for that call.
 * - Gives every test the platform's vector view as a plain View (`installPlainVectorViewForTesting` from the package's
 *   `./testing` entry, platform/src/testing/plainVectorView.tsx): the built-in icons are vector glyphs drawn through that
 *   view, and without it an `Icon` draws nothing and warns. A test about the absent view calls
 *   `setViewRegisteredForTesting(VECTOR_VIEW_NAME, false)` itself (the override wins); a test that reads scenes installs
 *   `createRecordingPlatform()` (test/capabilities.tsx), whose recording view wins too.
 */
import {
  fakeAccessibilityInfo,
  installFakeAccessibilityInfo,
} from './fakeAccessibilityInfo';
import {resetPresentationSettle} from '../src/platform/presentationSettle';
import {
  installPlainVectorViewForTesting,
  setAccessibilitySettingsModuleForTesting,
} from '../platform/src/testing/index';

installPlainVectorViewForTesting();

type Logged = {level: 'error' | 'warn'; message: string};
let logged: Logged[] = [];
const original = {error: console.error, warn: console.warn};

function format(args: unknown[]): string {
  return args
    .map(arg =>
      arg instanceof Error
        ? (arg.stack ?? arg.message)
        : typeof arg === 'string'
          ? arg
          : JSON.stringify(arg),
    )
    .join(' ');
}

beforeEach(() => {
  resetPresentationSettle();
  fakeAccessibilityInfo.reset();
  installFakeAccessibilityInfo();
  // The platform's one settings store follows the fake installed now (trees left mounted keep their last values).
  setAccessibilitySettingsModuleForTesting(undefined);
  logged = [];
  console.error = (...args: unknown[]) => {
    logged.push({level: 'error', message: format(args)});
  };
  console.warn = (...args: unknown[]) => {
    logged.push({level: 'warn', message: format(args)});
  };
});

afterEach(() => {
  console.error = original.error;
  console.warn = original.warn;
  if (logged.length) {
    const report = logged
      .map(entry => `console.${entry.level}: ${entry.message}`)
      .join('\n');
    logged = [];
    throw new Error(
      `The test logged ${report.split('\n').length > 1 ? 'warnings' : 'a warning'}:\n${report}`,
    );
  }
});

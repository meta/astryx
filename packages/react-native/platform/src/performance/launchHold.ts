// Copyright (c) Meta Platforms, Inc. and affiliates.

// The cold launch's two hand-offs with the Android shell activity (specs/NativeAstryxLaunch.ts), through the module's one
// handle (./module: Android only; iOS, web and Jest have none, so both are no-ops there):
// - claimFirstContentReport(): this runtime will report its first content (the router root's first render), so the shell
//   waits for it rather than letting go at the root's first content;
// - reportFirstContent(): the first screen's first content is laid out, so the activity lets the system's launch window
//   go. Once per runtime: the router's first focused screen layout or AstryxPerformance.markFirstFrame, whichever comes
//   first; later calls do nothing.
// - platformInitialURL(): the launch URL the platform read synchronously, for the router's first render.
// - LAUNCH_CONTENT_NATIVE_ID: the nativeID of the router hosts' screen content containers. The Android shell lets its
//   launch window go at the first frame in which one is mounted and laid out, without waiting for that layout to reach
//   JavaScript and come back as reportFirstContent (which stays the report for content outside the router).
// A Preview project's runtime does neither (the launch window and the launch link are the app's).
import {isProjectRuntime} from '../updates/runtime';
import {launchModule as platformLaunchModule} from './module';
import type {Spec as LaunchSpec} from '../specs/NativeAstryxLaunch';

/** The nativeID on every router host's screen content container (stack and tabs): the launch hold's native sign. */
export const LAUNCH_CONTENT_NATIVE_ID = 'astryx-launch-content';

let reported = false;
/** Tests: a stand-in for the module handle (undefined: the platform's own). */
let testModule: LaunchSpec | null | undefined;

function launchModule(): LaunchSpec | null {
  return testModule !== undefined ? testModule : platformLaunchModule;
}

let claimed = false;

/**
 * Tells the Android shell, synchronously, that this runtime will report its first content (reportFirstContent), so the
 * launch window waits for it instead of going once the React root's first content appears. The router root calls it in
 * its first render, before that render's views mount. Once per runtime; a no-op on iOS and in a Preview project.
 */
export function claimFirstContentReport(): void {
  if (claimed) {
    return;
  }
  claimed = true;
  if (isProjectRuntime()) {
    return;
  }
  try {
    launchModule()?.holdUntilFirstContent?.();
  } catch {
    // Without the word the shell lets go once the root's content appears, as an app without a reporter.
  }
}

/** Tells the Android shell the app's first content is laid out (the first call per runtime only; a no-op on iOS). */
export function reportFirstContent(): void {
  if (reported) {
    return;
  }
  reported = true;
  if (isProjectRuntime()) {
    return;
  }
  try {
    launchModule()?.firstContent?.();
  } catch {
    // The hold lets go by its own time bound.
  }
}

/**
 * The launch URL, read synchronously from the platform: a string, null (launched without one), or undefined when the
 * platform cannot say synchronously (iOS, a binary without the module, a Preview project's runtime): read it
 * asynchronously then, as `Linking.getInitialURL()`.
 */
export function platformInitialURL(): string | null | undefined {
  if (isProjectRuntime()) {
    return undefined;
  }
  const module = launchModule();
  const read = module?.initialURL;
  if (typeof read !== 'function') {
    return undefined;
  }
  try {
    const url: unknown = read.call(module);
    if (url === null || url === undefined || url === '') {
      return null;
    }
    return typeof url === 'string' ? url : undefined;
  } catch {
    return undefined;
  }
}

/** @internal Test seam: forget the once-per-runtime report and any stand-in module. */
export function resetLaunchHoldForTesting(): void {
  reported = false;
  claimed = false;
  testModule = undefined;
}

/** @internal Test seam: answer as if the platform served `module` (null: no module, as on iOS; undefined: the platform's own). */
export function setLaunchModuleForTesting(
  module: Partial<LaunchSpec> | null | undefined,
): void {
  testModule = module as LaunchSpec | null | undefined;
}

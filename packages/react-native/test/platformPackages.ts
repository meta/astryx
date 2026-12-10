// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The capability packages as the library's tests script them: what `AstryxPlatform.capability(name)` answers, through
 * the platform's `/testing` (`setCapabilityForTesting`). One map for every double (controls, gestures, media, web), so
 * a test may install several side by side; `restoreCapabilityPackages()` (or the platform's `resetPlatformForTesting()`)
 * puts the real loader back.
 */
import type {
  AstryxCapabilityModules,
  AstryxCapabilityName,
} from '../platform/src/index';
import {setCapabilityForTesting} from '../platform/src/testing/index';

let installed: Partial<Record<AstryxCapabilityName, unknown>> = {};

/** The double currently installed for `name`, if any. */
export function installedCapabilityPackage<N extends AstryxCapabilityName>(
  name: N,
): AstryxCapabilityModules[N] | undefined {
  return installed[name] as AstryxCapabilityModules[N] | undefined;
}

/** Installs the double `AstryxPlatform.capability(name)` answers (`null`: the package is not installed). */
export function scriptCapabilityPackage<N extends AstryxCapabilityName>(
  name: N,
  module: AstryxCapabilityModules[N] | null,
): void {
  installed = {...installed, [name]: module};
  setCapabilityForTesting(installed);
}

/** Removes every double (the real loader answers again). */
export function restoreCapabilityPackages(): void {
  installed = {};
  setCapabilityForTesting(undefined);
}

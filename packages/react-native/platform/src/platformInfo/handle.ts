// Copyright (c) Meta Platforms, Inc. and affiliates.

// The platform info TurboModule handle with its test override, apart from platformInfo.ts so the low-level pieces that
// read it (revisionEpoch.ts, under modules.ts) import no capability code.
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';
import {platformInfoModule} from './module';

let override: PlatformInfoSpec | null | undefined;

/** The module: the test override when one is set, else this binary's (null without one). */
export function platformInfoHandle(): PlatformInfoSpec | null {
  return override !== undefined ? override : platformInfoModule;
}

/** @internal The test override (undefined: none). */
export function platformInfoOverride(): PlatformInfoSpec | null | undefined {
  return override;
}

/** @internal Sets the test override (`undefined` restores the module, `null` simulates its absence). */
export function setPlatformInfoOverride(
  next: PlatformInfoSpec | null | undefined,
): void {
  override = next;
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The spec evolution rules' JavaScript half (README, "Spec evolution rules"): a module handle is nullable (its spec
 * reads `TurboModuleRegistry.get`), and a module's behaviour revision is `getConstants().version`. moduleVersion()
 * reads it without trusting the binary: null when the module is absent, built before versions existed (no
 * `getConstants`), or answers something that is not a number. Engines expose it as `version()`, so the library can gate
 * a behaviour on it when a probe is not enough.
 */

import {meetsRevision} from './revisionEpoch';

/** Any TurboModule handle that may carry the version constant. */
export interface VersionedModule {
  readonly getConstants?: () => unknown;
}

/** The module's `getConstants().version`, or null (absent, older than versions, or unreadable). Never throws. */
export function moduleVersion(
  module: VersionedModule | null | undefined,
): number | null {
  if (
    module === null ||
    module === undefined ||
    typeof module.getConstants !== 'function'
  ) {
    return null;
  }
  try {
    const constants = module.getConstants() as
      {version?: unknown} | null | undefined;
    const version = constants?.version;
    return typeof version === 'number' && Number.isFinite(version)
      ? version
      : null;
  } catch {
    return null;
  }
}

/**
 * Whether the module has the behaviour an epoch-0 binary counts from `version` (false when it is absent or
 * unversioned): any present module on a binary of this package, `version` or later on an earlier binary (revisionEpoch.ts).
 */
export function hasModuleVersion(
  module: VersionedModule | null | undefined,
  version: number,
): boolean {
  return meetsRevision(moduleVersion(module), version);
}

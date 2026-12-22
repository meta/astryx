// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The behaviour revision of the module a platform object calls, for the library's own readers (the platform status, the
 * contract runner, revision-gated behaviour): what the object reports, or, where it reports none, 1 when it is available
 * (a binary built from this package answers 1 for every module: contract revisions stay at 1) and null otherwise. Not an
 * app API: apps ask for a behaviour by name (`AstryxPlatformInfo.contractFeatures`). No entry exports it.
 */
import type {AstryxCapability} from './capability';

export function capabilityRevision(
  api: Pick<AstryxCapability<string>, 'isAvailable'>,
): number | null {
  const reported = (api as {version?: () => number | null}).version;
  if (typeof reported === 'function') {
    return reported.call(api);
  }
  return api.isAvailable() ? 1 : null;
}

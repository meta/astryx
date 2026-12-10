// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The revision epoch of the binary this JavaScript runs on, and the one rule every revision gate in the package uses.
 *
 * Contracts take no revision bumps: a contract change changes its spec, and a behaviour gained after the revision-1
 * baseline is a named contract feature (below). Every contract of this package is
 * at revision 1 (`"revisionEpoch": 1` in contracts.json), and a binary built from it reports 1 for every module and
 * component (epoch 1). Binaries built from the earlier packages (rc.47 and before, epoch 0) report the numbers their
 * specs counted then, and a project host from such a build still runs projects made with this package. So a gate reads:
 *   - an epoch-1 binary: a module or component that is present (revision 1 or more) has every behaviour this
 *     JavaScript uses;
 *   - an epoch-0 binary: its revision must reach the number the earlier packages counted for that behaviour (the
 *     `legacy` argument: those numbers are frozen, never extended).
 * A binary is epoch 1 when AstryxPlatformInfo reports version 1 and lists its components in its constants: epoch-0
 * binaries list them there only from AstryxPlatformInfo 3 on.
 *
 * A behaviour a contract gains after the revision-1 baseline is a named contract feature (platform/contracts/features.json):
 * an epoch-1 binary lists the ones it has in AstryxPlatformInfo's `contractFeatures` constant (`AstryxStackHost.pop-start`),
 * and `hasContractFeature` reads it; an epoch-0 binary answers by the caller's frozen rule. A missing feature never makes
 * the JavaScript do the wrong thing silently: the caller falls back or refuses (`unsupported`), and
 * `warnMissingContractFeature` says so once, in development and in Release.
 */
import type {
  ContractFeatures,
  ContractWithFeatures,
} from './contractFeatures.generated';
import {platformInfoHandle} from './platformInfo/handle';
import type {Spec as PlatformInfoSpec} from './specs/NativeAstryxPlatformInfo';

/** This package's revision epoch (contracts.json `revisionEpoch`). */
export const REVISION_EPOCH = 1;

let cachedFor: PlatformInfoSpec | null | undefined;
let cachedEpoch = 0;
let assumedEpoch: number | undefined;
let assumedFeatures: ReadonlySet<string> | null = null;

/**
 * @internal Test seam (`/testing`'s mockPlatform): the epoch of a fake binary that installs no platform info module
 * (undefined: none, so such a runtime reads as epoch 0).
 */
export function setAssumedRevisionEpochForTesting(
  epoch: number | undefined,
  features: readonly string[] = [],
): void {
  assumedEpoch = epoch;
  assumedFeatures = epoch === undefined ? null : new Set(features);
}

/** The epoch of the platform info module `module` reports (0 without it, or for an unreadable answer). Never throws. */
export function revisionEpochOf(
  module: PlatformInfoSpec | null | undefined,
): number {
  if (
    module === null ||
    module === undefined ||
    typeof module.getConstants !== 'function'
  )
    return 0;
  try {
    const constants = module.getConstants() as
      {version?: unknown; components?: unknown} | null | undefined;
    return constants?.version === 1 && Array.isArray(constants.components)
      ? REVISION_EPOCH
      : 0;
  } catch {
    return 0;
  }
}

/** The revision epoch of this binary: 1 for a binary built from this package, 0 for one built from an earlier package. */
export function binaryRevisionEpoch(): number {
  const module = platformInfoHandle();
  if (module === null && assumedEpoch !== undefined) return assumedEpoch;
  if (module !== cachedFor) {
    cachedFor = module;
    cachedEpoch = revisionEpochOf(module);
  }
  return cachedEpoch;
}

/**
 * Whether a revision the binary reports (`current`; null = absent or unknown) has a behaviour the earlier packages
 * counted from revision `legacy`: on an epoch-1 binary any present revision does; on an epoch-0 binary it must reach
 * `legacy`.
 */
export function meetsRevision(
  current: number | null | undefined,
  legacy: number,
): boolean {
  if (
    current === null ||
    current === undefined ||
    !Number.isFinite(current) ||
    current < 1
  )
    return false;
  if (current >= legacy) return true;
  // Above 1 is an earlier binary's own count (this package's binaries report 1): below the threshold, it lacks it.
  if (current > 1) return false;
  return binaryRevisionEpoch() >= REVISION_EPOCH;
}

let featuresFor: PlatformInfoSpec | null | undefined;
let cachedFeatures: ReadonlySet<string> | null = null;

/** The named contract features the binary reports (`<Contract>.<feature>`), or null without the list (an epoch-0 binary, no module). */
export function contractFeatures(): ReadonlySet<string> | null {
  const module = platformInfoHandle();
  if (module === null && assumedEpoch !== undefined) return assumedFeatures;
  if (module !== featuresFor) {
    featuresFor = module;
    cachedFeatures = null;
    try {
      const list = (
        module?.getConstants?.() as
          {contractFeatures?: unknown} | null | undefined
      )?.contractFeatures;
      if (Array.isArray(list))
        cachedFeatures = new Set(
          list.filter((name): name is string => typeof name === 'string'),
        );
    } catch {
      cachedFeatures = null;
    }
  }
  return cachedFeatures;
}

/**
 * Whether the binary has `contract`'s named `feature`: on an epoch-1 binary, whether its `contractFeatures` list names it
 * (a binary without the list has none); on an epoch-0 binary, `legacy()` (the frozen rule of the earlier packages: a
 * revision threshold, a method probe), false without one. Both names are typed from platform/contracts/features.json
 * (contractFeatures.generated.ts), so a misspelt feature is a compile error.
 */
export function hasContractFeature<C extends ContractWithFeatures>(
  contract: C,
  feature: ContractFeatures[C],
  legacy?: () => boolean,
): boolean {
  if (binaryRevisionEpoch() >= REVISION_EPOCH)
    return contractFeatures()?.has(`${contract}.${feature}`) ?? false;
  try {
    return legacy ? legacy() : false;
  } catch {
    return false;
  }
}

const warnedFeatures = new Set<string>();

/**
 * Whether this runtime is a project inside the host app's Preview, whose binary the developer does not build: the
 * same signals as src/platform/hosts/previewProject.ts (the project entry's marker, the host's prelude marker, the
 * host's inspector channel), read here so this module keeps no dependency on the library's sources.
 */
function runsInPreview(): boolean {
  const scope = globalThis as {
    __astryxPreviewProject?: unknown;
    __astryxPreviewPrelude?: unknown;
    __astryxInspectHost?: unknown;
  };
  const marker = scope.__astryxPreviewPrelude as
    {version?: unknown} | null | undefined;
  return (
    scope.__astryxPreviewProject === true ||
    (typeof marker === 'object' &&
      marker !== null &&
      typeof marker.version === 'number') ||
    typeof scope.__astryxInspectHost === 'function'
  );
}

/**
 * One warning per feature and process, in development and in Release: the binary lacks it, what happens instead, and
 * the way to a binary that has it for the host the code runs in (an app the developer builds, or the host app's
 * Preview, which they update instead).
 */
export function warnMissingContractFeature<C extends ContractWithFeatures>(
  contract: C,
  feature: ContractFeatures[C],
  instead: string,
): void {
  const key = `${contract}.${feature}`;
  if (warnedFeatures.has(key)) return;
  warnedFeatures.add(key);
  const remedy = runsInPreview()
    ? 'Update the host app to its current version.'
    : 'Rebuild the app with the current package.';
  console.warn(`[astryx] This binary lacks ${key}: ${instead}. ${remedy}`);
}

/** Tests: forget the warnings already given. */
export function resetContractFeatureWarningsForTesting(): void {
  warnedFeatures.clear();
}

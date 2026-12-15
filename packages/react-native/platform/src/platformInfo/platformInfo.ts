// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPlatformInfo`: what this binary has — each native component's revision, the
 * per-platform differences as data (`features`), the self-checks of the private touchpoints the package leans on
 * (`compat`), and the calling runtime's namespace. `get()` asks native once and keeps the answer; `supports(name)` reads
 * a feature from it over the closed `PlatformFeature` union — true or false once `get()` has answered, null while
 * the answer is unknown (before `get()`, without the module, or a name this binary does not report). Never rejects.
 *
 *   AstryxPlatformInfo.app;          // {version: '1.4.0', build: '212', identifier: 'com.example.app'} (constants, synchronous)
 *   AstryxPlatformInfo.capabilities; // ['camera', 'pdf'] — the native code this binary links; null before the list
 *   const info = await AstryxPlatformInfo.get();
 *   if (info.ok && AstryxPlatformInfo.supports('files.shareCompletion') === false) showShareOpenedNote();
 *   AstryxPlatformInfo.launch;       // {processStartedAt: 1794466760123, isPrewarmed: false} (revision 5; null in a Preview project)
 *
 * The launch value (revision 5) is an on-device number for a diagnostics screen: nothing here sends it anywhere.
 *
 * `features` is the machine-readable probe for a platform or device limit (src/result.ts: such a limit is a module
 * reason, never the binary-age `unsupported`). The synchronous members (`app`, `capabilities`, `version()`) read the
 * constants and never throw: null where the module is absent or the constants cannot be read.
 */
import type {AstryxCapability} from '../capability';
import {PLATFORM_FEATURES} from '../contractFeatures.generated';
import type {PlatformFeature} from '../contractFeatures.generated';
import {linkedCapabilities} from '../capabilityLink';
import {moduleVersion} from '../modules';
import {
  contractFeatures as binaryContractFeatures,
  meetsRevision,
} from '../revisionEpoch';
import {callNative, failed, failureFrom, list, num, str} from '../nativeCall';
import type {AstryxFailure, AstryxResult} from '../result';
import type {Spec as PlatformInfoSpec} from '../specs/NativeAstryxPlatformInfo';
import {PLATFORM_PACKAGE_VERSION} from '../packageVersion';
import {
  platformInfoHandle,
  platformInfoOverride,
  setPlatformInfoOverride,
} from './handle';

export type {
  ContractFeature,
  PlatformFeature,
} from '../contractFeatures.generated';

export interface PlatformInfo {
  readonly platform: 'ios' | 'android';
  /** `app`, or a Preview project's namespace (`preview-…`); '' when the binary named none (an unbound runtime is never dressed as the app). */
  readonly namespace: string;
  /**
   * Native component name → its behaviour revision in this binary. A name is present only where its view is registered in
   * this binary. The platform's app-shell classes report here too (`AstryxSceneDelegate`, `AstryxReactActivity`): a
   * binary on a generated shell lists them.
   */
  readonly components: Readonly<Record<string, number>>;
  readonly features: ReadonlyArray<{
    readonly name: string;
    readonly isSupported: boolean;
    readonly note: string;
  }>;
  readonly compat: ReadonlyArray<{
    readonly name: string;
    readonly isOk: boolean;
    readonly note: string;
  }>;
}

export type PlatformInfoResult = AstryxResult<{info: PlatformInfo}>;

/** Every platform feature name, sorted (`PLATFORM_FEATURES` of contractFeatures.generated.ts). */
export const PLATFORM_FEATURE_NAMES: readonly PlatformFeature[] =
  PLATFORM_FEATURES;

/** The host app's own version (iOS `CFBundleShortVersionString` / Android `versionName`), build, identifier and install time. */
export interface PlatformAppInfo {
  readonly version: string;
  readonly build: string;
  readonly identifier: string;
  /**
   * When this binary was installed, ISO 8601 in UTC (platform info revision 4; iOS: the bundle container's creation date,
   * which every install or update creates afresh; Android: `PackageInfo.lastUpdateTime`). Undefined on a revision-3
   * binary, when this binary could not read the date, and in a Preview project's runtime.
   */
  readonly installedAt?: string;
}

/** When this process started (platform info revision 5): what a launch time counts from. */
export interface PlatformLaunchInfo {
  /**
   * When the kernel started this process, epoch milliseconds (the `Date.now()` clock): iOS `kinfo_proc.p_starttime`,
   * Android `Process.getStartElapsedRealtime()` placed on the wall clock. `Date.now() - processStartedAt` is the time
   * since; a wall-clock change in between skews it. When `isPrewarmed` is true this is the PREWARM time, not the
   * person's tap: never compute an open time from it then (see `isPrewarmed`).
   */
  readonly processStartedAt: number;
  /**
   * iOS ran the process ahead of the person opening the app (prewarming, `ActivePrewarm`): its start can be minutes or
   * hours before the launch, so count a prewarmed launch from a later instant — the first window, as a native reference
   * app does, or a JavaScript-side mark such as React Native's startup — never from `processStartedAt`.
   * The platform derives no open duration itself. Always false on Android.
   */
  readonly isPrewarmed: boolean;
}

let cached: PlatformInfo | null = null;
const module = (): PlatformInfoSpec | null => platformInfoHandle();

/** @internal The test override, for capabilityLink.ts (undefined: none). */
export {platformInfoOverride};

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence); forgets the answer. */
export function setPlatformInfoModuleForTesting(
  next: PlatformInfoSpec | null | undefined,
): void {
  setPlatformInfoOverride(next);
  cached = null;
}

type Row = Readonly<Record<string, unknown>>;

// `supports` answers `boolean | null` here (unknown until `get()` has answered), so the capability shape's own
// `supports?(feature): boolean` is left out of the intersection.
/** The shape of `AstryxPlatformInfo` (what apps program against; `/testing` ships `mockPlatformInfo()` for it). */
export interface AstryxPlatformInfoApi extends Omit<
  AstryxCapability,
  'supports'
> {
  /** The host app's version, build, identifier and (revision 4) install time (synchronous, from the constants); null without the module, or when the constants cannot be read. */
  readonly app: PlatformAppInfo | null;
  /**
   * The capabilities whose native code this binary links (synchronous, from the version-2 `capabilities`
   * constant): `['camera', 'pdf']`, `[]` for core only; null without the module or on a binary before the list (the first
   * release, which linked every capability — `AstryxPlatform.linkState(name)` answers `linked` for it). For diagnostics
   * and a status screen; a caller gating one capability asks `AstryxPlatform.linkState(name)`.
   */
  readonly capabilities: readonly string[] | null;
  /**
   * The named contract features this binary has (synchronous, from the constants), sorted: behaviours a contract gained
   * after its revision-1 baseline, as `<Contract>.<feature>` (`'AstryxStackHost.pop-start'`; the names this package
   * declares are the `ContractFeature` type). How to ask whether this binary has a behaviour, where `version()` answers
   * 1 for every module of this package. A newer binary may list names this package does not know. null without the
   * module and on an epoch-0 binary (one without named features).
   */
  readonly contractFeatures: readonly string[] | null;
  /** This JavaScript package's version (its package.json `version`), with or without the native module. */
  readonly packageVersion: string;
  get(): Promise<PlatformInfoResult>;
  /**
   * A feature's `isSupported` from the last `get()` answer; null while unknown (before `get()`, without the module, or
   * a name this binary does not report).
   */
  supports(name: PlatformFeature): boolean | null;
  /**
   * A native component's behaviour revision, synchronously: from the constants (module version 3+), else from the last
   * `get()` answer; null while unknown (an older binary before `get()`, without the module, or a component this binary
   * does not have).
   */
  componentRevision(name: string): number | null;
  /** Whether `name` has the behaviour an epoch-0 binary counts from revision `min` (revisionEpoch.ts); false while unknown. */
  hasComponentRevision(name: string, min: number): boolean;
  /**
   * When this process started (synchronous, from the revision-5 constants); null without the module, on an older binary,
   * when the kernel did not answer, and in a Preview project's runtime.
   */
  readonly launch: PlatformLaunchInfo | null;
}

export const AstryxPlatformInfo: AstryxPlatformInfoApi = {
  isAvailable: () => module() !== null,
  packageVersion: PLATFORM_PACKAGE_VERSION,
  get app(): PlatformAppInfo | null {
    const current = module();
    if (current === null || typeof current.getConstants !== 'function') {
      return null;
    }
    let raw: Readonly<Record<string, unknown>> | undefined;
    try {
      raw = (
        current.getConstants() as
          {app?: Readonly<Record<string, unknown>>} | null | undefined
      )?.app;
    } catch {
      return null;
    }
    if (raw === null || typeof raw !== 'object') {
      return null;
    }
    const installedAt = str(raw.installedAt);
    return {
      version: str(raw.version),
      build: str(raw.build),
      identifier: str(raw.identifier),
      ...(installedAt !== '' ? {installedAt} : {}),
    };
  },
  get capabilities(): readonly string[] | null {
    return linkedCapabilities() ?? null;
  },
  get contractFeatures(): readonly string[] | null {
    const features = binaryContractFeatures();
    return features === null ? null : [...features].sort();
  },
  get launch(): PlatformLaunchInfo | null {
    const current = module();
    if (current === null || typeof current.getConstants !== 'function') {
      return null;
    }
    let raw: Readonly<Record<string, unknown>> | undefined;
    try {
      raw = (
        current.getConstants() as
          {launch?: Readonly<Record<string, unknown>>} | null | undefined
      )?.launch;
    } catch {
      return null;
    }
    if (raw === null || typeof raw !== 'object') {
      return null;
    }
    const processStartedAt = num(raw.processStartedAt);
    return processStartedAt > 0
      ? {processStartedAt, isPrewarmed: raw.isPrewarmed === true}
      : null;
  },
  async get() {
    if (cached !== null) {
      return {ok: true, info: cached};
    }
    const raw = await callNative(module(), 'getInfo', {});
    if (failed(raw)) {
      return raw as AstryxFailure<never>;
    }
    if (str(raw?.status) !== 'ok') {
      return failureFrom<never>(raw, new Set(['error']));
    }
    const components: Record<string, number> = {};
    for (const row of list(raw?.components) as Row[]) {
      if (str(row?.name)) {
        components[str(row?.name)] = num(row?.revision);
      }
    }
    const info: PlatformInfo = {
      platform: str(raw?.platform) === 'android' ? 'android' : 'ios',
      // The namespace is what the binary says ('' from a binary that named none), never dressed up as `app`: an unbound runtime never looks like the app.
      namespace: str(raw?.namespace),
      components,
      features: (list(raw?.features) as Row[])
        .filter(row => str(row?.name))
        .map(row => ({
          name: str(row?.name),
          isSupported: row?.isSupported === true,
          note: str(row?.note),
        })),
      compat: (list(raw?.compat) as Row[])
        .filter(row => str(row?.name))
        .map(row => ({
          name: str(row?.name),
          isOk: row?.isOk === true,
          note: str(row?.note),
        })),
    };
    cached = info;
    return {ok: true, info};
  },
  supports(name) {
    const feature = cached?.features.find(entry => entry.name === name);
    return feature === undefined ? null : feature.isSupported;
  },
  componentRevision(name) {
    const current = module();
    if (current === null) {
      return null;
    }
    let rows: unknown;
    try {
      rows = (current.getConstants() as {components?: unknown}).components;
    } catch {
      rows = undefined;
    }
    if (Array.isArray(rows)) {
      for (const row of rows as Row[]) {
        if (str(row?.name) === name) {
          return num(row?.revision);
        }
      }
      return null;
    }
    const known = cached?.components[name];
    return known === undefined ? null : known;
  },
  hasComponentRevision(name, min) {
    return meetsRevision(AstryxPlatformInfo.componentRevision(name), min);
  },
};

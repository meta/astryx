// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the platform's info module (ios/AstryxPlatformInfo.mm; android/…/AstryxPlatformInfoModule.kt): one
 * place a binary says what it has — each native component's behaviour revision, the per-platform differences as data
 * (`features`: what a capability does on this platform, so docs and an Android engine profile read one list), the
 * self-checks of the private React Native, UIKit and Android touchpoints the package leans on (`compat`), and the calling
 * runtime's namespace (`app`, or a Preview project's). The wrapper is `AstryxPlatformInfo` in src/platformInfo.ts;
 * AstryxWebViewInfo's revision is one of the components here (that module stays for older JavaScript).
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-09.
 * Stability: exploration.
 *
 * What it carries: `getInfo`, the `app` constants; the `capabilities` constant (the capabilities whose native code
 * this binary links, comma-separated); `components` in `getConstants()` too, the same list `getInfo` answers, so a
 * caller reads a component's revision synchronously (`componentRevision`); `app.installedAt`: when this binary was
 * installed, ISO 8601 in UTC (iOS: the creation date of the bundle container, the .app's parent, which every install,
 * update and development reinstall creates afresh — the .app itself may carry the archive's dates and is the fallback;
 * Android: `PackageInfo.lastUpdateTime`, which every install or update sets — not `firstInstallTime`, which survives
 * updates), for an update check that compares a build's publish time with its install time; a revision-3 binary
 * reports no installedAt (undefined); a revision-4 binary reports '' when it cannot read the date, and '' to a Preview
 * project's runtime (the host's install time is not a project's to read); `launch` in `getConstants()`
 * (`processStartedAt`: when the kernel started this process, epoch milliseconds — iOS `kinfo_proc.p_starttime` from
 * `sysctl`, Android `Process.getStartElapsedRealtime()` on the wall clock; `isPrewarmed`: iOS ran the process ahead of
 * the person opening the app, `ActivePrewarm`, always false on Android), `getMemory` (the process's memory now in
 * bytes, each platform's own measure and not comparable across them: iOS `task_vm_info.phys_footprint`, Android
 * `Debug.MemoryInfo.getTotalPss()`), `getBundleSize` (the installed app's size on disk in bytes: iOS the allocated
 * size of the .app's files, Android the base and split APKs' lengths) and the `dailyMetrics.systemReport` feature row;
 * a Preview project's runtime gets no `launch`, and both methods answer it `not-allowed` (the host's process and
 * install are not a project's to read). Every method is optional (R3), takes one request object (R4) and resolves
 * `{status: 'ok' | 'error', reason, message}` (R5, R11).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type PlatformInfoRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type PlatformComponent = {
  /** The native component's name (`AstryxWebView`). */
  name: string;
  /** Its behaviour revision in this binary (the latest number in its spec's version history). */
  revision: number;
};

export type PlatformFeature = {
  /** `<capability>.<behaviour>` (`authSession.prefersEphemeral`). */
  name: string;
  /** Whether this platform does it. */
  isSupported: boolean;
  /** What it does instead, or how it differs (for docs and the engine's per-platform profile). */
  note: string;
};

export type PlatformCompatCheck = {
  /** The touchpoint (`legacyEventObserverRoute`). */
  name: string;
  /** Whether it is present and behaves as the package expects in this binary. */
  isOk: boolean;
  note: string;
};

export type PlatformInfoResult = {
  /** `ok` or `error`. */
  status: string;
  /** `ios` or `android`. */
  platform: string;
  /** The calling runtime's namespace: `app`, or a Preview project's (`preview-…`). */
  namespace: string;
  components: ReadonlyArray<PlatformComponent>;
  features: ReadonlyArray<PlatformFeature>;
  compat: ReadonlyArray<PlatformCompatCheck>;
  reason: string;
  message: string;
};

/** Version 5: when this process started (`getConstants().launch`). */
export type PlatformLaunch = {
  /** When the kernel started this process: epoch milliseconds (the wall clock, as `Date.now()`). */
  processStartedAt: number;
  /** iOS prewarmed the process before the person opened the app (`ActivePrewarm`): count the launch from a later instant. Always false on Android. */
  isPrewarmed: boolean;
};

/** Version 5: `getMemory` and `getBundleSize`'s answer. */
export type PlatformMeasureResult = {
  /** `ok` or `error`. */
  status: string;
  /** The measure in bytes (0 unless `ok`). */
  bytes: number;
  /** What was measured: `phys-footprint` or `bundle-allocated` (iOS), `total-pss` or `apk-files` (Android). */
  measure: string;
  /** '' when `ok`; `unavailable` (the system did not answer) or the common `not-allowed` (a Preview project's runtime). */
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): this module's behaviour revision (see the history above). `app`: the host app's own
   * version (iOS `CFBundleShortVersionString`, Android `versionName`), build (iOS `CFBundleVersion`, Android
   * `versionCode` as a string) and identifier (bundle identifier / package name), for an update check or an About screen;
   * version 4 adds `installedAt`, when this binary was installed (ISO 8601 in UTC; '' when the date cannot be read, and
   * '' in a Preview project's runtime); version 5 adds `launch`, when this process started (absent in a Preview project's
   * runtime).
   */
  getConstants(): {
    version: number;
    app: {
      version: string;
      build: string;
      identifier: string;
      installedAt?: string;
    };
    /** The capabilities this binary links (opted in per app), comma-separated and sorted (`camera,pdf`; '' = core only). Version 2+. */
    capabilities?: string;
    /** Version 3: each native component's behaviour revision (as `getInfo().components`). */
    components?: ReadonlyArray<PlatformComponent>;
    /** Version 5: when this process started; absent in a Preview project's runtime. */
    launch?: PlatformLaunch;
    /**
     * The named contract features this binary has, `<Contract>.<feature>` (`AstryxStackHost.pop-start`), sorted:
     * behaviours added after the contracts' revision-1 baseline (platform/contracts/features.json), asked for by name.
     */
    contractFeatures?: ReadonlyArray<string>;
  };
  getInfo?(request: PlatformInfoRequest): Promise<PlatformInfoResult>;
  /** Version 5: the process's memory now (iOS `phys_footprint`, Android total PSS), in bytes. */
  getMemory?(request: PlatformInfoRequest): Promise<PlatformMeasureResult>;
  /** Version 5: the installed app's size on disk (iOS the .app's allocated size, Android base + split APKs), in bytes; read off the main thread. */
  getBundleSize?(request: PlatformInfoRequest): Promise<PlatformMeasureResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxPlatformInfo');

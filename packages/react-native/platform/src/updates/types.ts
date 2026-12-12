// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The types of `@astryxdesign/react-native/updates`: what an update provider implements, what it answers, and what
 * `AstryxUpdates` / `useAppUpdate` give the app. The platform holds no network code and knows no build source: the app
 * (or an extension package) registers one `UpdateProvider`, whose `check(running)` asks its own source whether a newer
 * build exists and where it installs from. Every answer is one `AstryxResult` (src/result.ts).
 */
import type {AstryxResult} from '../result';

/**
 * The reasons a provider answers besides the common ones (src/result.ts):
 * - `no-answer`: nothing came back (offline, a sign-in not restored yet) — `useAppUpdate` retries, bounded, then waits
 *   for the next return to the foreground;
 * - `unavailable`: the source cannot answer for this app or build right now (no entry for this platform, an unknown app)
 *   — no retry until the next foreground;
 * - `refused`: the source answered no (authentication, permission) — no retry until the next foreground; never shown as
 *   an error.
 */
export type UpdateCheckReason = 'no-answer' | 'unavailable' | 'refused';

/**
 * The reasons `AstryxUpdates` adds to a provider's: `no-provider` (nothing registered), `unsupported-url` (an
 * `installUrl` that is not https: the platform never offers or opens one), `no-offer` (`install()`, or the hook's
 * `dismiss()`, with nothing offered), `invalid-version` (`dismiss('')`). A Preview project's runtime answers the common
 * `not-allowed`.
 */
export type UpdatesReason =
  | UpdateCheckReason
  | 'no-provider'
  | 'unsupported-url'
  | 'no-offer'
  | 'invalid-version';

/** What `check` hands the provider about this binary (from `AstryxPlatformInfo.app`); null where the binary cannot say. */
export interface RunningApp {
  readonly platform: 'ios' | 'android';
  /** Bundle identifier (iOS) / package name (Android). */
  readonly identifier: string | null;
  /** `CFBundleShortVersionString` / `versionName`. */
  readonly version: string | null;
  /** `CFBundleVersion` / `versionCode`, as the binary reports it (a string; the provider parses it when it is numeric). */
  readonly build: string | null;
  /** When this binary was installed, ISO 8601 (`AstryxPlatformInfo.app.installedAt`, platform info revision 4); null on an older binary. */
  readonly installedAt: string | null;
}

/** A newer build to offer: `version` (what "Not now" is kept against) and the https `installUrl` the system opens. */
export interface UpdateOffer {
  readonly available: true;
  /** The provider's id of the newer build: the number in the app's copy and the key "Not now" remembers. */
  readonly version: string;
  /** https only, a plain authority. The system opens it (`AstryxUpdates.install()`); the provider documents whose origins it returns. */
  readonly installUrl: string;
  /** Release notes, when the source has them. */
  readonly notes?: string;
  /** When the newer build was published, ISO 8601. */
  readonly publishedAt?: string;
  /**
   * How the provider decided: the newer build's number is above `running.build` (`build`), or it was published after
   * `running.installedAt` (`install-time`: a build without a comparable number, such as a development install). The app
   * picks its copy from it; the platform and the provider carry no words.
   */
  readonly basis?: 'build' | 'install-time';
}

/**
 * A provider's answer: `{available: false}` is "nothing newer"; an `UpdateOffer` names the newer build. The platform
 * reads an available answer without a version as `error`, and one whose `installUrl` is not https as `unsupported-url`:
 * neither is offered.
 */
export type UpdateCheck = {readonly available: false} | UpdateOffer;

/** What `UpdateProvider.check` resolves. */
export type UpdateCheckResult = AstryxResult<UpdateCheck, UpdateCheckReason>;

/** What the app or an extension registers: "is there a newer build, and where does it install from?" */
export interface UpdateProvider {
  /** The provider's own name (opaque to the platform; named in diagnostics only). */
  readonly id: string;
  /** Never throws (a rejection or a throw is read as the common reason `error`). The fetch, if any, is the provider's. */
  check(running: RunningApp): Promise<UpdateCheckResult>;
}

/** `AstryxUpdates.check()`'s result: the provider's answer, or the platform's own reason. */
export type UpdatesCheckResult = AstryxResult<UpdateCheck, UpdatesReason>;
/** `AstryxUpdates.install()`'s result: `ok` once the system browser was asked to open the offer's `installUrl`. */
export type InstallUpdateResult = AstryxResult<
  Record<never, never>,
  UpdatesReason
>;
/** `AstryxUpdates.dismiss(version)`'s result. */
export type DismissUpdateResult = AstryxResult<
  Record<never, never>,
  UpdatesReason
>;

/** `useAppUpdate`'s timing (the defaults are the hourly check with bounded retries). */
export interface UseAppUpdateOptions {
  /** How long a real answer (anything but `no-answer`) holds before the next foreground checks again. Default one hour. */
  readonly recheckMs?: number;
  /** The wait between retries after `no-answer`. Default 10 s. */
  readonly retryMs?: number;
  /** How many retries after `no-answer` before waiting for the next foreground. Default 6. */
  readonly retries?: number;
}

/** What `useAppUpdate` returns. */
export interface AppUpdateState {
  /** The newer build to offer: the last available answer whose version is not dismissed; null otherwise. */
  readonly offer: UpdateOffer | null;
  /** A check (or a retry) is in flight. */
  readonly isChecking: boolean;
  /** The last `check` answer this launch, or null before the first. */
  readonly lastResult: UpdatesCheckResult | null;
  /** Checks now, whatever the hourly hold (an About screen's "Check for updates"). */
  checkNow(): Promise<UpdatesCheckResult>;
  /** "Not now" for `offer.version`: the offer goes and stays away until a different version is offered. */
  dismiss(): Promise<DismissUpdateResult>;
  /** Opens `offer.installUrl` with the system browser (https only). */
  install(): Promise<InstallUpdateResult>;
}

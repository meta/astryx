// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the crash reports TurboModule (ios/crash/AstryxCrashReports.mm): the app's own crash reports, kept on
 * the device until the app clears them. The wrapper is `AstryxCrashReports` in src/crashReports/crashReports.ts.
 *
 * Owner: @astryxdesign/react-native (platform core). Platforms: iOS (Android has no native side yet: the wrapper answers
 * `no-module`). Since: 2026-11-10. Stability: exploration.
 *
 * Off unless the app declares `AstryxCrashReports` = YES (Bool) in its Info.plist: nothing is installed or written
 * otherwise. When on, three sources write one report each:
 * - `metrickit`: MetricKit's crash diagnostics (MXCrashDiagnostic), delivered on a later launch, as MetricKit's own JSON
 *   (exception type and code, signal, termination reason, the call-stack tree as binary images and offsets);
 * - `exception`: an uncaught Objective-C exception (name, reason, symbolicated call stack), written before the
 *   previous handler runs;
 * - `signal`: a fatal signal (SIGSEGV, SIGBUS, SIGABRT, SIGILL, SIGFPE, SIGTRAP), written by the signal handler itself
 *   with async-signal-safe calls only (the signal and the raw return addresses as hex, after a header with the main
 *   image's UUID, load address and slide, into a file opened at launch), turned into a report on the next launch with
 *   main-image offsets for the build's dSYM. The crash is handed on unchanged (a hardware fault faults again under the
 *   previous action), so the system's report and MetricKit keep the original exception.
 * Records are kept 14 days (removed at launch by their `time`; a record's content is never cut). Only the app's own
 * runtime reads them: a Preview project's runtime gets `not-allowed`.
 *
 * What it carries: The first release. Every method is optional (R3), takes one request object (R4) and resolves
 * `{status: 'ok' | 'error', reason, message}` (R5, R11).
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type CrashReportsRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type CrashReportsClearRequest = {
  /** The reports to remove, by id; empty or absent: every report. */
  ids?: ReadonlyArray<string>;
};

export type CrashReportRecord = {
  /** Stable for the report's life on the device (its file name). */
  id: string;
  /** `metrickit`, `exception` or `signal`. */
  source: string;
  /** When it happened (for MetricKit, its payload window's start: the earliest it can have happened), ms since the epoch. */
  time: number;
  /** The app's version and build when it happened (Info.plist), '' when unknown. */
  version: string;
  build: string;
  /** One line that names the crash (`EXC_BAD_ACCESS (SIGSEGV)`, `NSInvalidArgumentException`). */
  signature: string;
  /** The whole report as the source wrote it (MetricKit's JSON, or text); never truncated. */
  detail: string;
};

export type CrashTestRequest = {
  /** `segv` (a write to an unmapped address), `abort`, or `exception` (an uncaught Objective-C exception). */
  kind: string;
};

export type CrashTestResult = {
  status: string;
  reason: string;
  message: string;
};

export type CrashReportsListResult = {
  status: string;
  reports: ReadonlyArray<CrashReportRecord>;
  /** Where the reporters stand now, one line (installed; each signal's action and the exception handler still ours or not; the last run's signal file size); for diagnostics screens. */
  diagnostics?: string;
  reason: string;
  message: string;
};

export type CrashReportsClearResult = {
  status: string;
  /** How many reports were removed. */
  removed: number;
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): this module's behaviour revision (see the history above). `isEnabled`: whether the
   * app declared `AstryxCrashReports` and the reporters are installed.
   */
  getConstants(): {version: number; isEnabled: boolean};
  /** Every report on the device, oldest first. */
  list?(request: CrashReportsRequest): Promise<CrashReportsListResult>;
  /** Removes the given reports (or all of them). */
  clear?(request: CrashReportsClearRequest): Promise<CrashReportsClearResult>;
  /**
   * TEST builds only: crashes the app on purpose, shortly after resolving, so a crash path can be checked end to end. A
   * no-op answering `unsupported` unless the app's Info.plist also has `AstryxCrashReportsTestTrigger` = YES (a Bool a
   * test build adds; never a shipped one).
   */
  crashForTest?(request: CrashTestRequest): Promise<CrashTestResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxCrashReports');

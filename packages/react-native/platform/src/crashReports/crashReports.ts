// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxCrashReports`: the app's own crash reports, kept on the device (iOS: MetricKit crash diagnostics, uncaught
 * Objective-C exceptions and fatal signals; src/specs/NativeAstryxCrashReports.ts says what each holds). Off unless the
 * app declares `AstryxCrashReports` = YES in its Info.plist. Never rejects.
 *
 *   if (AstryxCrashReports.isEnabled()) {
 *     const result = await AstryxCrashReports.list();
 *     if (result.ok) for (const report of result.reports) show(report.signature, report.time);
 *     await AstryxCrashReports.clear(['metrickit-…']);
 *   }
 *
 * A report's `detail` is the source's whole report, never cut; the app decides what leaves the device (its own scrubbing
 * and destination). A Preview project's runtime is refused (`not-allowed`): reports are the app's.
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {callNative, failed, failureFrom, list, num, str} from '../nativeCall';
import type {AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxCrashReports';
import {crashReportsModule} from './module';

/** Where a report came from. */
export type CrashReportSource = 'metrickit' | 'exception' | 'signal';

/** One crash report as the platform keeps it. */
export interface CrashReport {
  readonly id: string;
  readonly source: CrashReportSource;
  /** Milliseconds since the epoch. */
  readonly time: number;
  readonly version: string;
  readonly build: string;
  /** One line that names the crash. */
  readonly signature: string;
  /** The source's whole report (MetricKit's JSON, or text). */
  readonly detail: string;
}

export type CrashReportsListResult = AstryxResult<{
  reports: readonly CrashReport[];
  diagnostics: string;
}>;
/** How `crashForTest` crashes: a write to an unmapped address, abort(), or an uncaught Objective-C exception. */
export type CrashTestKind = 'segv' | 'abort' | 'exception';
export type CrashReportsClearResult = AstryxResult<{removed: number}>;

const SOURCES: ReadonlySet<string> = new Set<CrashReportSource>([
  'metrickit',
  'exception',
  'signal',
]);
const NO_REASONS: ReadonlySet<string> = new Set();

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : crashReportsModule;

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setCrashReportsModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}

function report(raw: unknown): CrashReport | null {
  if (raw === null || typeof raw !== 'object') return null;
  const row = raw as Readonly<Record<string, unknown>>;
  const id = str(row.id);
  const source = str(row.source);
  if (id === '' || !SOURCES.has(source)) return null;
  return {
    id,
    source: source as CrashReportSource,
    time: num(row.time),
    version: str(row.version),
    build: str(row.build),
    signature: str(row.signature),
    detail: str(row.detail),
  };
}

/** The shape of `AstryxCrashReports` (what apps program against; `/testing` ships `mockCrashReports()` for it). */
export interface AstryxCrashReportsApi extends AstryxCapability {
  /** Whether the app declared `AstryxCrashReports` and the reporters are installed (synchronous; false without the module). */
  isEnabled(): boolean;
  /** Every report on the device, oldest first. */
  list(): Promise<CrashReportsListResult>;
  /** Removes the given reports, or every report when `ids` is absent or empty. */
  clear(ids?: readonly string[]): Promise<CrashReportsClearResult>;
  /**
   * TEST builds only: crashes the app on purpose shortly after answering `ok`. `unsupported` unless the app's Info.plist
   * also declares `AstryxCrashReportsTestTrigger` = YES (never set in a shipped build).
   */
  crashForTest(kind: CrashTestKind): Promise<AstryxResult>;
}

export const AstryxCrashReports: AstryxCrashReportsApi = {
  isAvailable: () => module() !== null,
  version: () => moduleVersion(module()),
  isEnabled(): boolean {
    const current = module();
    if (current === null || typeof current.getConstants !== 'function')
      return false;
    try {
      return (
        (current.getConstants() as {isEnabled?: unknown} | null | undefined)
          ?.isEnabled === true
      );
    } catch {
      return false;
    }
  },
  async list(): Promise<CrashReportsListResult> {
    const raw = await callNative(module(), 'list', {});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failureFrom(raw, NO_REASONS);
    const reports = list(raw?.reports)
      .map(report)
      .filter((row): row is CrashReport => row !== null)
      .sort((a, b) => a.time - b.time);
    return {ok: true, reports, diagnostics: str(raw?.diagnostics)};
  },
  async clear(ids?: readonly string[]): Promise<CrashReportsClearResult> {
    const raw = await callNative(
      module(),
      'clear',
      ids !== undefined && ids.length > 0 ? {ids: [...ids]} : {},
    );
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failureFrom(raw, NO_REASONS);
    return {ok: true, removed: num(raw?.removed)};
  },
  async crashForTest(kind: CrashTestKind): Promise<AstryxResult> {
    const raw = await callNative(module(), 'crashForTest', {kind});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failureFrom(raw, NO_REASONS);
    return {ok: true};
  },
};

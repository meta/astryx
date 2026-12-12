// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The root entry's contract: core's capability objects outside `./storage` and `./network` — `AstryxHaptics`,
 * `AstryxClipboard`, `AstryxFilePicker`, `AstryxPermissions`, `AstryxPlatformInfo`, `AstryxIcons`, `AstryxVectorInfo`,
 * `AstryxSafeArea`, `AstryxAccessibilitySettings`, `AstryxCrashReports`, `AstryxDailyMetrics`, `AstryxAppearance`, `AstryxScreenCapture`, `AstryxImageMarkup`. Nothing here opens UI (image markup is asked only of a URL it refuses at once) (the
 * file picker's `pick` and a permission prompt are a device test's). On a device the clipboard test REPLACES the
 * pasteboard with a contract string and does not restore it: reading it first would show iOS's paste notice, and a
 * test's pasteboard is the person's.
 */
import type {CoreCapabilityModule} from '../capabilities';
import {CONTRACT_PREFIX, jestHarness} from './types';
import type {ContractHarness} from './types';
import {
  COMMON_REASONS,
  expectCapabilityShape,
  expectCommonFailure,
} from './shared';
import {meetsRevision} from '../revisionEpoch';
import {capabilityRevision} from '../capabilityRevision';

const PERMISSION_STATES = ['granted', 'undetermined', 'denied', 'blocked'];
const PICKER_SOURCES = ['photos', 'camera', 'files'];

export function describeContract(
  api: CoreCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {
    AstryxHaptics,
    AstryxClipboard,
    AstryxFilePicker,
    AstryxPermissions,
    AstryxPlatformInfo,
    AstryxIcons,
    AstryxVectorInfo,
    AstryxSafeArea,
    AstryxAccessibilitySettings,
    AstryxCrashReports,
    AstryxDailyMetrics,
    AstryxAppearance,
    AstryxScreenCapture,
    AstryxImageMarkup,
  } = api;

  test('haptics: the capability shape; play and prepare never throw', () => {
    expectCapabilityShape(harness, AstryxHaptics);
    AstryxHaptics.prepare('selection');
    AstryxHaptics.play('selection');
    AstryxHaptics.play('notificationSuccess', {android: ['CONFIRM']});
  });

  test('clipboard: the capability shape; a written text reads back (replaces the pasteboard on a device; see the file comment)', async () => {
    expectCapabilityShape(harness, AstryxClipboard);
    const text = `${CONTRACT_PREFIX}${Date.now()}`;
    const written = await AstryxClipboard.write({text});
    if (!AstryxClipboard.isAvailable()) {
      expectCommonFailure(harness, written);
      return expectCommonFailure(harness, await AstryxClipboard.getString());
    }
    if (!written.ok)
      return expect([
        'unavailable',
        'not-allowed',
        ...COMMON_REASONS,
      ]).toContain(written.reason);
    expect(await AstryxClipboard.getString()).toEqual({ok: true, value: text});
  });

  test('clipboard detectPatterns: answers only requested keys, true/false or left out; never reads (replaces the pasteboard on a device)', async () => {
    const bogus = await AstryxClipboard.detectPatterns(['bogus' as never]);
    if (AstryxClipboard.isAvailable())
      expect(bogus).toMatchObject({ok: false, reason: 'error'});
    else expectCommonFailure(harness, bogus);
    const written = await AstryxClipboard.write({
      text: 'https://example.com/astryx-contract',
    });
    const empty = await AstryxClipboard.detectPatterns([]);
    const detected = await AstryxClipboard.detectPatterns(['webURL', 'number']);
    if (!AstryxClipboard.isAvailable() || !written.ok) {
      if (!empty.ok)
        expect(['unavailable', 'not-allowed', ...COMMON_REASONS]).toContain(
          empty.reason,
        );
      if (!detected.ok)
        return expect([
          'unavailable',
          'not-allowed',
          ...COMMON_REASONS,
        ]).toContain(detected.reason);
    }
    expect(empty).toEqual({ok: true});
    if (!detected.ok)
      return expect([
        'unavailable',
        'not-allowed',
        ...COMMON_REASONS,
      ]).toContain(detected.reason);
    for (const key of Object.keys(detected))
      expect(['ok', 'webURL', 'number']).toContain(key);
    // A key may be left out (Android below 12, or before its classifier finishes); when present it is right.
    if (detected.webURL !== undefined) expect(detected.webURL).toBe(true);
    if (detected.number !== undefined) expect(detected.number).toBe(false);
  });

  test('file picker: the capability shape; sources() is a subset of the known sources', () => {
    expectCapabilityShape(harness, AstryxFilePicker);
    const sources = AstryxFilePicker.sources();
    expect(Array.isArray(sources)).toBe(true);
    for (const source of sources) expect(PICKER_SOURCES).toContain(source);
    if (!AstryxFilePicker.isAvailable()) expect(sources).toEqual([]);
  });

  test('permissions: the capability shape; get answers a state from the closed set and never prompts', async () => {
    expectCapabilityShape(harness, AstryxPermissions);
    const camera = await AstryxPermissions.get('camera');
    if (!AstryxPermissions.isAvailable())
      return expectCommonFailure(harness, camera);
    // An app whose shell never declared the camera's usage string answers `not-declared` (never a prompt).
    if (!camera.ok) return expect(camera.reason).toBe('not-declared');
    expect(PERMISSION_STATES).toContain(camera.state);
    expect(typeof camera.hasHardware).toBe('boolean');
    const unsubscribe = AstryxPermissions.subscribe(() => undefined);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
  });

  test('platform info: the package version is a semver string; get() answers the platform and its tables', async () => {
    expectCapabilityShape(harness, AstryxPlatformInfo);
    expect(/^\d+\.\d+\.\d+/.test(AstryxPlatformInfo.packageVersion)).toBe(true);
    const info = await AstryxPlatformInfo.get();
    if (!AstryxPlatformInfo.isAvailable()) {
      expectCommonFailure(harness, info);
      expect(AstryxPlatformInfo.app).toBeNull();
      expect(AstryxPlatformInfo.capabilities).toBeNull();
      return;
    }
    expect(info.ok).toBe(true);
    if (!info.ok) return;
    expect(['ios', 'android']).toContain(info.info.platform);
    expect(typeof info.info.namespace).toBe('string');
    expect(typeof info.info.components).toBe('object');
    expect(Array.isArray(info.info.features)).toBe(true);
    expect(
      AstryxPlatformInfo.capabilities === null ||
        Array.isArray(AstryxPlatformInfo.capabilities),
    ).toBe(true);
    for (const [name, revision] of Object.entries(info.info.components)) {
      expect(AstryxPlatformInfo.componentRevision(name)).toBe(revision);
      expect(AstryxPlatformInfo.hasComponentRevision(name, revision)).toBe(
        true,
      );
    }
  });

  test('platform info (revision 5): launch is null or a past process start; memory and bundle size answer positive bytes or a refusal', async () => {
    const launch = AstryxPlatformInfo.launch;
    if (!AstryxPlatformInfo.isAvailable()) expect(launch).toBeNull();
    if (launch !== null) {
      expect(
        Number.isFinite(launch.processStartedAt) &&
          launch.processStartedAt > 0 &&
          launch.processStartedAt <= Date.now(),
      ).toBe(true);
      expect(typeof launch.isPrewarmed).toBe('boolean');
    }
    for (const [result, measures] of [
      [
        await AstryxPlatformInfo.memory(),
        ['phys-footprint', 'total-pss', 'other'],
      ],
      [
        await AstryxPlatformInfo.bundleSize(),
        ['bundle-allocated', 'apk-files', 'other'],
      ],
    ] as const) {
      if (!AstryxPlatformInfo.isAvailable()) {
        expectCommonFailure(harness, result);
        continue;
      }
      // An older binary has no method (`unsupported`); a Preview project's runtime is `not-allowed`.
      if (!result.ok) {
        expect(['unavailable', 'not-allowed', ...COMMON_REASONS]).toContain(
          result.reason,
        );
        continue;
      }
      expect(Number.isFinite(result.bytes) && result.bytes > 0).toBe(true);
      expect(measures).toContain(result.measure);
    }
  });

  test('icons: the capability shape; prefetching nothing is ok with nothing loaded', async () => {
    expectCapabilityShape(harness, AstryxIcons);
    const result = await AstryxIcons.prefetch({uris: [], scale: 2});
    if (!AstryxIcons.isAvailable()) return expectCommonFailure(harness, result);
    expect(result).toMatchObject({ok: true, loaded: 0, failed: 0});
  });

  test('vector info: the capability shape', () =>
    expectCapabilityShape(harness, AstryxVectorInfo));

  test('accessibility settings: the capability shape; getSettings answers booleans, unavailable, or the absent contract; current() and subscribe never throw', async () => {
    expectCapabilityShape(harness, AstryxAccessibilitySettings);
    const current = AstryxAccessibilitySettings.current();
    for (const value of Object.values(current))
      expect(typeof value).toBe('boolean');
    const unsubscribe = AstryxAccessibilitySettings.subscribe(() => undefined);
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();
    const settings = await AstryxAccessibilitySettings.getSettings();
    if (!AstryxAccessibilitySettings.isAvailable())
      return expectCommonFailure(harness, settings);
    if (!settings.ok) return expect(settings.reason).toBe('unavailable');
    for (const key of Object.keys(current))
      expect([
        key,
        typeof (settings as unknown as Record<string, unknown>)[key],
      ]).toEqual([key, 'boolean']);
  });

  test('crash reports: the capability shape; isEnabled is a boolean; list answers reports or a failure (absent, not declared, a project runtime); clear never throws', async () => {
    expectCapabilityShape(harness, AstryxCrashReports);
    expect(typeof AstryxCrashReports.isEnabled()).toBe('boolean');
    const listed = await AstryxCrashReports.list();
    if (!AstryxCrashReports.isAvailable())
      return expectCommonFailure(harness, listed);
    if (!listed.ok) return expect(COMMON_REASONS).toContain(listed.reason);
    for (const report of listed.reports)
      expect([
        report.id.length > 0,
        ['metrickit', 'exception', 'signal'].includes(report.source),
        typeof report.detail,
      ]).toEqual([true, true, 'string']);
    const cleared = await AstryxCrashReports.clear(['contract-no-such-report']);
    if (cleared.ok) expect(cleared.removed).toBe(0);
  });

  test('daily metrics: the capability shape; latest() answers a payload, none yet, or a refusal (os on Android)', async () => {
    expectCapabilityShape(harness, AstryxDailyMetrics);
    const day = await AstryxDailyMetrics.latest();
    if (!day.ok)
      return expect([
        'os',
        'unavailable',
        'not-allowed',
        ...COMMON_REASONS,
      ]).toContain(day.reason);
    if (day.metrics === null) return;
    expect(
      day.metrics.endedAt >= day.metrics.beganAt && day.metrics.beganAt > 0,
    ).toBe(true);
    for (const value of [
      day.metrics.hitchMsPerS,
      day.metrics.peakMemoryBytes,
      day.metrics.firstDrawMedianMs,
    ])
      expect(value === null || (Number.isFinite(value) && value >= 0)).toBe(
        true,
      );
    expect(typeof day.metrics.appVersion).toBe('string');
    expect(typeof day.metrics.build).toBe('string');
  });

  test('appearance override: the capability shape; the saved choice is a known value; setting it again keeps it; an unknown value is invalid', async () => {
    expectCapabilityShape(harness, AstryxAppearance);
    const saved = AstryxAppearance.getOverride();
    expect(['light', 'dark', 'system']).toContain(saved);
    // The same choice again: nothing on screen changes (a device run must not flip the person's appearance).
    const again = await AstryxAppearance.setOverride(saved);
    if (!again.ok) {
      expect(['not-allowed', 'error', ...COMMON_REASONS]).toContain(
        again.reason,
      );
    } else {
      expect(again.override).toBe(saved);
      expect(AstryxAppearance.getOverride()).toBe(saved);
    }
    const unknown = await AstryxAppearance.setOverride('sepia' as never);
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.reason).toBe('invalid');
    expect(AstryxAppearance.getOverride()).toBe(saved);
    // Version 2, this run only: the same choice again without saving (nothing on screen changes); the saved choice stays.
    const runOnly = await AstryxAppearance.setOverride(saved, {persist: false});
    if (!runOnly.ok) {
      expect(['not-allowed', 'error', ...COMMON_REASONS]).toContain(
        runOnly.reason,
      );
      if (
        !meetsRevision(capabilityRevision(AstryxAppearance), 2) &&
        AstryxAppearance.isAvailable() &&
        runOnly.reason !== 'not-allowed'
      )
        expect(runOnly.reason).toBe('unsupported');
    } else {
      expect(runOnly.override).toBe(saved);
    }
    expect(AstryxAppearance.getOverride()).toBe(saved);
  });

  test('screen capture: the capability shape; a hold and its release balance; the release is idempotent; supports is a boolean', () => {
    expectCapabilityShape(harness, AstryxScreenCapture);
    expect(typeof AstryxScreenCapture.supports('preventCapture')).toBe(
      'boolean',
    );
    const before = AstryxScreenCapture.holdCount();
    const release = AstryxScreenCapture.preventCapture();
    expect(AstryxScreenCapture.holdCount()).toBe(before + 1);
    release();
    release();
    expect(AstryxScreenCapture.holdCount()).toBe(before);
  });

  test('image markup: the capability shape; supports is a boolean; a URL that is not a file is refused without UI', async () => {
    expectCapabilityShape(harness, AstryxImageMarkup);
    expect(typeof AstryxImageMarkup.supports('markup')).toBe('boolean');
    const refused = await AstryxImageMarkup.markupImage({
      uri: 'https://example.invalid/picture.png',
    });
    expect(refused.ok).toBe(false);
    if (!refused.ok)
      expect(
        ['invalid-option', 'no-module', 'unsupported', 'not-allowed'].includes(
          refused.reason,
        ),
      ).toBe(true);
  });

  test('safe area: the capability shape; window metrics are null or finite insets and a frame', () => {
    expectCapabilityShape(harness, AstryxSafeArea);
    const metrics = AstryxSafeArea.windowMetrics();
    if (!AstryxSafeArea.isAvailable()) return expect(metrics).toBeNull();
    if (metrics === null) return;
    for (const value of [
      metrics.insets.top,
      metrics.insets.right,
      metrics.insets.bottom,
      metrics.insets.left,
      metrics.frame.width,
      metrics.frame.height,
    ])
      expect(Number.isFinite(value) && value >= 0).toBe(true);
  });
}

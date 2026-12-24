// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The typed doubles (doubles.ts): each `mock<Noun>()` is the live object over its current fake, an override reaches the
 * app code that imports the object and is restored with everything else, the crypto double repeats its bytes, and each
 * entry double links its capability and returns the entry's own objects. The last test is the runtime half of R16:
 * every `Astryx<Noun>` object an entry exports has a `mock<Noun>` on `/testing` that answers that very object.
 */
import * as cameraEntry from '../camera/index';
import * as controlsEntry from '../controls/index';
import * as coreEntry from '../index';
import * as mediaEntry from '../media/index';
import * as microphoneEntry from '../microphone/index';
import * as pdfEntry from '../pdf/index';
import * as photosEntry from '../photos/index';
import * as storageEntry from '../storage/index';
import * as webEntry from '../web/index';
import {isStackHostAvailable, stackHostViews} from '../navigation/index';
import {
  AstryxAccessibilitySettings,
  AstryxAppearance,
  AstryxClipboard,
  AstryxImageMarkup,
  AstryxFilePicker,
  AstryxHaptics,
  AstryxIcons,
  AstryxPermissions,
  AstryxPlatform,
  AstryxPlatformInfo,
  AstryxSafeArea,
  AstryxVectorInfo,
  fail,
} from '../index';
import type {AstryxPlatformInfoApi} from '../index';
import {AstryxFiles, AstryxStorage} from '../storage/index';
import * as testing from './index';
import {
  mockAccessibilitySettings,
  mockAppearance,
  mockImageMarkup,
  mockAudio,
  mockAudioRecorder,
  mockBarcode,
  mockCameraCapability,
  mockClipboard,
  mockDatePicker,
  mockFilePicker,
  mockFiles,
  mockHaptics,
  mockIcons,
  mockNavigationCapability,
  mockPdfModule,
  mockPermissions,
  mockPlatformInfo,
  mockSafeArea,
  mockStorage,
  mockVectorInfo,
  mockWebData,
  mockWebSessions,
  mockWebViewInfo,
  playedHaptics,
  resetPlatformForTesting,
} from './index';

afterEach(() => resetPlatformForTesting());

test('each object double is the live object, typed as its interface, over its current fake', async () => {
  const pairs: Array<[() => object, object]> = [
    [mockHaptics, AstryxHaptics],
    [mockClipboard, AstryxClipboard],
    [mockFilePicker, AstryxFilePicker],
    [mockPermissions, AstryxPermissions],
    [mockPlatformInfo, AstryxPlatformInfo],
    [mockIcons, AstryxIcons],
    [mockVectorInfo, AstryxVectorInfo],
    [mockSafeArea, AstryxSafeArea],
    [mockAccessibilitySettings, AstryxAccessibilitySettings],
    [mockAppearance, AstryxAppearance],
    [mockImageMarkup, AstryxImageMarkup],
    [mockStorage, AstryxStorage],
    [mockFiles, AstryxFiles],
    [mockBarcode, cameraEntry.AstryxBarcode],
    [mockAudio, mediaEntry.AstryxAudio],
    [mockWebViewInfo, webEntry.AstryxWebViewInfo],
    [mockWebSessions, webEntry.AstryxWebSessions],
    [mockWebData, webEntry.AstryxWebData],
    [mockPdfModule, pdfEntry.AstryxPdfModule],
    [mockAudioRecorder, microphoneEntry.AstryxAudioRecorder],
    [mockDatePicker, controlsEntry.AstryxDatePicker],
  ];
  for (const [double, object] of pairs) {
    expect(double()).toBe(object);
    // The date picker's probe is Android-only (Jest's Platform.OS is ios); every other object is available over its fake.
    if (object !== controlsEntry.AstryxDatePicker) {
      expect([
        (object as {isAvailable(): boolean}).isAvailable(),
        object,
      ]).toEqual([true, object]);
    }
  }
  const storage = mockStorage();
  await expect(storage.set('k', 'v')).resolves.toEqual({ok: true});
  await expect(AstryxStorage.get('k')).resolves.toEqual({ok: true, value: 'v'});
  mockHaptics().play('selection');
  expect(playedHaptics()).toEqual(['selection']);
});

test('an override replaces the method the app code calls, typed by the interface, and restore puts it back', async () => {
  mockStorage({set: async () => fail('no-space', 'full')});
  await expect(AstryxStorage.set('k', 'v')).resolves.toEqual({
    ok: false,
    reason: 'no-space',
    message: 'full',
  });
  await expect(AstryxStorage.get('k')).resolves.toEqual({
    ok: true,
    value: null,
  });
  // The JSON siblings go through the overridden `get` / `set`, so one override covers both.
  await expect(AstryxStorage.setJSON('k', {a: 1})).resolves.toEqual({
    ok: false,
    reason: 'no-space',
    message: 'full',
  });
  mockStorage({get: async () => ({ok: true, value: '{"a":1}'})});
  await expect(AstryxStorage.getJSON('anything')).resolves.toEqual({
    ok: true,
    value: {a: 1},
  });
  resetPlatformForTesting();
  mockStorage();
  await expect(AstryxStorage.set('k', 'v')).resolves.toEqual({ok: true});
  resetPlatformForTesting();
  await expect(AstryxStorage.set('k', 'v')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('an override of undefined leaves the original; a getter-backed member is restored to its descriptor', () => {
  // `exactOptionalPropertyTypes` keeps `app: undefined` out of a literal; a looser caller (a spread, a JavaScript test) can still pass one.
  const overrides: Record<string, unknown> = {
    packageVersion: '9.9.9',
    app: undefined,
  };
  const info = mockPlatformInfo(overrides as Partial<AstryxPlatformInfoApi>);
  expect(info.packageVersion).toBe('9.9.9');
  expect(AstryxPlatformInfo.app).toEqual({
    version: '0.0.0',
    build: '1',
    identifier: 'org.example.test',
    installedAt: '2026-01-01T00:00:00Z',
  });
  resetPlatformForTesting();
  expect(AstryxPlatformInfo.packageVersion).not.toBe('9.9.9');
  expect(AstryxPlatformInfo.app).toBeNull();
});

test("an entry double links its capability, registers its views and answers the entry's own objects", () => {
  expect(AstryxPlatform.linkState('camera')).toBe('no-module');
  const camera = mockCameraCapability();
  expect(camera.AstryxBarcode).toBe(cameraEntry.AstryxBarcode);
  expect(camera.isCameraViewAvailable()).toBe(true);
  expect(camera.AstryxBarcode.isAvailable()).toBe(true);
  expect(AstryxPlatform.linkState('camera')).toBe('linked');
  expect(AstryxPlatform.linkState('pdf')).toBe('linked');
  const overridden = mockCameraCapability({isCameraViewAvailable: () => false});
  expect(overridden.isCameraViewAvailable()).toBe(false);
  expect(cameraEntry.isCameraViewAvailable()).toBe(true);
});

test('the navigation double stands in for the hosts: probes and views agree, and restore removes them', () => {
  expect(isStackHostAvailable()).toBe(false);
  expect(stackHostViews()).toBeNull();
  const hosts = mockNavigationCapability();
  expect(hosts.isStackHostAvailable()).toBe(true);
  expect(hosts.stackHostViews()).not.toBeNull();
  expect(isStackHostAvailable()).toBe(true);
  expect(stackHostViews()).toBe(hosts.stackHostViews());
  resetPlatformForTesting();
  expect(hosts.isStackHostAvailable()).toBe(false);
  expect(hosts.stackHostViews()).toBeNull();
  expect(isStackHostAvailable()).toBe(false);
  expect(stackHostViews()).toBeNull();
});

test('every Astryx object an entry exports has a mock<Noun> on /testing that answers that object (the runtime half of R16)', () => {
  const entries: Record<string, object> = {
    '.': coreEntry,
    './storage': storageEntry,
    './camera': cameraEntry,
    './media': mediaEntry,
    './web': webEntry,
    './pdf': pdfEntry,
    './photos': photosEntry,
    './controls': controlsEntry,
  };
  const seen: string[] = [];
  for (const [entry, exported] of Object.entries(entries)) {
    for (const [name, value] of Object.entries(exported)) {
      if (
        !/^Astryx[A-Z]/.test(name) ||
        name === 'AstryxPlatform' ||
        typeof value !== 'object' ||
        value === null
      ) {
        continue;
      }
      const double = (testing as Record<string, unknown>)[
        `mock${name.slice('Astryx'.length)}`
      ];
      expect([entry, name, typeof double]).toEqual([entry, name, 'function']);
      expect((double as () => object)()).toBe(value);
      seen.push(name);
    }
  }
  expect(seen).toEqual(
    expect.arrayContaining([
      'AstryxStorage',
      'AstryxFiles',
      'AstryxBarcode',
      'AstryxAudio',
      'AstryxWebSessions',
      'AstryxWebData',
      'AstryxPdfModule',
      'AstryxPhotoLibrary',
      'AstryxDatePicker',
      'AstryxHaptics',
      'AstryxPlatformInfo',
    ]),
  );
});

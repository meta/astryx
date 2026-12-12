// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `@astryxdesign/react-native/testing`: the three module shapes (absent, old, current) through the
 * public objects, a partial override, scripted views and capabilities, the event emitters (public shapes), restore, and
 * the two tables that hold the fakes to the specs: `'old'` from src/specs/first-release.json, `'current'` versions
 * from the specs' `Version history` header lines.
 */
import fs from 'fs';
import path from 'path';
import {AstryxBarcode} from '../camera/index';
import {AstryxDatePicker} from '../controls/index';
import {AstryxAudio} from '../media/index';
import {
  AstryxAuthSession,
  AstryxWebSessions,
  AstryxWebViewInfo,
} from '../web/index';
import {
  AstryxClipboard,
  AstryxFilePicker,
  AstryxFiles,
  AstryxHaptics,
  AstryxNetwork,
  AstryxPermissions,
  AstryxPlatformInfo,
  AstryxSecureStorage,
  AstryxPlatform,
  AstryxStorage,
  readBundledAsset,
} from '../index';
import {
  CURRENT_MODULE_VERSIONS,
  emitDownloadProgress,
  emitMediaState,
  fakeModule,
  emitNetworkState,
  emitPermissionChange,
  mockPlatform,
  nativeViewName,
  pendingDownloads,
  playedHaptics,
  resetPlatformForTesting,
  scriptPermission,
  scriptSignIn,
} from './index';
import type {ModuleKey} from './index';
import firstRelease from '../specs/first-release.json';

afterEach(() => resetPlatformForTesting());

test('current permissions: scripted states, a granting request, and emitPermissionChange reaching subscribers', async () => {
  mockPlatform({permissions: 'current'});
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: true,
    state: 'undetermined',
    hasHardware: true,
  });
  const changes: unknown[] = [];
  const unsubscribe = AstryxPermissions.subscribe(change =>
    changes.push(change),
  );
  await expect(AstryxPermissions.request('camera')).resolves.toEqual({
    ok: true,
    state: 'granted',
    hasHardware: true,
  });
  emitPermissionChange('camera', 'blocked');
  expect(changes).toEqual([
    {name: 'camera', state: 'granted'},
    {name: 'camera', state: 'blocked'},
  ]);
  await expect(AstryxPermissions.get('camera')).resolves.toEqual({
    ok: true,
    state: 'blocked',
    hasHardware: true,
  });
  scriptPermission('camera', {
    state: 'denied',
    answer: 'denied',
    hasHardware: false,
  });
  await expect(AstryxPermissions.request('camera')).resolves.toEqual({
    ok: true,
    state: 'denied',
    hasHardware: false,
  });
  unsubscribe();
});

// ---- The tables that hold the fakes to the specs ----------------------------------------------------------------------
const PACKAGES = path.resolve(__dirname, '../../../..');
/** Where each mocked module's spec lives (core, or a capability package). */
const SPEC_FILES: Record<keyof typeof CURRENT_MODULE_VERSIONS, string> = {
  storage: 'react-native/platform/src/specs/NativeAstryxStorage.ts',
  secureStorage: 'react-native/platform/src/specs/NativeAstryxSecureStorage.ts',
  files: 'react-native/platform/src/specs/NativeAstryxFiles.ts',
  network: 'react-native/platform/src/specs/NativeAstryxNetwork.ts',
  clientIdentity:
    'react-native/platform/src/specs/NativeAstryxClientIdentity.ts',
  crypto: 'react-native/platform/src/specs/NativeAstryxCrypto.ts',
  filePicker: 'react-native/platform/src/specs/NativeAstryxFilePicker.ts',
  barcode: 'react-native/platform/src/specs/camera/NativeAstryxBarcode.ts',
  actionSheet: 'react-native/platform/src/specs/NativeAstryxActionSheet.ts',
  haptics: 'react-native/platform/src/specs/NativeAstryxHaptics.ts',
  clipboard: 'react-native/platform/src/specs/NativeAstryxClipboard.ts',
  permissions: 'react-native/platform/src/specs/NativeAstryxPermissions.ts',
  audio: 'react-native/platform/src/specs/media/NativeAstryxAudio.ts',
  datePicker:
    'react-native/platform/src/specs/controls/NativeAstryxDatePicker.ts',
  authSession: 'react-native/platform/src/specs/web/NativeAstryxAuthSession.ts',
  webViewInfo: 'react-native/platform/src/specs/web/NativeAstryxWebViewInfo.ts',
  platformInfo: 'react-native/platform/src/specs/NativeAstryxPlatformInfo.ts',
  webSessions: 'react-native/platform/src/specs/web/NativeAstryxWebSessions.ts',
  webData: 'react-native/platform/src/specs/web/NativeAstryxWebData.ts',
  pageSnapshots:
    'react-native/platform/src/specs/web/NativeAstryxPageSnapshots.ts',
  webBundles: 'react-native/platform/src/specs/web/NativeAstryxWebBundles.ts',
  pdfModule: 'react-native/platform/src/specs/pdf/NativeAstryxPdfModule.ts',
  audioRecorder:
    'react-native/platform/src/specs/microphone/NativeAstryxAudioRecorder.ts',
  photoLibrary:
    'react-native/platform/src/specs/photos/NativeAstryxPhotoLibrary.ts',
  vectorInfo: 'react-native/platform/src/specs/NativeAstryxVectorInfo.ts',
  icons: 'react-native/platform/src/specs/NativeAstryxIcons.ts',
  images: 'react-native/platform/src/specs/NativeAstryxImages.ts',
  safeArea: 'react-native/platform/src/specs/NativeAstryxSafeArea.ts',
  accessibilitySettings:
    'react-native/platform/src/specs/NativeAstryxAccessibilitySettings.ts',
  crashReports: 'react-native/platform/src/specs/NativeAstryxCrashReports.ts',
  dailyMetrics: 'react-native/platform/src/specs/NativeAstryxDailyMetrics.ts',
  appearance: 'react-native/platform/src/specs/NativeAstryxAppearance.ts',
  screenCapture: 'react-native/platform/src/specs/NativeAstryxScreenCapture.ts',
  imageMarkup: 'react-native/platform/src/specs/NativeAstryxImageMarkup.ts',
};

/** Each mocked module's spec name (the key of src/specs/first-release.json), from its file. */
const SPEC_OF = Object.fromEntries(
  Object.entries(SPEC_FILES).map(([key, file]) => [
    key,
    path.basename(file, '.ts'),
  ]),
) as Record<ModuleKey, keyof typeof firstRelease>;

/**
 * The latest version a spec's `Version history` header line names (`1 — …; 2 — …`, an aside in parentheses allowed
 * between the number and the dash: `3 (W2) — …`), or null without the line.
 */
function latestSpecVersion(text: string): number | null {
  const header =
    /^\s*(?:\/\/[^\n]*\n\s*)*\/\*\*([\s\S]*?)\*\//.exec(text)?.[1] ?? '';
  const start = header.indexOf('Version history');
  if (start < 0) return null;
  const history = header.slice(start).replace(/^\s*\*\s?/gm, '');
  const versions = [
    ...history.matchAll(/(?:^|[\s;:(])(\d+)\s*(?:\([^)]*\))?\s*—/g),
  ].map(match => Number(match[1]));
  return versions.length ? Math.max(...versions) : null;
}

test("every 'current' fake reports the latest version in its spec's Version history line, so 'current' cannot drift", () => {
  for (const [key, file] of Object.entries(SPEC_FILES) as Array<
    [keyof typeof CURRENT_MODULE_VERSIONS, string]
  >) {
    const text = fs.readFileSync(path.join(PACKAGES, file), 'utf8');
    expect({key, version: latestSpecVersion(text)}).toEqual({
      key,
      version: CURRENT_MODULE_VERSIONS[key],
    });
  }
});

test('the spec headers the versions are read from parse as expected', () => {
  expect(
    latestSpecVersion(
      '/**\n * Version history (x): 1 — the first release; 2 — more.\n */',
    ),
  ).toBe(2);
  expect(
    latestSpecVersion(
      '/**\n * Version history (x): 1 — the first versioned build; every\n * method above.\n * 2 — `present?(request)`: the same\n *     result.\n */',
    ),
  ).toBe(2);
  expect(
    latestSpecVersion(
      '/**\n * Version history (x) — revisions:\n * 2 — sessions; 3 — more. The module first shipped at 3.\n */',
    ),
  ).toBe(3);
  expect(
    latestSpecVersion(
      '/**\n * Version history (x): 1 — first; 2 — cookies; 3 (W2; renumbered at\n * merge) — `getDomainInfo`. Every method is optional.\n */',
    ),
  ).toBe(3);
  expect(latestSpecVersion('/**\n * No history.\n */')).toBeNull();
});

test('the current files fake reads a bundled asset from its own cache (Files 4) and refuses anything else', async () => {
  mockPlatform({files: 'current'});
  const written = await AstryxFiles.write('own.txt', 'own');
  expect(written.ok).toBe(true);
  const uri = written.ok ? written.uri : '';
  await expect(readBundledAsset({uri})).resolves.toBe('own');
  await expect(readBundledAsset({uri}, {encoding: 'base64'})).resolves.toBe(
    'b3du',
  );
  await expect(
    readBundledAsset({uri: 'src_assets_host'}),
  ).rejects.toMatchObject({code: 'not-allowed'});
  await expect(
    readBundledAsset({uri: uri.replace('own.txt', 'none.txt')}),
  ).rejects.toMatchObject({code: 'missing'});
  mockPlatform({files: 'absent'});
  await expect(readBundledAsset({uri})).rejects.toMatchObject({
    code: 'no-module',
  });
});

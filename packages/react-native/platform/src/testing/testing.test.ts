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
  emitNetworkChange,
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

test('absent: every object answers no-module and no probe is true', async () => {
  mockPlatform({
    storage: 'absent',
    files: 'absent',
    network: 'absent',
    barcode: 'absent',
    filePicker: 'absent',
    haptics: 'absent',
    clipboard: 'absent',
  });
  expect(AstryxStorage.isAvailable()).toBe(false);
  await expect(AstryxStorage.get('k')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  await expect(AstryxFiles.readCache('a.txt')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  await expect(AstryxNetwork.getState()).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  expect(AstryxBarcode.isAvailable()).toBe(false);
  expect(AstryxFilePicker.isAvailable()).toBe(false);
  expect(AstryxHaptics.isAvailable()).toBe(false);
  await expect(AstryxClipboard.getString()).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('old: the first release, with its methods, so later methods answer unsupported', async () => {
  mockPlatform({
    storage: 'old',
    files: 'old',
    filePicker: 'old',
    network: 'old',
    clipboard: 'old',
  });
  expect(AstryxStorage.version()).toBe(1);
  // A version-1 storage binary had get/set: an old fake answers them, not `unsupported`.
  await expect(AstryxStorage.set('k', 'v')).resolves.toEqual({ok: true});
  await expect(AstryxStorage.get('k')).resolves.toEqual({ok: true, value: 'v'});
  await expect(
    AstryxStorage.clearProjectData('http://127.0.0.1:8082/index.bundle'),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(AstryxFiles.writeCache('a.txt', 'x')).resolves.toMatchObject({
    ok: true,
  });
  await expect(
    AstryxFiles.download('https://example.com/a.pdf'),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(AstryxNetwork.getState()).resolves.toMatchObject({
    ok: true,
    connected: true,
  });
  await expect(
    AstryxNetwork.cookieNames('https://example.com'),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  expect(AstryxFilePicker.sources()).toEqual(['photos', 'files']);
  // A source the fake does not offer is refused as on a device (unsupported-source; the fake's message reaches the app
  // once the wrapper stops short-circuiting it, R4#6), never a cancel.
  await expect(
    AstryxFilePicker.pick({
      source: 'camera',
      isMultiple: false,
      limit: 1,
      media: 'images',
      mimeTypes: [],
      extensions: [],
    }),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported-source'});
  await expect(
    AstryxFilePicker.pick({
      source: 'photos',
      isMultiple: false,
      limit: 1,
      media: 'images',
      mimeTypes: [],
      extensions: [],
    }),
  ).resolves.toEqual({ok: false, reason: 'cancelled'});
  await expect(AstryxClipboard.setString('x')).resolves.toEqual({ok: true});
});

test('current: in-memory storage and files, a Wi-Fi network that delivers public-shape changes, a decoder that finds nothing', async () => {
  mockPlatform({
    storage: 'current',
    secureStorage: 'current',
    files: 'current',
    network: 'current',
    barcode: 'current',
  });
  await expect(AstryxStorage.set('favorites', '[1]')).resolves.toEqual({
    ok: true,
  });
  await expect(AstryxStorage.getJSON<number[]>('favorites')).resolves.toEqual({
    ok: true,
    value: [1],
  });
  await expect(AstryxStorage.keys()).resolves.toEqual({
    ok: true,
    keys: ['favorites'],
  });
  await expect(AstryxStorage.set('', 'x')).resolves.toEqual({
    ok: false,
    reason: 'invalid-key',
    message: 'empty key',
  });
  await expect(AstryxSecureStorage.set('token', 't')).resolves.toEqual({
    ok: true,
  });
  await expect(AstryxSecureStorage.get('token')).resolves.toEqual({
    ok: true,
    value: 't',
  });
  await expect(AstryxStorage.get('token')).resolves.toEqual({
    ok: true,
    value: null,
  });

  const written = await AstryxFiles.writeCache('report.txt', 'hello');
  expect(written).toMatchObject({ok: true, size: 5});
  await expect(AstryxFiles.readCache('report.txt')).resolves.toMatchObject({
    ok: true,
    data: 'hello',
  });
  await expect(AstryxFiles.listCache()).resolves.toMatchObject({
    ok: true,
    totalBytes: 5,
  });
  await expect(
    AstryxFiles.exportFile(written.ok ? written.uri : '', {mode: 'save'}),
  ).resolves.toMatchObject({ok: true, outcome: 'saved'});
  // The fake models iOS: a share completes (Android's fake-free path is `isCompleted: null`, files.test.ts).
  await expect(
    AstryxFiles.share(written.ok ? written.uri : ''),
  ).resolves.toEqual({ok: true, isCompleted: true});
  await expect(AstryxFiles.trimCache({maxBytes: 0})).resolves.toMatchObject({
    ok: true,
    removedCount: 1,
    remainingBytes: 0,
  });

  await expect(AstryxNetwork.getState()).resolves.toEqual({
    ok: true,
    isConnected: true,
    type: 'wifi',
    isMetered: false,
    isConstrained: false,
    connected: true,
    expensive: false,
    constrained: false,
  });
  const seen: unknown[] = [];
  const unsubscribe = AstryxNetwork.subscribe(state => seen.push(state));
  emitNetworkState({isConnected: false, type: 'none'});
  expect(seen).toEqual([
    {
      isConnected: false,
      type: 'none',
      isMetered: false,
      isConstrained: false,
      connected: false,
      expensive: false,
      constrained: false,
    },
  ]);
  emitNetworkState({
    isConnected: true,
    type: 'cellular',
    isMetered: true,
    isConstrained: true,
  });
  expect(seen).toHaveLength(2);
  unsubscribe();
  emitNetworkChange({type: 'wifi'});
  expect(seen).toHaveLength(2);
  await expect(AstryxNetwork.getState()).resolves.toMatchObject({
    ok: true,
    type: 'wifi',
    expensive: true,
    constrained: true,
  });

  await expect(
    AstryxBarcode.decodeImage({uri: 'file:///a.png', types: ['qr']}),
  ).resolves.toEqual({ok: true, codes: [], imageSize: {width: 0, height: 0}});
});

test('current haptics record what played; the current clipboard holds a string', async () => {
  mockPlatform({haptics: 'current', clipboard: 'current'});
  expect(AstryxHaptics.isAvailable()).toBe(true);
  expect(AstryxHaptics.version()).toBe(CURRENT_MODULE_VERSIONS.haptics);
  AstryxHaptics.play('selection');
  AstryxHaptics.play('notificationSuccess');
  expect(playedHaptics()).toEqual(['selection', 'notificationSuccess']);
  await expect(AstryxClipboard.getString()).resolves.toEqual({
    ok: true,
    value: null,
  });
  await expect(AstryxClipboard.setString('copied')).resolves.toEqual({
    ok: true,
  });
  await expect(AstryxClipboard.getString()).resolves.toEqual({
    ok: true,
    value: 'copied',
  });
  resetPlatformForTesting();
  expect(playedHaptics()).toEqual([]);
  expect(AstryxHaptics.isAvailable()).toBe(false);
});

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

test("the capability packages' modules through their public objects: the date picker resolves the request's value, sign-in resolves the scripted callback, the audio player receives emitMediaState", async () => {
  mockPlatform({
    datePicker: 'current',
    authSession: 'current',
    audio: 'current',
    webViewInfo: 'current',
  });
  await expect(
    AstryxDatePicker.openDate({
      value: '2026-03-15',
      doneLabel: 'Done',
      cancelLabel: 'Cancel',
    }),
  ).resolves.toEqual({ok: true, value: '2026-03-15'});
  await expect(
    AstryxDatePicker.openDateRange({
      start: '2026-03-15',
      end: '2026-03-20',
      doneLabel: 'Done',
      cancelLabel: 'Cancel',
    }),
  ).resolves.toEqual({ok: true, start: '2026-03-15', end: '2026-03-20'});
  await expect(
    AstryxDatePicker.openTime({
      value: '09:30',
      doneLabel: 'Done',
      cancelLabel: 'Cancel',
    }),
  ).resolves.toEqual({ok: true, value: '09:30'});
  expect(AstryxDatePicker.version()).toBe(CURRENT_MODULE_VERSIONS.datePicker);

  expect(AstryxAuthSession.isAvailable()).toBe(true);
  await expect(
    AstryxAuthSession.signIn({
      url: 'https://example.com/auth',
      callbackScheme: 'myapp',
    }),
  ).resolves.toEqual({ok: false, reason: 'cancelled'});
  scriptSignIn('myapp://oauth/app?code=abc');
  await expect(
    AstryxAuthSession.signIn({
      url: 'https://example.com/auth',
      callbackScheme: 'myapp',
    }),
  ).resolves.toEqual({ok: true, url: 'myapp://oauth/app?code=abc'});
  await expect(
    AstryxAuthSession.redirectUri('myapp', {path: 'github'}),
  ).resolves.toEqual({ok: true, uri: 'myapp://oauth/app/github'});
  const pkce = await AstryxAuthSession.createPkce();
  expect(
    pkce.ok && pkce.pkce.verifier.length >= 43 && pkce.pkce.method === 'S256',
  ).toBe(true);

  const states: unknown[] = [];
  const opened = AstryxAudio.open({uri: 'file:///a.m4a'}, {}, state =>
    states.push(state),
  );
  expect(opened.ok).toBe(true);
  if (!opened.ok) return;
  emitMediaState(opened.player, {
    status: 'paused',
    position: 12.5,
    duration: 60,
    reason: 'interruption',
  });
  expect(states).toEqual([
    {
      status: 'paused',
      position: 12.5,
      duration: 60,
      buffered: 0,
      rate: 1,
      volume: 1,
      isMuted: false,
      isLooping: false,
      reason: 'interruption',
    },
  ]);
  // Version 3's controls take the call; the state a test wants follows through emitMediaState.
  expect(opened.player.setVolume({volume: 0.5})).toEqual({ok: true});
  expect(opened.player.setMuted({isMuted: true})).toEqual({ok: true});
  expect(opened.player.setLooping({isLooping: true})).toEqual({ok: true});
  emitMediaState(opened.player, {
    status: 'playing',
    volume: 0.5,
    isMuted: true,
    isLooping: true,
  });
  expect(states[1]).toMatchObject({
    status: 'playing',
    volume: 0.5,
    isMuted: true,
    isLooping: true,
  });
  expect(AstryxAudio.version()).toBe(CURRENT_MODULE_VERSIONS.audio);
  expect(AstryxWebViewInfo.version()).toBe(CURRENT_MODULE_VERSIONS.webViewInfo);
  expect(AstryxWebViewInfo.supports('userAgent')).toBe(true);
});

test("W2's modules: platform info reports an app and no features; web sessions are created and removed", async () => {
  mockPlatform({platformInfo: 'current', webSessions: 'current'});
  expect(AstryxPlatformInfo.isAvailable()).toBe(true);
  expect(AstryxPlatformInfo.version()).toBe(
    CURRENT_MODULE_VERSIONS.platformInfo,
  );
  const created = await AstryxWebSessions.create({
    cookies: [{name: 'sid', value: 's', domain: 'docs.example.com'}],
    pin: {origin: 'https://docs.example.com'},
  });
  expect(created).toEqual({ok: true, sessionId: 'web-session-1'});
  await expect(AstryxWebSessions.remove('web-session-1')).resolves.toEqual({
    ok: true,
  });
  mockPlatform({platformInfo: 'absent', webSessions: 'absent'});
  expect(AstryxPlatformInfo.isAvailable()).toBe(false);
  await expect(AstryxWebSessions.create({})).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('the current files fake is Files 4: progress reaches onProgress, an aborted signal cancels, options are validated, and the wrapper refuses them on an older binary', async () => {
  mockPlatform({files: 'current'});
  expect(AstryxFiles.version()).toBe(1);
  const seen: unknown[] = [];
  const controller = new AbortController();
  const downloading = AstryxFiles.download('https://example.com/report.pdf', {
    name: 'report.pdf',
    onProgress: progress => seen.push(progress),
    signal: controller.signal,
  });
  // In flight until the next macrotask: the wrapper's id is readable, progress is delivered synchronously.
  expect(pendingDownloads()).toEqual([
    {
      downloadId: expect.stringMatching(/^dl-/),
      url: 'https://example.com/report.pdf',
      name: 'report.pdf',
    },
  ]);
  emitDownloadProgress({receivedBytes: 10, totalBytes: 100});
  emitDownloadProgress(
    {receivedBytes: 20, totalBytes: null},
    'https://example.com/report.pdf',
  );
  emitDownloadProgress({receivedBytes: 99, totalBytes: 100}, 'dl-someone-else');
  expect(seen).toEqual([
    {receivedBytes: 10, totalBytes: 100},
    {receivedBytes: 20, totalBytes: null},
  ]);
  await expect(downloading).resolves.toMatchObject({
    ok: true,
    name: 'report.pdf',
    httpStatus: 200,
  });
  expect(pendingDownloads()).toEqual([]);
  await expect(AstryxFiles.list()).resolves.toMatchObject({
    ok: true,
    entries: [{name: 'report.pdf'}],
  });

  // Abort while in flight: the wrapper's cancelDownload reaches the fake, which settles the download as cancelled.
  const aborting = new AbortController();
  const cancelled = AstryxFiles.download('https://example.com/big.bin', {
    signal: aborting.signal,
  });
  expect(pendingDownloads()).toHaveLength(1);
  aborting.abort();
  await expect(cancelled).resolves.toEqual({ok: false, reason: 'cancelled'});
  expect(pendingDownloads()).toEqual([]);
  // Cancelling a download that is not running is `not-found` natively (the wrapper never surfaces it: nothing to cancel).
  await expect(
    (
      fakeModule('files', 'current') as {
        cancelDownload(request: {
          downloadId: string;
        }): Promise<{status: string; reason: string}>;
      }
    ).cancelDownload({downloadId: 'dl-gone'}),
  ).resolves.toMatchObject({status: 'error', reason: 'not-found'});

  // A download that asked for no progress gets none, even when a test emits for every download.
  const silent = AstryxFiles.download('https://example.com/quiet.bin');
  emitDownloadProgress({receivedBytes: 1, totalBytes: 1});
  await expect(silent).resolves.toMatchObject({ok: true});
  expect(seen).toHaveLength(2);

  // Files 3 options are validated as the natives do; an older binary refuses them as `unsupported` before the call.
  await expect(
    AstryxFiles.download('https://example.com/a', {
      redirect: 'sometimes' as 'follow',
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  await expect(
    AstryxFiles.download('https://example.com/a', {
      credentials: 'maybe' as 'omit',
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  await expect(
    AstryxFiles.download('https://example.com/a', {timeoutMs: -1}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-option'});
  await expect(
    AstryxFiles.download('ftp://example.com/a'),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-url'});
  mockPlatform({files: {getConstants: () => ({version: 2})}});
  await expect(
    AstryxFiles.download('https://example.com/a', {timeoutMs: 1000}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
});

test('linked: a binary whose app opted some capabilities in — the others answer not-linked, and the current platform info links every one', async () => {
  // The current fake is a version-2 binary with the whole list, so nothing reads as not-linked by accident.
  mockPlatform({platformInfo: 'current'});
  expect(AstryxPlatform.linkState('pdf')).toBe('linked');
  expect(AstryxPlatform.linkState('preview')).toBe('linked');
  resetPlatformForTesting();

  const mock = mockPlatform({
    linked: ['camera'],
    audio: 'absent',
    barcode: 'absent',
  });
  expect(AstryxPlatform.linkState('core')).toBe('linked');
  expect(AstryxPlatform.linkState('camera')).toBe('linked');
  expect(AstryxPlatform.linkState('pdf')).toBe('not-linked');
  expect(AstryxPlatform.linkState('media')).toBe('not-linked');
  expect(AstryxPlatform.linkState('preview')).toBe('not-linked');
  // A capability object without its native code answers the common reason `not-linked` (the fallback is the same as no-module).
  expect(
    await AstryxAudio.open({uri: 'https://example.com/a.mp3'}),
  ).toMatchObject({ok: false, reason: 'not-linked'});
  // The linked camera's decoder, absent in Jest, keeps `no-module` (its code is linked; the module itself is what is missing here).
  await expect(
    AstryxBarcode.decodeImage({uri: 'file:///a.png', types: ['qr']}),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
  // The platform info itself still answers (version 2, the narrowed constant).
  expect(AstryxPlatformInfo.version()).toBe(
    CURRENT_MODULE_VERSIONS.platformInfo,
  );
  expect(
    (
      fakeModule('platformInfo', 'current') as {
        getConstants(): {capabilities: string};
      }
    ).getConstants().capabilities,
  ).toBe('camera,controls,media,microphone,pdf,photos,preview,web');
  mock.restore();
  expect(AstryxPlatform.linkState('pdf')).toBe('no-module');

  // A core-only binary; and `linked` over an absent module changes nothing (no module is no module).
  mockPlatform({linked: []});
  expect(AstryxPlatform.linkState('camera')).toBe('not-linked');
  resetPlatformForTesting();
  mockPlatform({linked: ['pdf'], platformInfo: 'absent'});
  expect(AstryxPlatform.linkState('pdf')).toBe('no-module');
});

test('a partial shape scripts one method over the current fake; views are registered by component name; restore puts everything back', async () => {
  const mock = mockPlatform({
    filePicker: {
      pick: async () => ({
        status: 'picked',
        files: [
          {uri: 'file:///p.jpg', name: 'p.jpg', size: 10, type: 'image/jpeg'},
        ],
        reason: '',
        message: '',
      }),
    },
    views: {PdfView: true, AstryxCameraView: true},
    capabilities: {camera: null},
  });
  expect(AstryxFilePicker.isAvailable()).toBe(true);
  await expect(
    AstryxFilePicker.pick({
      source: 'photos',
      isMultiple: false,
      limit: 0,
      media: 'all',
      mimeTypes: [],
      extensions: [],
    }),
  ).resolves.toEqual({
    ok: true,
    files: [
      {uri: 'file:///p.jpg', name: 'p.jpg', size: 10, type: 'image/jpeg'},
    ],
  });
  expect(nativeViewName('PdfView')).toBe('AstryxPdfView');
  expect(nativeViewName('GlassContainerView')).toBe('AstryxGlassContainerView');
  expect(nativeViewName('NativeGlassView')).toBe('AstryxGlassView');
  expect(AstryxPlatform.isRegistered('AstryxPdfView')).toBe(true);
  expect(AstryxPlatform.isRegistered('AstryxCameraView')).toBe(true);
  expect(AstryxPlatform.capability('camera')).toBeNull();
  mock.restore();
  expect(AstryxFilePicker.isAvailable()).toBe(false);
  expect(AstryxPlatform.isRegistered('AstryxPdfView')).toBe(false);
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

test("every 'old' fake is the first release's version with only its methods (src/specs/first-release.json)", () => {
  const later: Partial<Record<ModuleKey, string[]>> = {
    storage: ['clearProjectData'],
    files: ['downloadToCache', 'listCache', 'trimCache', 'clearCache'],
    network: ['getCookies', 'clearCookies'],
    actionSheet: ['present'],
    authSession: ['getRedirectUri', 'createPkce'],
    platformInfo: ['getMemory', 'getBundleSize'],
  };
  for (const key of Object.keys(CURRENT_MODULE_VERSIONS) as ModuleKey[]) {
    const release = firstRelease[SPEC_OF[key]];
    const old = fakeModule(key, 'old') as Record<string, unknown>;
    expect([key, (old.getConstants as () => {version: number})()]).toEqual([
      key,
      {version: release.version},
    ]);
    for (const method of release.methods)
      expect([key, method, typeof old[method]]).toEqual([
        key,
        method,
        'function',
      ]);
    for (const method of later[key] ?? [])
      expect([key, method, old[method]]).toEqual([key, method, undefined]);
    expect(Object.keys(old).sort()).toEqual(
      ['getConstants', ...release.methods].sort(),
    );
  }
  mockPlatform({storage: 'old'});
  expect(AstryxStorage.version()).toBe(
    firstRelease.NativeAstryxStorage.version,
  );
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

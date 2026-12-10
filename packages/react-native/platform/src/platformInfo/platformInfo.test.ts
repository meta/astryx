// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxPlatformInfo over a mocked module, and both native feature tables list the same features. The component
 * revisions are checked against the specs by scripts/check-platform-capabilities.mjs (C10).
 */
import fs from 'fs';
import path from 'path';
import {
  AstryxPlatformInfo,
  PLATFORM_FEATURE_NAMES,
  setPlatformInfoModuleForTesting,
} from './platformInfo';
import {AstryxPlatform} from '../platform';
import type {Spec} from '../specs/NativeAstryxPlatformInfo';

const ROOT = path.resolve(__dirname, '../..');
const IOS = fs.readFileSync(
  path.join(ROOT, 'ios/AstryxPlatformInfoService.mm'),
  'utf8',
);
const ANDROID = fs.readFileSync(
  path.join(
    ROOT,
    'android/src/main/java/org/astryx/platform/AstryxPlatformInfoWork.kt',
  ),
  'utf8',
);

const between = (text: string, marker: string) =>
  text.split(`BEGIN ${marker}`)[1]!.split(`END ${marker}`)[0]!;

afterEach(() => setPlatformInfoModuleForTesting(undefined));

test('get() reads the info once and keeps it; supports() reads a feature (null while unknown); no module, no claims', async () => {
  const getInfo = jest.fn(async () => ({
    status: 'ok',
    platform: 'android',
    namespace: 'preview-0123456789abcdef',
    components: [{name: 'AstryxWebView', revision: 4}],
    features: [
      {
        name: 'authSession.prefersEphemeral',
        isSupported: false,
        note: 'Custom Tabs share cookies',
      },
      {name: 'datePicker.dialogModule', isSupported: true, note: ''},
    ],
    compat: [{name: 'webViewMultiProfile', isOk: true, note: ''}],
    reason: '',
    message: '',
  }));
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 1,
      app: {version: '1.4.0', build: '212', identifier: 'com.example.app'},
    }),
    getInfo,
  } as unknown as Spec);
  expect(AstryxPlatformInfo.app).toEqual({
    version: '1.4.0',
    build: '212',
    identifier: 'com.example.app',
  });
  expect(AstryxPlatformInfo.supports('datePicker.dialogModule')).toBeNull();
  const first = await AstryxPlatformInfo.get();
  expect(first).toMatchObject({
    ok: true,
    info: {
      platform: 'android',
      namespace: 'preview-0123456789abcdef',
      components: {AstryxWebView: 4},
    },
  });
  await AstryxPlatformInfo.get();
  expect(getInfo).toHaveBeenCalledTimes(1);
  expect(AstryxPlatformInfo.supports('datePicker.dialogModule')).toBe(true);
  expect(AstryxPlatformInfo.supports('authSession.prefersEphemeral')).toBe(
    false,
  );
  // A name this binary did not report is unknown, not false.
  expect(AstryxPlatformInfo.supports('files.shareCompletion')).toBeNull();
  setPlatformInfoModuleForTesting(null);
  expect(AstryxPlatformInfo.app).toBeNull();
  await expect(AstryxPlatformInfo.get()).resolves.toMatchObject({
    ok: false,
    reason: 'no-module',
  });
  expect(AstryxPlatformInfo.supports('datePicker.dialogModule')).toBeNull();
});

test('app.installedAt (version 4) is the ISO 8601 install time; a revision-3 binary, or one that could not read it, has none', () => {
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 4,
      app: {
        version: '1.4.0',
        build: '212',
        identifier: 'com.example.app',
        installedAt: '2026-11-11T22:14:00Z',
      },
      components: [],
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.app).toEqual({
    version: '1.4.0',
    build: '212',
    identifier: 'com.example.app',
    installedAt: '2026-11-11T22:14:00Z',
  });
  // '' (a revision-4 binary that could not read the date) reads as undefined, like a revision-3 binary's missing key.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 4,
      app: {
        version: '1.4.0',
        build: '212',
        identifier: 'com.example.app',
        installedAt: '',
      },
      components: [],
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.app?.installedAt).toBeUndefined();
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 3,
      app: {version: '1.4.0', build: '212', identifier: 'com.example.app'},
      components: [],
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.app).toEqual({
    version: '1.4.0',
    build: '212',
    identifier: 'com.example.app',
  });
  expect('installedAt' in (AstryxPlatformInfo.app ?? {})).toBe(false);
});

test('componentRevision reads the constants synchronously (version 3), else the last get(); null while unknown', async () => {
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 3,
      app: {version: '', build: '', identifier: ''},
      components: [{name: 'AstryxZoomPager', revision: 2}],
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.componentRevision('AstryxZoomPager')).toBe(2);
  expect(AstryxPlatformInfo.hasComponentRevision('AstryxZoomPager', 2)).toBe(
    true,
  );
  expect(AstryxPlatformInfo.hasComponentRevision('AstryxZoomPager', 3)).toBe(
    false,
  );
  expect(AstryxPlatformInfo.componentRevision('AstryxNothing')).toBeNull();
  // An older binary (no components constant): unknown until get() answers.
  const getInfo = jest.fn(async () => ({
    status: 'ok',
    platform: 'ios',
    namespace: 'app',
    components: [{name: 'AstryxZoomPager', revision: 1}],
    features: [],
    compat: [],
    reason: '',
    message: '',
  }));
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 1,
      app: {version: '', build: '', identifier: ''},
    }),
    getInfo,
  } as unknown as Spec);
  expect(AstryxPlatformInfo.componentRevision('AstryxZoomPager')).toBeNull();
  await AstryxPlatformInfo.get();
  expect(AstryxPlatformInfo.componentRevision('AstryxZoomPager')).toBe(1);
  expect(AstryxPlatformInfo.hasComponentRevision('AstryxZoomPager', 2)).toBe(
    false,
  );
  setPlatformInfoModuleForTesting(null);
  expect(AstryxPlatformInfo.componentRevision('AstryxZoomPager')).toBeNull();
});

test('app and capabilities never throw: null without the module, when the constants throw or carry no app; the list as the binary says it', () => {
  setPlatformInfoModuleForTesting({
    getConstants: () => {
      throw new Error('no constants');
    },
  } as unknown as Spec);
  expect(AstryxPlatformInfo.app).toBeNull();
  expect(AstryxPlatformInfo.capabilities).toBeNull();
  expect(AstryxPlatformInfo.version()).toBeNull();
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 2}),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.app).toBeNull();
  // Version 1: no list, so null (every capability linked by 0.1 compatibility); version 2: the list, '' being core only.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 1,
      app: {version: '1', build: '1', identifier: 'org.example'},
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.capabilities).toBeNull();
  expect(AstryxPlatform.linkState('camera')).toBe('linked');
  // A later revision without the list (version 3 adds `components`; a bad merge could drop `capabilities`): null, and every capability `no-module`.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 3,
      app: {version: '1', build: '1', identifier: 'org.example'},
      components: [],
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.capabilities).toBeNull();
  expect(AstryxPlatform.linkState('camera')).toBe('no-module');
  expect(AstryxPlatform.linkState('core')).toBe('linked');
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 2,
      app: {version: '1', build: '1', identifier: 'org.example'},
      capabilities: 'camera,pdf',
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.capabilities).toEqual(['camera', 'pdf']);
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 2,
      app: {version: '1', build: '1', identifier: 'org.example'},
      capabilities: '',
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.capabilities).toEqual([]);
  setPlatformInfoModuleForTesting(null);
  expect(AstryxPlatformInfo.capabilities).toBeNull();
});

test('get() keeps the namespace the binary names: an empty one stays empty (never dressed as app)', async () => {
  const getInfo = jest.fn(async () => ({
    status: 'ok',
    platform: 'ios',
    namespace: '',
    components: [],
    features: [],
    compat: [],
    reason: '',
    message: '',
  }));
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 2,
      app: {version: '1', build: '1', identifier: 'org.example'},
    }),
    getInfo,
  } as unknown as Spec);
  await expect(AstryxPlatformInfo.get()).resolves.toMatchObject({
    ok: true,
    info: {namespace: ''},
  });
});

test('launch (version 5) is the process start the binary reports; null on an older binary, in a Preview project, or when unknown', () => {
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 5,
      app: {version: '1', build: '1', identifier: 'org.example'},
      launch: {processStartedAt: 1_794_466_760_123.5, isPrewarmed: true},
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.launch).toEqual({
    processStartedAt: 1_794_466_760_123.5,
    isPrewarmed: true,
  });
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 5,
      app: {version: '1', build: '1', identifier: 'org.example'},
      launch: {processStartedAt: 1_794_466_760_123},
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.launch).toEqual({
    processStartedAt: 1_794_466_760_123,
    isPrewarmed: false,
  });
  // A revision-4 binary, a Preview project's runtime (no `launch`), a start the kernel did not give (0), constants that throw.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 4,
      app: {version: '1', build: '1', identifier: 'org.example'},
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.launch).toBeNull();
  setPlatformInfoModuleForTesting({
    getConstants: () => ({
      version: 5,
      app: {version: '1', build: '1', identifier: 'org.example'},
      launch: {processStartedAt: 0, isPrewarmed: false},
    }),
  } as unknown as Spec);
  expect(AstryxPlatformInfo.launch).toBeNull();
  setPlatformInfoModuleForTesting({
    getConstants: () => {
      throw new Error('no constants');
    },
  } as unknown as Spec);
  expect(AstryxPlatformInfo.launch).toBeNull();
  setPlatformInfoModuleForTesting(null);
  expect(AstryxPlatformInfo.launch).toBeNull();
});

test('memory() and bundleSize() (version 5) answer bytes and the measure; refusals are data; an older binary is unsupported', async () => {
  const getMemory = jest.fn(async () => ({
    status: 'ok',
    bytes: 104_857_600,
    measure: 'phys-footprint',
    reason: '',
    message: '',
  }));
  const getBundleSize = jest.fn(async () => ({
    status: 'ok',
    bytes: 52_428_800,
    measure: 'apk-files',
    reason: '',
    message: '',
  }));
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 5}),
    getMemory,
    getBundleSize,
  } as unknown as Spec);
  await expect(AstryxPlatformInfo.memory()).resolves.toEqual({
    ok: true,
    bytes: 104_857_600,
    measure: 'phys-footprint',
  });
  await expect(AstryxPlatformInfo.bundleSize()).resolves.toEqual({
    ok: true,
    bytes: 52_428_800,
    measure: 'apk-files',
  });
  // Each call asks again: memory changes, and nothing is cached.
  await AstryxPlatformInfo.memory();
  expect(getMemory).toHaveBeenCalledTimes(2);
  // A measure token from a newer binary reads as `other`; an ok answer without bytes is an error, never a zero.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 6}),
    getMemory: async () => ({status: 'ok', bytes: 1, measure: 'rss'}),
    getBundleSize: async () => ({status: 'ok', measure: 'bundle-allocated'}),
  } as unknown as Spec);
  await expect(AstryxPlatformInfo.memory()).resolves.toEqual({
    ok: true,
    bytes: 1,
    measure: 'other',
  });
  await expect(AstryxPlatformInfo.bundleSize()).resolves.toMatchObject({
    ok: false,
    reason: 'error',
  });
  // A Preview project's runtime, a system that did not answer, an unknown reason.
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 5}),
    getMemory: async () => ({
      status: 'error',
      bytes: 0,
      measure: 'phys-footprint',
      reason: 'not-allowed',
      message: '',
    }),
    getBundleSize: async () => ({
      status: 'error',
      bytes: 0,
      measure: 'bundle-allocated',
      reason: 'unavailable',
      message: 'The system did not answer',
    }),
  } as unknown as Spec);
  await expect(AstryxPlatformInfo.memory()).resolves.toEqual({
    ok: false,
    reason: 'not-allowed',
  });
  await expect(AstryxPlatformInfo.bundleSize()).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: 'The system did not answer',
  });
  setPlatformInfoModuleForTesting({
    getConstants: () => ({version: 5}),
    getMemory: async () => ({status: 'error', reason: 'something-new'}),
  } as unknown as Spec);
  await expect(AstryxPlatformInfo.memory()).resolves.toMatchObject({
    ok: false,
    reason: 'error',
  });
  // A binary without the method (revision 4 and before); no module at all.
  await expect(AstryxPlatformInfo.bundleSize()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
  setPlatformInfoModuleForTesting(null);
  await expect(AstryxPlatformInfo.memory()).resolves.toMatchObject({
    ok: false,
    reason: 'no-module',
  });
});

test('launch, getMemory and getBundleSize natives answer the app runtime only, on both platforms; the module reports revision 1', () => {
  expect(IOS).toMatch(/kModuleVersion = 1;/);
  expect(ANDROID).toMatch(/MODULE_VERSION = 1\b/);
  for (const [text, measures] of [
    [IOS, ['phys-footprint', 'bundle-allocated']],
    [ANDROID, ['total-pss', 'apk-files']],
  ] as const) {
    for (const measure of measures) expect(text).toContain(`"${measure}"`);
    expect(text).toContain('not-allowed');
  }
  // The measures are the platforms' own reads (the spec's history names them).
  expect(IOS).toMatch(/KERN_PROC_PID/);
  expect(IOS).toMatch(/phys_footprint/);
  expect(IOS).toMatch(/NSURLTotalFileAllocatedSizeKey/);
  expect(ANDROID).toMatch(/Process\.getStartElapsedRealtime\(\)/);
  expect(ANDROID).toMatch(/totalPss/);
  expect(ANDROID).toMatch(/splitSourceDirs/);
});

test('both platforms answer the same feature list', () => {
  const ios = [
    ...between(IOS, 'FEATURES').matchAll(/@\[ @"([\w.]+)", @(YES|NO)/g),
  ].map(match => match[1]);
  const android = [
    ...between(ANDROID, 'FEATURES').matchAll(
      /Triple\("([\w.]+)", (true|false)/g,
    ),
  ].map(match => match[1]);
  expect(ios.length).toBeGreaterThan(5);
  expect([...ios].sort()).toEqual([...android].sort());
  // The closed `PlatformFeatureName` union is that list (a new native feature adds a member here).
  expect([...PLATFORM_FEATURE_NAMES].sort()).toEqual([...ios].sort());
});

test('packageVersion is the package.json version', () => {
  // The library's package.json (the platform is its platform/ folder).
  const pkg = JSON.parse(
    fs.readFileSync(path.join(ROOT, '..', 'package.json'), 'utf8'),
  ) as {version: string};
  expect(AstryxPlatformInfo.packageVersion).toBe(pkg.version);
});

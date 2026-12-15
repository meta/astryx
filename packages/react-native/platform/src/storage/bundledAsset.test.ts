// Copyright (c) Meta Platforms, Inc. and affiliates.

// readBundledAsset over a mocked AstryxFiles module, script URL and fetch: one test per route (an asset number, an
// Android Release resource name, file://, asset://, http(s) from the runtime's own server), the refusals, the project
// boundary (a namespaced runtime: another server's http is refused here; the app's assets are refused natively and
// the native refusal surfaces as `not-allowed`), encodings, and older binaries. The native halves are
// ios/Tests/AstryxBundledAssetTests.mm and android/…/storage/BundledAssetRouteTest.kt.
import {Image} from 'react-native';
import {
  BundledAssetError,
  bundledAssetRoute,
  httpOrigin,
  readBundledAsset,
  setBundledAssetFetchForTesting,
  setBundledAssetFilesModuleForTesting,
  setBundledAssetScriptURLForTesting,
  utf8Base64,
} from './bundledAsset';
import type {Spec} from '../specs/NativeAstryxFiles';

type NativeResult = {
  status: string;
  data?: string;
  size?: number;
  reason?: string;
  message?: string;
};

let resolveSpy: jest.SpyInstance;

function nativeFiles(
  answer: (request: {uri: string; encoding?: string}) => NativeResult,
  version = 4,
) {
  const readBundledAsset = jest.fn(
    async (request: {uri: string; encoding?: string}) => ({
      data: '',
      size: 0,
      reason: '',
      message: '',
      ...answer(request),
    }),
  );
  setBundledAssetFilesModuleForTesting({
    getConstants: () => ({version}),
    readBundledAsset,
  } as unknown as Spec);
  return readBundledAsset;
}

function resolvesTo(uri: string | null) {
  resolveSpy.mockReturnValue(
    uri === null
      ? null
      : ({uri, width: 0, height: 0, scale: 1} as ReturnType<
          typeof Image.resolveAssetSource
        >),
  );
}

async function rejection(
  promise: Promise<unknown>,
): Promise<BundledAssetError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(BundledAssetError);
    return error as BundledAssetError;
  }
  throw new Error('expected a rejection');
}

beforeEach(() => {
  resolveSpy = jest.spyOn(Image, 'resolveAssetSource');
  setBundledAssetScriptURLForTesting(null);
});

afterEach(() => {
  resolveSpy.mockRestore();
  setBundledAssetFilesModuleForTesting(undefined);
  setBundledAssetScriptURLForTesting(undefined);
  setBundledAssetFetchForTesting(undefined);
});

test('an asset number resolves through Image.resolveAssetSource and an iOS Release file:// URL is read natively', async () => {
  resolvesTo(
    'file:///var/containers/Bundle/Application/X/App.app/assets/src/projects/bundled/boundary-probe.jsbundle',
  );
  setBundledAssetScriptURLForTesting(
    'file:///var/containers/Bundle/Application/X/App.app/main.jsbundle',
  );
  const read = nativeFiles(() => ({
    status: 'ok',
    data: 'bundle text',
    size: 11,
  }));
  const fetchSpy = jest.fn();
  setBundledAssetFetchForTesting(fetchSpy as unknown as typeof fetch);
  await expect(readBundledAsset(42)).resolves.toBe('bundle text');
  expect(resolveSpy).toHaveBeenCalledWith(42);
  expect(read).toHaveBeenCalledWith({
    uri: 'file:///var/containers/Bundle/Application/X/App.app/assets/src/projects/bundled/boundary-probe.jsbundle',
    encoding: 'utf8',
  });
  expect(fetchSpy).not.toHaveBeenCalled();
});

test('an Android Release resource name (not a URL) is read natively by name', async () => {
  resolvesTo('src_projects_bundled_boundaryprobe');
  setBundledAssetScriptURLForTesting('assets://index.android.bundle');
  const read = nativeFiles(() => ({status: 'ok', data: 'probe', size: 5}));
  await expect(readBundledAsset(7)).resolves.toBe('probe');
  expect(read).toHaveBeenCalledWith({
    uri: 'src_projects_bundled_boundaryprobe',
    encoding: 'utf8',
  });
});

test('an asset:// or file:///android_asset/ source and base64 go to the native read as given', async () => {
  const read = nativeFiles(request => ({
    status: 'ok',
    data: request.encoding === 'base64' ? 'AQID' : 'x',
  }));
  await expect(
    readBundledAsset({uri: 'asset:///probe/data.bin'}, {encoding: 'base64'}),
  ).resolves.toBe('AQID');
  expect(read).toHaveBeenLastCalledWith({
    uri: 'asset:///probe/data.bin',
    encoding: 'base64',
  });
  await expect(
    readBundledAsset({uri: 'file:///android_asset/probe/data.json'}),
  ).resolves.toBe('x');
  expect(read).toHaveBeenLastCalledWith({
    uri: 'file:///android_asset/probe/data.json',
    encoding: 'utf8',
  });
});

test("http(s) from the runtime's own server (Metro in Debug) is fetched; native is not called", async () => {
  resolvesTo(
    'http://localhost:8081/assets/src/projects/bundled/boundary-probe.jsbundle?platform=ios&hash=1',
  );
  setBundledAssetScriptURLForTesting(
    'http://localhost:8081/index.bundle?platform=ios&dev=true',
  );
  const read = nativeFiles(() => ({status: 'ok', data: 'native'}));
  const fetchSpy = jest.fn(async () => ({
    ok: true,
    status: 200,
    text: async () => 'from metro',
    arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
  }));
  setBundledAssetFetchForTesting(fetchSpy as unknown as typeof fetch);
  await expect(readBundledAsset(1)).resolves.toBe('from metro');
  await expect(readBundledAsset(1, {encoding: 'base64'})).resolves.toBe('AQID');
  expect(read).not.toHaveBeenCalled();
  // A 404 is a missing asset; another failure a network one.
  fetchSpy.mockResolvedValueOnce({ok: false, status: 404} as never);
  expect((await rejection(readBundledAsset(1))).code).toBe('missing');
  fetchSpy.mockRejectedValueOnce(new TypeError('Network request failed'));
  expect((await rejection(readBundledAsset(1))).code).toBe('network');
});

test('http(s) from any other server is refused (a Release app has a file script; a project only its own origin)', async () => {
  const fetchSpy = jest.fn();
  setBundledAssetFetchForTesting(fetchSpy as unknown as typeof fetch);
  setBundledAssetScriptURLForTesting('file:///App.app/main.jsbundle');
  expect(
    (await rejection(readBundledAsset({uri: 'https://example.com/a.json'})))
      .code,
  ).toBe('not-allowed');
  // A namespaced runtime served from its own server: its assets yes, the app's Metro or another host no.
  setBundledAssetScriptURLForTesting(
    'https://project.example:8443/index.bundle?platform=android',
  );
  fetchSpy.mockResolvedValue({ok: true, status: 200, text: async () => 'own'});
  await expect(
    readBundledAsset({uri: 'https://PROJECT.example:8443/assets/a.json'}),
  ).resolves.toBe('own');
  expect(
    (
      await rejection(
        readBundledAsset({uri: 'http://localhost:8081/assets/a.json'}),
      )
    ).code,
  ).toBe('not-allowed');
  expect(
    (
      await rejection(
        readBundledAsset({uri: 'https://project.example/assets/a.json'}),
      )
    ).code,
  ).toBe('not-allowed');
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  expect(bundledAssetRoute('https://a.example/x', null)).toBe('not-allowed');
  expect(httpOrigin('https://user@A.example:443/x')).toBe('https://a.example');
  expect(httpOrigin('http://a.example:80/x')).toBe('http://a.example');
});

test("a namespaced runtime's read of the app's asset is refused natively and surfaces as not-allowed", async () => {
  // The namespaced runtime has the project's own namespace natively; the host package's file and a res/raw name come back refused.
  setBundledAssetScriptURLForTesting(
    'file:///Caches/AstryxFiles/app/astryx-bundled-boundary-probe.jsbundle',
  );
  nativeFiles(() => ({
    status: 'error',
    reason: 'not-allowed',
    message: "Not this runtime's own bundled asset",
  }));
  expect(
    (
      await rejection(
        readBundledAsset({uri: 'file:///App.app/assets/secret.json'}),
      )
    ).code,
  ).toBe('not-allowed');
  expect(
    (await rejection(readBundledAsset({uri: 'src_assets_secret'}))).code,
  ).toBe('not-allowed');
  // An Android runtime with no namespace is refused the same way.
  nativeFiles(() => ({status: 'error', reason: 'no-namespace'}));
  expect(
    (await rejection(readBundledAsset({uri: 'src_assets_secret'}))).code,
  ).toBe('not-allowed');
});

test('native failures map to codes; bad input is refused before any read', async () => {
  const cases: Array<[string, string]> = [
    ['missing-file', 'missing'],
    ['invalid-uri', 'invalid-asset'],
    ['invalid-data', 'invalid-data'],
    ['io', 'io'],
    ['something-new', 'error'],
  ];
  for (const [reason, code] of cases) {
    nativeFiles(() => ({status: 'error', reason}));
    expect(
      (await rejection(readBundledAsset({uri: 'file:///App.app/a'}))).code,
    ).toBe(code);
  }
  const read = nativeFiles(() => ({status: 'ok', data: 'x'}));
  expect(
    (
      await rejection(
        readBundledAsset(
          {uri: 'file:///App.app/a'},
          {encoding: 'latin1' as never},
        ),
      )
    ).code,
  ).toBe('invalid-option');
  expect((await rejection(readBundledAsset({uri: ''}))).code).toBe(
    'invalid-asset',
  );
  expect((await rejection(readBundledAsset('x' as never))).code).toBe(
    'invalid-asset',
  );
  expect((await rejection(readBundledAsset(1.5))).code).toBe('invalid-asset');
  resolvesTo(null);
  expect((await rejection(readBundledAsset(99))).code).toBe('missing');
  expect(read).not.toHaveBeenCalled();
});

test('without the module: no-module; a binary before AstryxFiles 4: unsupported', async () => {
  setBundledAssetFilesModuleForTesting(null);
  expect(
    (await rejection(readBundledAsset({uri: 'file:///App.app/a'}))).code,
  ).toBe('no-module');
  const read = nativeFiles(() => ({status: 'ok', data: 'x'}), 3);
  const error = await rejection(readBundledAsset({uri: 'file:///App.app/a'}));
  expect(error.code).toBe('unsupported');
  expect(error.name).toBe('BundledAssetError');
  expect(read).not.toHaveBeenCalled();
});

test('utf8Base64 encodes UTF-8 bytes (ASCII, 2-, 3- and 4-byte characters)', () => {
  expect(utf8Base64('own')).toBe('b3du');
  expect(utf8Base64('é')).toBe('w6k=');
  expect(utf8Base64('€')).toBe('4oKs');
  expect(utf8Base64('😀')).toBe('8J+YgA==');
  expect(utf8Base64('')).toBe('');
});

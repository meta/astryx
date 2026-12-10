// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebBundles over a mocked TurboModule (null: absent; {}: an older binary). What the handler serves on a device is
// XCTest and simulator evidence (docs/architecture/web-bundled-origin.md).
import {
  AstryxWebBundles,
  bodyRequest,
  isWebBundleName,
  isWebBundlePath,
  isWebBundleResource,
  setWebBundlesModuleForTesting,
  webBundleOrigin,
} from './webBundles';
import type {
  Spec,
  WebBundleRequestEvent,
} from '../specs/web/NativeAstryxWebBundles';

afterEach(() => setWebBundlesModuleForTesting(undefined));

const ok = {status: 'ok', reason: '', message: ''};

function current(overrides: Partial<Record<string, unknown>> = {}): {
  module: Spec;
  register: jest.Mock;
  remove: jest.Mock;
  respond: jest.Mock;
  write: jest.Mock;
  end: jest.Mock;
  listeners: Set<(event: WebBundleRequestEvent) => void>;
} {
  const register = jest.fn(async ({name}: {name: string}) => ({
    status: 'ok',
    origin: `astryx-bundle://${name}`,
    isReplaced: false,
    reason: '',
    message: '',
  }));
  const remove = jest.fn(async () => ok);
  const respond = jest.fn(async () => ok);
  const write = jest.fn(async () => ok);
  const end = jest.fn(async () => ok);
  const listeners = new Set<(event: WebBundleRequestEvent) => void>();
  const onRequest = (listener: (event: WebBundleRequestEvent) => void) => {
    listeners.add(listener);
    return {remove: () => listeners.delete(listener)};
  };
  const module = {
    getConstants: () => ({version: 1}),
    register,
    remove,
    respond,
    write,
    end,
    onRequest,
    ...overrides,
  } as unknown as Spec;
  setWebBundlesModuleForTesting(module);
  return {module, register, remove, respond, write, end, listeners};
}

test('a bundle name is a DNS label; its origin is astryx-bundle://<name>', () => {
  for (const name of [
    'viewer',
    'a',
    'artifacts-viewer',
    'v2',
    `${'a'.repeat(63)}`,
  ])
    expect(isWebBundleName(name)).toBe(true);
  for (const name of [
    '',
    'Viewer',
    '-viewer',
    'viewer-',
    'a.b',
    'a_b',
    'a b',
    'a/b',
    `${'a'.repeat(64)}`,
    7,
    null,
    undefined,
  ])
    expect(isWebBundleName(name)).toBe(false);
  expect(webBundleOrigin('viewer')).toBe('astryx-bundle://viewer');
  expect(webBundleOrigin('Viewer')).toBeNull();
});

test("a folder resource is a relative path inside the app bundle's resources: no leading slash, no empty, dot or double-dot segment, no hidden segment", () => {
  for (const resource of ['ViewerHost', 'web/viewer', 'a-b_c.d/e'])
    expect(isWebBundleResource(resource)).toBe(true);
  for (const resource of [
    '',
    '/ViewerHost',
    'a//b',
    'a/../b',
    './a',
    '.hidden',
    'a/.hidden',
    'a\\b',
    'a\u0000b',
    7,
    undefined,
  ])
    expect(isWebBundleResource(resource)).toBe(false);
});

test("a bundle page's path starts with / and has no dot, double-dot or empty segment, backslash or control character; the query is not checked", () => {
  for (const path of [
    '/',
    '/index.html',
    '/a/b/c.js',
    '/a/',
    '/index.html?id=../x',
    '/x#../y',
    '/a-b_c.d',
    '/a%20b/c.js',
  ])
    expect(isWebBundlePath(path)).toBe(true);
  // The handler's rule, decoded first: an encoded dot-dot, an encoded slash making an empty segment, a hidden segment, a bad escape.
  for (const path of [
    '',
    'index.html',
    '/../a',
    '/a/../b',
    '/./a',
    '/a//b',
    '/a\\b',
    '/a\u0000b',
    '/a\nb',
    '/a/%2e%2e/b',
    '/%2E%2E/x',
    '/a%2F%2Fb',
    '/.hidden/x',
    '/a/.b',
    '/a%2',
    '/%00',
    7,
    undefined,
  ])
    expect(isWebBundlePath(path)).toBe(false);
});

test('register sends the name and resource, answers the origin and whether it replaced; a bad name or resource is invalid-config before anything crosses', async () => {
  const {register} = current();
  expect(AstryxWebBundles.isAvailable()).toBe(true);
  expect(AstryxWebBundles.version()).toBe(1);
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toEqual({
    ok: true,
    origin: 'astryx-bundle://viewer',
    isReplaced: false,
  });
  expect(register).toHaveBeenCalledWith({
    name: 'viewer',
    resource: 'ViewerHost',
  });
  register.mockResolvedValueOnce({
    status: 'ok',
    origin: '',
    isReplaced: true,
    reason: '',
    message: '',
  });
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toEqual({
    ok: true,
    origin: 'astryx-bundle://viewer',
    isReplaced: true,
  });
  register.mockClear();
  await expect(
    AstryxWebBundles.register({
      name: 'Viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.register({name: 'viewer', folder: {resource: 'a/../b'}}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: '/ViewerHost'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.register({name: 'viewer', folder: {resource: '.hidden'}}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.register({name: 'viewer', folder: {resource: ''}}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  expect(register).not.toHaveBeenCalled();
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'web/viewer'},
    }),
  ).resolves.toEqual({
    ok: true,
    origin: 'astryx-bundle://viewer',
    isReplaced: false,
  });
  expect(register).toHaveBeenLastCalledWith({
    name: 'viewer',
    resource: 'web/viewer',
  });
  register.mockResolvedValueOnce({
    status: 'error',
    origin: '',
    isReplaced: false,
    reason: 'not-found',
    message: 'No folder ViewerHost in the app bundle',
  });
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toEqual({
    ok: false,
    reason: 'not-found',
    message: 'No folder ViewerHost in the app bundle',
  });
  register.mockResolvedValueOnce({
    status: 'error',
    origin: '',
    isReplaced: false,
    reason: 'something-new',
    message: 'later',
  });
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toEqual({ok: false, reason: 'error', message: 'later'});
  register.mockRejectedValueOnce(new Error('boom'));
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'error', message: 'boom'});
});

test('remove sends the name; a bad name is invalid-config', async () => {
  const {remove} = current();
  await expect(AstryxWebBundles.remove('viewer')).resolves.toEqual({ok: true});
  expect(remove).toHaveBeenCalledWith({name: 'viewer'});
  await expect(AstryxWebBundles.remove('')).resolves.toMatchObject({
    ok: false,
    reason: 'invalid-config',
  });
});

test('a body is exactly one of text, base64, file or isStream', () => {
  expect(bodyRequest({text: '{}'})).toEqual({text: '{}'});
  expect(bodyRequest({base64: 'AA=='})).toEqual({base64: 'AA=='});
  expect(bodyRequest({file: 'artifact-1.pdf'})).toEqual({
    file: 'artifact-1.pdf',
  });
  expect(bodyRequest({isStream: true})).toEqual({isStream: true});
  expect(bodyRequest({isStream: false} as never)).toBeNull();
  expect(bodyRequest({text: '{}', base64: 'AA=='} as never)).toBeNull();
  expect(bodyRequest({} as never)).toBeNull();
  expect(bodyRequest({text: 7} as never)).toBeNull();
  expect(bodyRequest(null as never)).toBeNull();
});

test('respond flattens the body, status and content range into one request; the seam refuses a bad body, type, status or range as invalid-config', async () => {
  const {respond} = current();
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r1',
      contentType: 'application/json',
      body: {text: '{"a":1}'},
    }),
  ).resolves.toEqual({ok: true});
  expect(respond).toHaveBeenLastCalledWith({
    requestId: 'r1',
    status: 200,
    contentType: 'application/json',
    text: '{"a":1}',
  });
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r2',
      status: 206,
      contentType: 'video/mp4',
      body: {base64: 'AAAA'},
      contentRange: {start: 0, end: 2, total: 10},
    }),
  ).resolves.toEqual({ok: true});
  expect(respond).toHaveBeenLastCalledWith({
    requestId: 'r2',
    status: 206,
    contentType: 'video/mp4',
    base64: 'AAAA',
    contentRangeStart: 0,
    contentRangeEnd: 2,
    contentRangeTotal: 10,
  });
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r3',
      status: 404,
      contentType: 'text/plain',
      body: {text: ''},
      errorCode: 'not-found',
    }),
  ).resolves.toEqual({ok: true});
  expect(respond).toHaveBeenLastCalledWith({
    requestId: 'r3',
    status: 404,
    contentType: 'text/plain',
    text: '',
    errorCode: 'not-found',
  });
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r4',
      contentType: 'application/octet-stream',
      body: {file: 'artifact-1.bin'},
    }),
  ).resolves.toEqual({ok: true});
  expect(respond).toHaveBeenLastCalledWith({
    requestId: 'r4',
    status: 200,
    contentType: 'application/octet-stream',
    file: 'artifact-1.bin',
  });
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r5',
      contentType: 'text/html; charset=utf-8',
      body: {isStream: true},
    }),
  ).resolves.toEqual({ok: true});
  expect(respond).toHaveBeenLastCalledWith({
    requestId: 'r5',
    status: 200,
    contentType: 'text/html; charset=utf-8',
    isStream: true,
  });
  respond.mockClear();
  await expect(
    AstryxWebBundles.respond({
      requestId: '',
      contentType: 'text/plain',
      body: {text: 'x'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r',
      contentType: 'text/plain',
      body: {} as never,
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r',
      contentType: 'nonsense',
      body: {text: 'x'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r',
      status: 99,
      contentType: 'text/plain',
      body: {text: 'x'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r',
      status: 206,
      contentType: 'text/plain',
      body: {text: 'x'},
      contentRange: {start: 5, end: 2, total: 10},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r',
      status: 206,
      contentType: 'text/plain',
      body: {text: 'x'},
      contentRange: {start: 0, end: 10, total: 10},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  expect(respond).not.toHaveBeenCalled();
  respond.mockResolvedValueOnce({
    status: 'error',
    reason: 'no-request',
    message: 'gone',
  });
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r9',
      contentType: 'text/plain',
      body: {text: 'x'},
    }),
  ).resolves.toEqual({ok: false, reason: 'no-request', message: 'gone'});
});

test('write and end send the request id (and the chunk); nothing rejects', async () => {
  const {write, end} = current();
  await expect(
    AstryxWebBundles.write({requestId: 'r1', base64: 'AAAA'}),
  ).resolves.toEqual({ok: true});
  expect(write).toHaveBeenCalledWith({requestId: 'r1', base64: 'AAAA'});
  await expect(AstryxWebBundles.end({requestId: 'r1'})).resolves.toEqual({
    ok: true,
  });
  expect(end).toHaveBeenCalledWith({requestId: 'r1'});
  await expect(
    AstryxWebBundles.write({requestId: '', base64: 'AAAA'}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-config'});
  await expect(AstryxWebBundles.end({requestId: ''})).resolves.toMatchObject({
    ok: false,
    reason: 'invalid-config',
  });
  end.mockRejectedValueOnce(new Error('boom'));
  await expect(AstryxWebBundles.end({requestId: 'r1'})).resolves.toMatchObject({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

test("subscribe hands the page's requests over with defensive fields; the returned function unsubscribes; without the emitter it is a no-op", () => {
  const {listeners} = current();
  const seen: unknown[] = [];
  const unsubscribe = AstryxWebBundles.subscribe(request => seen.push(request));
  expect(listeners.size).toBe(1);
  const emit = (event: unknown) =>
    listeners.forEach(listener => listener(event as WebBundleRequestEvent));
  emit({
    requestId: 'r1',
    name: 'viewer',
    path: '/bytes/1/2/a.png',
    query: 'v=3',
    hasRange: true,
    rangeStart: 10,
    rangeEnd: 19,
  });
  emit({
    requestId: 'r2',
    name: 'viewer',
    path: '/render-info',
    query: '',
    hasRange: false,
    rangeStart: 0,
    rangeEnd: 0,
  });
  emit({
    requestId: 'r3',
    name: 'viewer',
    path: '/x',
    hasRange: true,
    rangeStart: 5,
  }); // an open range: to the end
  emit({requestId: '', name: 'viewer', path: '/x'}); // no id: dropped
  emit(null);
  expect(seen).toEqual([
    {
      requestId: 'r1',
      name: 'viewer',
      path: '/bytes/1/2/a.png',
      query: 'v=3',
      hasRange: true,
      rangeStart: 10,
      rangeEnd: 19,
    },
    {
      requestId: 'r2',
      name: 'viewer',
      path: '/render-info',
      query: '',
      hasRange: false,
      rangeStart: 0,
      rangeEnd: -1,
    },
    {
      requestId: 'r3',
      name: 'viewer',
      path: '/x',
      query: '',
      hasRange: true,
      rangeStart: 5,
      rangeEnd: -1,
    },
  ]);
  unsubscribe();
  expect(listeners.size).toBe(0);
  setWebBundlesModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(() => AstryxWebBundles.subscribe(() => undefined)()).not.toThrow();
  setWebBundlesModuleForTesting(null);
  expect(() => AstryxWebBundles.subscribe(() => undefined)()).not.toThrow();
});

test('without the module no-module; an older binary unsupported; nothing rejects', async () => {
  setWebBundlesModuleForTesting(null);
  expect(AstryxWebBundles.isAvailable()).toBe(false);
  expect(AstryxWebBundles.version()).toBeNull();
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
  await expect(AstryxWebBundles.remove('viewer')).resolves.toMatchObject({
    ok: false,
    reason: 'no-module',
  });
  await expect(
    AstryxWebBundles.respond({
      requestId: 'r',
      contentType: 'text/plain',
      body: {text: 'x'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
  setWebBundlesModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(
    AstryxWebBundles.write({requestId: 'r', base64: 'AA=='}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(AstryxWebBundles.end({requestId: 'r'})).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
});

test('the object is a member of the web capability module and the testing double records what it saw and scripts requests', async () => {
  const {AstryxPlatform} = require('../index') as typeof import('../index');
  expect(AstryxPlatform.capability('web')?.AstryxWebBundles).toBe(
    AstryxWebBundles,
  );
  const {mockWebBundles, webBundlesState, emitWebBundleRequest, mockPlatform} =
    require('../testing/index') as typeof import('../testing/index');
  const double = mockWebBundles();
  await expect(
    double.register({name: 'viewer', folder: {resource: 'ViewerHost'}}),
  ).resolves.toEqual({
    ok: true,
    origin: 'astryx-bundle://viewer',
    isReplaced: false,
  });
  await expect(
    double.register({name: 'viewer', folder: {resource: 'ViewerHost2'}}),
  ).resolves.toEqual({
    ok: true,
    origin: 'astryx-bundle://viewer',
    isReplaced: true,
  });
  const seen: string[] = [];
  const unsubscribe = double.subscribe(request =>
    seen.push(`${request.name}${request.path}?${request.query}`),
  );
  const id = emitWebBundleRequest({
    name: 'viewer',
    path: '/render-info',
    query: 'id=1',
  });
  expect(seen).toEqual(['viewer/render-info?id=1']);
  await expect(
    double.respond({
      requestId: id,
      contentType: 'application/json',
      body: {text: '{}'},
    }),
  ).resolves.toEqual({ok: true});
  await expect(
    double.respond({
      requestId: id,
      contentType: 'application/json',
      body: {text: '{}'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'no-request'});
  await expect(
    double.respond({
      requestId: 'never-asked',
      contentType: 'application/json',
      body: {text: '{}'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'no-request'});
  const streamed = emitWebBundleRequest({name: 'viewer', path: '/bytes/a.bin'});
  await expect(
    double.respond({
      requestId: streamed,
      contentType: 'application/octet-stream',
      body: {isStream: true},
    }),
  ).resolves.toEqual({ok: true});
  await expect(
    double.write({requestId: streamed, base64: 'AAAA'}),
  ).resolves.toEqual({ok: true});
  await expect(
    double.write({requestId: streamed, base64: 'BBBB'}),
  ).resolves.toEqual({ok: true});
  await expect(double.end({requestId: streamed})).resolves.toEqual({ok: true});
  await expect(
    double.write({requestId: streamed, base64: 'CCCC'}),
  ).resolves.toMatchObject({ok: false, reason: 'no-request'});
  expect(webBundlesState()).toEqual({
    bundles: {viewer: 'ViewerHost2'},
    responses: [
      {
        requestId: id,
        status: 200,
        contentType: 'application/json',
        body: 'text',
      },
      {
        requestId: streamed,
        status: 200,
        contentType: 'application/octet-stream',
        body: 'stream',
      },
    ],
    chunks: {[streamed]: 2},
    ended: [streamed],
  });
  await expect(double.remove('viewer')).resolves.toEqual({ok: true});
  expect(webBundlesState().bundles).toEqual({});
  unsubscribe();
  mockPlatform({webBundles: 'absent'});
  await expect(
    AstryxWebBundles.register({
      name: 'viewer',
      folder: {resource: 'ViewerHost'},
    }),
  ).resolves.toMatchObject({ok: false, reason: 'no-module'});
});

describe('prewarm (version 3, iOS)', () => {
  const flush = () => new Promise(resolve => setTimeout(resolve, 0));
  const warmModule = (version = 3) => {
    const prewarm = jest.fn(async () => ({
      status: 'ok',
      poolId: 'pool-1',
      reason: '',
      message: '',
    }));
    const releaseWarm = jest.fn(async () => ok);
    current({getConstants: () => ({version}), prewarm, releaseWarm});
    return {prewarm, releaseWarm};
  };

  test('asks for the pool with the defaults (path /index.html, count 1) and the returned function releases it once', async () => {
    const {prewarm, releaseWarm} = warmModule();
    const release = AstryxWebBundles.prewarm({name: 'viewer'});
    expect(prewarm).toHaveBeenCalledWith({
      name: 'viewer',
      path: '/index.html',
      count: 1,
    });
    await flush();
    release();
    release();
    expect(releaseWarm).toHaveBeenCalledTimes(1);
    expect(releaseWarm).toHaveBeenCalledWith({poolId: 'pool-1'});
    AstryxWebBundles.prewarm({
      name: 'viewer',
      path: '/index.html?id=2',
      count: 3,
    });
    expect(prewarm).toHaveBeenLastCalledWith({
      name: 'viewer',
      path: '/index.html?id=2',
      count: 3,
    });
  });

  test('a release before the pool exists releases it as soon as it does', async () => {
    const {releaseWarm} = warmModule();
    const release = AstryxWebBundles.prewarm({name: 'viewer', count: 2});
    release();
    expect(releaseWarm).not.toHaveBeenCalled();
    await flush();
    expect(releaseWarm).toHaveBeenCalledWith({poolId: 'pool-1'});
  });

  test('a bad name, path or count keeps nothing and asks nothing (no cap on count)', () => {
    const {prewarm} = warmModule();
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    for (const options of [
      {name: 'Viewer'},
      {name: 'viewer', path: 'index.html'},
      {name: 'viewer', path: '/../x'},
      {name: 'viewer', count: 0},
      {name: 'viewer', count: 1.5},
    ]) {
      expect(typeof AstryxWebBundles.prewarm(options)).toBe('function');
    }
    expect(prewarm).not.toHaveBeenCalled();
    AstryxWebBundles.prewarm({name: 'viewer', count: 500});
    expect(prewarm).toHaveBeenCalledWith({
      name: 'viewer',
      path: '/index.html',
      count: 500,
    });
    warn.mockRestore();
  });

  test('a binary before version 3, Android and no module keep nothing; the release function is a no-op', () => {
    const {prewarm} = warmModule(2);
    AstryxWebBundles.prewarm({name: 'viewer'})();
    expect(prewarm).not.toHaveBeenCalled();
    const {Platform} = require('react-native');
    const os = Platform.OS;
    try {
      const android = warmModule(3);
      Platform.OS = 'android';
      AstryxWebBundles.prewarm({name: 'viewer'})();
      expect(android.prewarm).not.toHaveBeenCalled();
    } finally {
      Platform.OS = os;
    }
    setWebBundlesModuleForTesting(null);
    expect(() => AstryxWebBundles.prewarm({name: 'viewer'})()).not.toThrow();
  });

  test('the testing double keeps the pool until released, and forgets it with the bundle', async () => {
    const {mockWebBundles, webBundlesWarmPools} =
      require('../testing/index') as typeof import('../testing/index');
    const double = mockWebBundles();
    await double.register({name: 'viewer', folder: {resource: 'ViewerHost'}});
    const release = double.prewarm({name: 'viewer', count: 2});
    await flush();
    expect(Object.values(webBundlesWarmPools())).toEqual([
      {name: 'viewer', path: '/index.html', count: 2},
    ]);
    release();
    await flush();
    expect(webBundlesWarmPools()).toEqual({});
    double.prewarm({name: 'viewer'});
    await flush();
    await double.remove('viewer');
    expect(webBundlesWarmPools()).toEqual({});
  });
});

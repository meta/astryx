// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCookies over a mocked Network module (version 2: names and clear) and the `/testing` fake. The jar itself
// (NSHTTPCookieStorage, CookieManager, the engine's jar file) is device and engine evidence, not a Jest fact.
import {
  AstryxCookies,
  checkCookie,
  cookieUrlParts,
  isAllowedCookieDomain,
  toCookie,
} from './cookies';
import {AstryxNetwork} from './network';
import {
  mockPlatform,
  setMockCookieNames,
  setNetworkModuleForTesting,
} from '../testing';
import type {Spec} from '../specs/NativeAstryxNetwork';

afterEach(() => setNetworkModuleForTesting(undefined));

const named = (name: string) => ({
  name,
  value: null,
  domain: null,
  path: null,
  isSecure: null,
  isHttpOnly: null,
  expiresAt: null,
  sameSite: null,
});

test('without the module: no-module; a binary older than version 2: not available, unsupported', async () => {
  setNetworkModuleForTesting(null);
  expect(AstryxCookies.isAvailable()).toBe(false);
  expect(AstryxCookies.version()).toBeNull();
  await expect(AstryxCookies.get('https://example.com/')).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
  // `isAvailable()` = linked and every method runs: a Network 1 binary has no cookie methods, so it is false there.
  setNetworkModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  expect(AstryxCookies.isAvailable()).toBe(false);
  expect(AstryxCookies.version()).toBe(1);
  await expect(
    AstryxCookies.get('https://example.com/'),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(AstryxCookies.clear()).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
});

test('get lists the names the jar would send (values and flags stay native in version 2); the namespace crosses', async () => {
  const getCookies = jest.fn(async () => ({
    status: 'ok',
    names: ['sid', '', 7, 'csrf'],
    removed: 0,
    namespace: 'preview-0123456789abcdef',
    reason: '',
    message: '',
  }));
  setNetworkModuleForTesting({
    getConstants: () => ({version: 2}),
    getCookies,
  } as unknown as Spec);
  expect(AstryxCookies.isAvailable()).toBe(true);
  await expect(
    AstryxCookies.get('https://app.example.com/api'),
  ).resolves.toEqual({
    ok: true,
    cookies: [named('sid'), named('csrf')],
    namespace: 'preview-0123456789abcdef',
  });
  expect(getCookies).toHaveBeenCalledWith({url: 'https://app.example.com/api'});
});

test('get refuses anything but an http(s) URL before the native side sees it', async () => {
  const getCookies = jest.fn();
  setNetworkModuleForTesting({
    getConstants: () => ({version: 2}),
    getCookies,
  } as unknown as Spec);
  for (const url of [
    '',
    'example.com',
    'file:///etc/hosts',
    'data:text/plain,hi',
    42 as unknown as string,
  ]) {
    await expect(AstryxCookies.get(url)).resolves.toEqual({
      ok: false,
      reason: 'invalid-url',
      message: 'An http or https URL',
    });
  }
  expect(getCookies).not.toHaveBeenCalled();
});

test('native failures: known reasons pass through, unknown ones become error; a throw is error; nothing rejects', async () => {
  const getCookies = jest.fn(async () => ({
    status: 'error',
    names: [],
    removed: 0,
    namespace: '',
    reason: 'unavailable',
    message: 'No cookie store',
  }));
  const clearCookies = jest.fn(async () => ({
    status: 'error',
    names: [],
    removed: 0,
    namespace: '',
    reason: 'gremlins',
    message: '',
  }));
  setNetworkModuleForTesting({
    getConstants: () => ({version: 2}),
    getCookies,
    clearCookies,
  } as unknown as Spec);
  await expect(AstryxCookies.get('http://localhost:8081/')).resolves.toEqual({
    ok: false,
    reason: 'unavailable',
    message: 'No cookie store',
  });
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: false,
    reason: 'error',
  });
  clearCookies.mockRejectedValueOnce(new Error('boom'));
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
});

test('clear reports how many went (-1 where the platform does not count) and the namespace', async () => {
  const clearCookies = jest.fn(async () => ({
    status: 'ok',
    names: [],
    removed: 3,
    namespace: 'app',
    reason: '',
    message: '',
  }));
  setNetworkModuleForTesting({
    getConstants: () => ({version: 2}),
    clearCookies,
  } as unknown as Spec);
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: true,
    removed: 3,
    namespace: 'app',
  });
  // A binary that names no namespace: '' crosses as it is (never dressed up as `app`).
  clearCookies.mockResolvedValueOnce({
    status: 'ok',
    names: [],
    removed: Number.NaN,
    namespace: '',
    reason: '',
    message: '',
  });
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: true,
    removed: -1,
    namespace: '',
  });
});

test('/testing: the current fake holds the scripted names; the deprecated AstryxNetwork wrappers read the same jar', async () => {
  const platform = mockPlatform({network: 'current'});
  setMockCookieNames(['sid']);
  await expect(AstryxCookies.get('https://example.com/')).resolves.toEqual({
    ok: true,
    cookies: [
      {
        name: 'sid',
        value: null,
        domain: null,
        path: '/',
        isSecure: false,
        isHttpOnly: true,
        sameSite: 'lax',
        expiresAt: null,
      },
    ],
    namespace: 'app',
  });
  await expect(
    AstryxNetwork.cookieNames('https://example.com/'),
  ).resolves.toEqual({ok: true, names: ['sid'], namespace: 'app'});
  await expect(AstryxNetwork.clearCookies()).resolves.toEqual({
    ok: true,
    removed: 1,
    namespace: 'app',
  });
  await expect(AstryxCookies.get('https://example.com/')).resolves.toEqual({
    ok: true,
    cookies: [],
    namespace: 'app',
  });
  platform.restore();
});

// Network version 4: values, flags, set and remove.
function fake(version = 4, overrides: Record<string, unknown> = {}) {
  const module = {
    getConstants: () => ({version}),
    setCookie: jest.fn(async () => ({
      status: 'ok',
      removed: 0,
      namespace: 'preview-1',
      reason: '',
      message: '',
    })),
    listCookies: jest.fn(async () => ({
      status: 'ok',
      namespace: 'preview-1',
      reason: '',
      message: '',
      cookies: [
        {
          name: 'session',
          value: '',
          domain: 'app.example.com',
          path: '/',
          secure: true,
          httpOnly: true,
          sameSite: 'lax',
          expires: -1,
        },
        {
          name: 'theme',
          value: 'dark',
          domain: '.example.com',
          path: '/',
          secure: false,
          httpOnly: false,
          sameSite: '',
          expires: 1_900_000_000_000,
        },
      ],
    })),
    removeCookie: jest.fn(async () => ({
      status: 'ok',
      removed: 1,
      namespace: 'preview-1',
      reason: '',
      message: '',
    })),
    clearCookies: jest.fn(async () => ({
      status: 'ok',
      names: [],
      removed: 4,
      namespace: 'preview-1',
      reason: '',
      message: '',
    })),
    ...overrides,
  };
  setNetworkModuleForTesting(module as unknown as Spec);
  return module;
}

test('cookieUrlParts and the domain rule', () => {
  expect(cookieUrlParts('https://App.Example.com:8443/x?y')).toEqual({
    scheme: 'https',
    host: 'app.example.com',
    path: '/x',
  });
  expect(cookieUrlParts('ftp://x.com')).toBeNull();
  expect(cookieUrlParts('not a url')).toBeNull();
  expect(isAllowedCookieDomain('app.example.com', 'app.example.com')).toBe(
    true,
  );
  expect(isAllowedCookieDomain('.example.com', 'app.example.com')).toBe(true);
  expect(isAllowedCookieDomain('example.com', 'notexample.com')).toBe(false);
  expect(isAllowedCookieDomain('com', 'app.example.com')).toBe(false);
  // A public suffix with dots (co.uk) passes this structural half; the native side refuses it with the PSL table.
  expect(isAllowedCookieDomain('co.uk', 'app.example.co.uk')).toBe(true);
  expect(isAllowedCookieDomain('example.co.uk', 'app.example.co.uk')).toBe(
    true,
  );
  expect(isAllowedCookieDomain('0.1', '10.0.0.1')).toBe(false);
  expect(isAllowedCookieDomain('other.com', 'app.example.com')).toBe(false);
});

test('checkCookie resolves the safe defaults', () => {
  expect(
    checkCookie(
      {url: 'https://app.example.com/a/b', name: 'session', value: 'abc'},
      1000,
    ),
  ).toEqual({
    ok: true,
    request: {
      url: 'https://app.example.com/a/b',
      name: 'session',
      value: 'abc',
      path: '/',
      domain: '',
      secure: true,
      httpOnly: true,
      sameSite: 'lax',
      expires: -1,
    },
  });
  const plain = checkCookie({
    url: 'http://localhost:8080/',
    name: 'a',
    value: 'b',
  });
  expect(plain.ok && plain.request.secure).toBe(false);
  const parent = checkCookie(
    {
      url: 'https://app.example.com/',
      name: 'a',
      value: 'b',
      domain: '.Example.com',
      maxAgeSeconds: 60,
      isHttpOnly: false,
      sameSite: 'strict',
    },
    1000,
  );
  expect(parent.ok && parent.request).toMatchObject({
    domain: 'example.com',
    expires: 61000,
    httpOnly: false,
    sameSite: 'strict',
  });
  const own = checkCookie({
    url: 'https://app.example.com/',
    name: 'a',
    value: 'b',
    domain: 'app.example.com',
  });
  expect(own.ok && own.request.domain).toBe('');
  const gone = checkCookie({
    url: 'https://app.example.com/',
    name: 'a',
    value: 'b',
    maxAgeSeconds: 0,
  });
  expect(gone.ok && gone.request.expires).toBe(0);
  const at = checkCookie({
    url: 'https://app.example.com/',
    name: 'a',
    value: 'b',
    expiresAt: 5000.4,
  });
  expect(at.ok && at.request.expires).toBe(5000);
});

test('checkCookie refuses what a browser would not store', () => {
  const reasons = (init: Record<string, unknown>) => {
    const r = checkCookie({
      url: 'https://app.example.com/',
      name: 'a',
      value: 'b',
      ...init,
    } as never);
    return r.ok ? 'ok' : r.reason;
  };
  expect(reasons({url: 'ftp://x.com/'})).toBe('invalid-cookie');
  expect(reasons({name: 'a b'})).toBe('invalid-cookie');
  expect(reasons({name: ''})).toBe('invalid-cookie');
  expect(reasons({value: 'a;b'})).toBe('invalid-cookie');
  expect(reasons({value: 'a\nb'})).toBe('invalid-cookie');
  expect(reasons({value: 'a"b'})).toBe('invalid-cookie');
  expect(reasons({path: 'x'})).toBe('invalid-cookie');
  expect(reasons({path: '/a;b'})).toBe('invalid-cookie');
  expect(reasons({domain: 'other.com'})).toBe('invalid-cookie');
  expect(reasons({domain: 'com'})).toBe('invalid-cookie');
  expect(reasons({sameSite: 'none', isSecure: false})).toBe('invalid-cookie');
  expect(reasons({sameSite: 'bogus'})).toBe('invalid-cookie');
  expect(reasons({url: 'http://app.example.com/', isSecure: true})).toBe(
    'invalid-cookie',
  );
  expect(reasons({maxAgeSeconds: Number.NaN})).toBe('invalid-cookie');
  expect(reasons({value: 'eyJhbGciOi.J9-_~=='})).toBe('ok');
});

test('toCookie withholds a value unless the platform said it is not httpOnly', () => {
  expect(
    toCookie({name: 'a', value: 'secret', httpOnly: true})?.value,
  ).toBeNull();
  expect(toCookie({name: 'a', value: 'secret'})).toMatchObject({
    value: null,
    isHttpOnly: null,
  });
  expect(
    toCookie({
      name: 'a',
      value: 'shown',
      httpOnly: false,
      expires: -1,
      sameSite: '',
    }),
  ).toMatchObject({
    value: 'shown',
    expiresAt: null,
    sameSite: null,
    domain: null,
    path: null,
    isSecure: null,
  });
  expect(toCookie({name: ''})).toBeNull();
});

test('set/remove: no-module without the module, unsupported before version 4 (get falls back to names, clear works)', async () => {
  setNetworkModuleForTesting(null);
  await expect(
    AstryxCookies.set({url: 'https://a.example.com/', name: 'a', value: 'b'}),
  ).resolves.toEqual({ok: false, reason: 'no-module'});
  await expect(
    AstryxCookies.remove({url: 'https://a.example.com/', name: 'a'}),
  ).resolves.toEqual({ok: false, reason: 'no-module'});
  const old = fake(2, {
    getCookies: jest.fn(async () => ({
      status: 'ok',
      names: ['a'],
      namespace: 'preview-1',
    })),
  });
  await expect(
    AstryxCookies.set({url: 'https://a.example.com/', name: 'a', value: 'b'}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(
    AstryxCookies.remove({url: 'https://a.example.com/', name: 'a'}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await expect(AstryxCookies.get('https://a.example.com/')).resolves.toEqual({
    ok: true,
    cookies: [named('a')],
    namespace: 'preview-1',
  });
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: true,
    removed: 4,
    namespace: 'preview-1',
  });
  expect(old.setCookie).not.toHaveBeenCalled();
  expect(old.listCookies).not.toHaveBeenCalled();
});

test('set validates first, then hands the resolved cookie to the module', async () => {
  const module = fake();
  await expect(
    AstryxCookies.set({
      url: 'https://a.example.com/',
      name: 'bad name',
      value: 'b',
    }),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-cookie'});
  expect(module.setCookie).not.toHaveBeenCalled();
  await expect(
    AstryxCookies.set({url: 'https://a.example.com/', name: 'tok', value: 'v'}),
  ).resolves.toEqual({ok: true, namespace: 'preview-1'});
  expect(module.setCookie).toHaveBeenCalledWith(
    expect.objectContaining({
      name: 'tok',
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      domain: '',
      expires: -1,
    }),
  );
});

test('native refusals and rejections come back as results', async () => {
  fake(4, {
    setCookie: jest.fn(async () => ({
      status: 'error',
      reason: 'not-allowed',
      message: 'nope',
    })),
  });
  await expect(
    AstryxCookies.set({url: 'https://a.example.com/', name: 'a', value: 'b'}),
  ).resolves.toEqual({ok: false, reason: 'not-allowed', message: 'nope'});
  fake(4, {
    listCookies: jest.fn(async () => Promise.reject(new Error('boom'))),
  });
  await expect(AstryxCookies.get('https://a.example.com/')).resolves.toEqual({
    ok: false,
    reason: 'error',
    message: 'boom',
  });
  fake(4, {
    removeCookie: jest.fn(async () => ({status: 'error', reason: 'weird'})),
  });
  await expect(
    AstryxCookies.remove({url: 'https://a.example.com/', name: 'a'}),
  ).resolves.toEqual({ok: false, reason: 'error'});
});

test('get lists the rows; remove and clear report counts', async () => {
  const module = fake();
  const got = await AstryxCookies.get('https://app.example.com/x');
  expect(got).toEqual({
    ok: true,
    cookies: [
      {
        name: 'session',
        value: null,
        domain: 'app.example.com',
        path: '/',
        isSecure: true,
        isHttpOnly: true,
        expiresAt: null,
        sameSite: 'lax',
      },
      {
        name: 'theme',
        value: 'dark',
        domain: '.example.com',
        path: '/',
        isSecure: false,
        isHttpOnly: false,
        expiresAt: 1_900_000_000_000,
        sameSite: null,
      },
    ],
    namespace: 'preview-1',
  });
  await expect(AstryxCookies.get('nope')).resolves.toMatchObject({
    ok: false,
    reason: 'invalid-url',
  });
  await expect(
    AstryxCookies.remove({url: 'https://app.example.com/', name: 'session'}),
  ).resolves.toEqual({ok: true, removed: 1, namespace: 'preview-1'});
  expect(module.removeCookie).toHaveBeenCalledWith({
    url: 'https://app.example.com/',
    name: 'session',
  });
  await expect(
    AstryxCookies.remove({url: 'https://app.example.com/', name: 'a b'}),
  ).resolves.toMatchObject({ok: false, reason: 'invalid-cookie'});
  await expect(AstryxCookies.clear()).resolves.toEqual({
    ok: true,
    removed: 4,
    namespace: 'preview-1',
  });
});

test("supports('write'): Network 4 with setCookie; a native domain refusal reads as invalid-cookie", async () => {
  fake(4);
  expect(AstryxCookies.supports('write')).toBe(true);
  fake(2);
  expect(AstryxCookies.supports('write')).toBe(false);
  fake(4, {setCookie: undefined});
  expect(AstryxCookies.supports('write')).toBe(false);
  fake(4, {
    setCookie: jest.fn(async () => ({
      status: 'error',
      reason: 'invalid-cookie',
      message: 'domain',
    })),
  });
  await expect(
    AstryxCookies.set({url: 'https://a.example.com/', name: 'a', value: 'b'}),
  ).resolves.toEqual({ok: false, reason: 'invalid-cookie', message: 'domain'});
});

test("a binary that names no namespace reads as '' on get, set and remove, never as the app", async () => {
  fake(4, {
    setCookie: jest.fn(async () => ({
      status: 'ok',
      removed: 0,
      reason: '',
      message: '',
    })),
    listCookies: jest.fn(async () => ({
      status: 'ok',
      reason: '',
      message: '',
      cookies: [],
    })),
    removeCookie: jest.fn(async () => ({
      status: 'ok',
      removed: 0,
      reason: '',
      message: '',
    })),
  });
  await expect(AstryxCookies.get('https://a.example.com/')).resolves.toEqual({
    ok: true,
    cookies: [],
    namespace: '',
  });
  await expect(
    AstryxCookies.set({url: 'https://a.example.com/', name: 'a', value: 'b'}),
  ).resolves.toEqual({ok: true, namespace: ''});
  await expect(
    AstryxCookies.remove({url: 'https://a.example.com/', name: 'a'}),
  ).resolves.toEqual({ok: true, removed: 0, namespace: ''});
});

test("cookie prefixes and Secure follow RFC 6265bis (the vectors Android's Chromium store enforces itself)", () => {
  const reason = (init: Record<string, unknown>) => {
    const r = checkCookie({
      url: 'https://app.example.com/',
      name: 'a',
      value: 'b',
      ...init,
    } as never);
    return r.ok ? 'ok' : r.reason;
  };
  expect(reason({name: '__Host-s', path: '/sub'})).toBe('invalid-cookie');
  expect(reason({name: '__Host-s', isSecure: false})).toBe('invalid-cookie');
  expect(reason({name: '__Secure-s', isSecure: false})).toBe('invalid-cookie');
  expect(reason({url: 'http://localhost/', name: '__Host-s', path: '/a'})).toBe(
    'invalid-cookie',
  );
  expect(reason({name: '__host-s', domain: 'app.example.com'})).toBe(
    'invalid-cookie',
  );
  expect(reason({name: '__Host-s'})).toBe('ok');
  expect(reason({name: '__Secure-s', domain: 'example.com'})).toBe('ok');
  expect(
    reason({url: 'http://localhost:8080/', name: '__Host-s', isSecure: true}),
  ).toBe('ok');
  expect(reason({url: 'http://app.example.com/', isSecure: true})).toBe(
    'invalid-cookie',
  );
  expect(reason({url: 'http://127.0.0.1:9/', isSecure: true})).toBe('ok');
});

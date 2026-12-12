// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxWebSessions over a mocked TurboModule (null: absent; {}: an older binary). The store and the cookies are
// simulator and emulator evidence.
import {AstryxWebSessions, setWebSessionsModuleForTesting} from './sessions';
import type {Spec} from '../specs/web/NativeAstryxWebSessions';

afterEach(() => setWebSessionsModuleForTesting(undefined));

test('create sends cookies and the pin flat; ok carries the id; invalid-config passes through', async () => {
  const create = jest.fn(async () => ({
    status: 'ok',
    sessionId: 'ws-1',
    reason: '',
    message: '',
  }));
  setWebSessionsModuleForTesting({
    getConstants: () => ({version: 1}),
    create,
  } as unknown as Spec);
  await expect(
    AstryxWebSessions.create({
      cookies: [{name: 'sid', value: 'v', domain: 'docs.example.com'}],
      pin: {origin: 'https://docs.example.com', pathPrefix: '/docs/'},
    }),
  ).resolves.toEqual({ok: true, sessionId: 'ws-1'});
  expect(create).toHaveBeenCalledWith({
    cookies: [{name: 'sid', value: 'v', domain: 'docs.example.com'}],
    pinnedOrigin: 'https://docs.example.com',
    pinnedPathPrefix: '/docs/',
  });
  // Web sessions version 2: `allowsPageStorage` crosses only when given; on a version-1 module a false value is refused
  // as unsupported (an older binary would ignore the key and keep the page's storage on), true still crosses.
  await expect(
    AstryxWebSessions.create({isEphemeral: true, allowsPageStorage: false}),
  ).resolves.toMatchObject({ok: false, reason: 'unsupported'});
  await AstryxWebSessions.create({isEphemeral: true, allowsPageStorage: true});
  expect(create).toHaveBeenLastCalledWith({
    isEphemeral: true,
    allowsPageStorage: true,
  });
  setWebSessionsModuleForTesting({
    getConstants: () => ({version: 2}),
    create,
  } as unknown as Spec);
  await AstryxWebSessions.create({isEphemeral: true, allowsPageStorage: false});
  expect(create).toHaveBeenLastCalledWith({
    isEphemeral: true,
    allowsPageStorage: false,
  });
  create.mockResolvedValueOnce({
    status: 'error',
    sessionId: '',
    reason: 'invalid-config',
    message: 'Cookies need isEphemeral',
  });
  await expect(
    AstryxWebSessions.create({
      isEphemeral: false,
      cookies: [{name: 'a', value: 'b', domain: 'x.example.com'}],
    }),
  ).resolves.toEqual({
    ok: false,
    reason: 'invalid-config',
    message: 'Cookies need isEphemeral',
  });
});

test('remove; without the module no-module; an older binary unsupported', async () => {
  const remove = jest.fn(async () => ({status: 'ok', reason: '', message: ''}));
  setWebSessionsModuleForTesting({
    getConstants: () => ({version: 1}),
    remove,
  } as unknown as Spec);
  await expect(AstryxWebSessions.remove('ws-1')).resolves.toEqual({ok: true});
  expect(remove).toHaveBeenCalledWith({sessionId: 'ws-1'});
  setWebSessionsModuleForTesting(null);
  await expect(AstryxWebSessions.create({})).resolves.toMatchObject({
    ok: false,
    reason: 'no-module',
  });
  setWebSessionsModuleForTesting({
    getConstants: () => ({version: 1}),
  } as unknown as Spec);
  await expect(AstryxWebSessions.create({})).resolves.toMatchObject({
    ok: false,
    reason: 'unsupported',
  });
});

test('the registry is a member of the web capability module, and the fallback handles name it (null) beside the others', () => {
  // What `AstryxPlatform.capability('web')` answers (the entry's named exports) carries the registry, as the module type promises.
  const {AstryxPlatform} = require('../index') as typeof import('../index');
  expect(AstryxPlatform.capability('web')?.AstryxWebSessions).toBe(
    AstryxWebSessions,
  );
  expect(
    Object.keys((require('./index') as {default: object}).default).sort(),
  ).toEqual([
    'AstryxAuthSession',
    'AstryxPageSnapshots',
    'AstryxWebBundles',
    'AstryxWebData',
    'AstryxWebSessions',
    'AstryxWebViewInfo',
    'NativeWebView',
    'WebView',
    'isNativeWebViewAvailable',
    'isWebViewAvailable',
  ]);
  // The handles everywhere without native code (the web, Jest without a binary): every handle present, each null.
  const {native} = require('./native.ts') as {native: Record<string, unknown>};
  expect(native).toEqual({
    WebView: null,
    WebViewCommands: null,
    webViewInfo: null,
    authSession: null,
    webSessions: null,
    webData: null,
    webBundles: null,
    pageSnapshots: null,
  });
});

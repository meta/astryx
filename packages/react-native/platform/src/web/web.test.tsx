// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web engines over mocked native handles: the auth session engine (absent module, an older binary without
 * `start`, the result mapping onto the seam's closed statuses and reasons, cancel), the web view engine's probe and the
 * NativeWebView mapping (source, settings and events onto the host; the handle's commands). Render-model facts; the
 * native views are the simulator's and emulator's check.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {NativeWebViewHandle, NativeWebViewProps} from '../index';
import type {WebEngineViewHandle, WebEngineViewProps} from '../host';
import {PlatformAppearanceProvider} from '../index';
import {resetPlatformForTesting} from '../testing/index';
import {setNativeForTesting} from '../nativeHandles';
import {setViewRegisteredForTesting} from '../testing/index';
import {AstryxAuthSession, authResult, pkceResult} from './authSession';
import {AstryxWebViewInfo} from './features';
import {NativeWebView} from './NativeWebView';

afterEach(() => resetPlatformForTesting());

/** AstryxAuthSession over a mocked module. */
function auth(module: object | null) {
  setNativeForTesting({authSession: module as never});
  return AstryxAuthSession;
}
import {NATIVE_WEB_VIEW_NAME} from '../host';
import {
  blockedReason,
  createNativeWebView,
  sessionHostProps,
  webErrorReason,
} from './NativeWebView';

afterEach(() => jest.restoreAllMocks());

describe('AstryxAuthSession', () => {
  it('result mapping: cancelled; unavailable and failed keep known reasons; unknown statuses and reasons become failed / error', () => {
    expect(
      authResult({status: 'cancelled', url: '', reason: '', message: ''}),
    ).toEqual({status: 'cancelled'});
    expect(
      authResult({
        status: 'unavailable',
        url: '',
        reason: 'scheme-not-registered',
        message: 'No activity',
      }),
    ).toEqual({
      status: 'unavailable',
      reason: 'scheme-not-registered',
      message: 'No activity',
    });
    expect(
      authResult({
        status: 'unavailable',
        url: '',
        reason: 'brand-new-reason',
        message: '',
      }),
    ).toEqual({status: 'unavailable', reason: 'error'});
    expect(authResult({status: 'weird'})).toEqual({
      status: 'failed',
      reason: 'error',
    });
    expect(authResult({status: 'success', url: ''})).toEqual({
      status: 'failed',
      reason: 'error',
    });
    expect(authResult(null)).toEqual({status: 'failed', reason: 'error'});
  });
});

describe('auth session presentation and fixed callbacks (version 3)', () => {
  it('forwards presenter, callback host/path, state parameter and stateless as flat request keys; consent reasons pass through', async () => {
    const start = jest.fn(() =>
      Promise.resolve({
        status: 'success',
        url: 'app://__sso__?state=s',
        reason: '',
        message: '',
      }),
    );
    const engine = auth({getConstants: () => ({version: 3}), start});
    await engine.signIn({
      url: 'https://a.example/login?state=s',
      callbackScheme: '',
      presenter: 'safariView',
      callback: {host: '__sso__'},
      stateParameter: 'callback_state',
    });
    expect(start).toHaveBeenLastCalledWith({
      url: 'https://a.example/login?state=s',
      callbackScheme: '',
      presenter: 'safariView',
      callbackHost: '__sso__',
      stateParameter: 'callback_state',
    });
    await engine.signIn({
      url: 'https://a.example/cert',
      callbackScheme: 'app',
      presenter: 'safariView',
      callback: {host: 'cert', path: '/done'},
      stateless: true,
    });
    expect(start).toHaveBeenLastCalledWith({
      url: 'https://a.example/cert',
      callbackScheme: 'app',
      presenter: 'safariView',
      callbackHost: 'cert',
      callbackPath: '/done',
      stateless: true,
    });
    // Version 5: a declared stateless follow-up travels as two flat fields.
    await engine.signIn({
      url: 'https://a.example/login?state=s',
      callbackScheme: '',
      presenter: 'safariView',
      callback: {host: '__sso__'},
      followUp: {
        url: 'https://idp.example/cert/',
        callback: {host: 'cert'},
        stateless: true,
      },
    });
    expect(start).toHaveBeenLastCalledWith({
      url: 'https://a.example/login?state=s',
      callbackScheme: '',
      presenter: 'safariView',
      callbackHost: '__sso__',
      followUpCallbackHost: 'cert',
      followUpStateless: true,
      followUpURL: 'https://idp.example/cert/',
    });
    expect(
      authResult({
        status: 'unavailable',
        url: '',
        reason: 'not-allowed',
        message: '',
      }),
    ).toEqual({status: 'unavailable', reason: 'not-allowed'});
    expect(
      authResult({
        status: 'unavailable',
        url: '',
        reason: 'origin-not-trusted',
        message: '',
      }),
    ).toEqual({status: 'unavailable', reason: 'origin-not-trusted'});
  });
});

describe('auth session routing (version 2)', () => {
  it('the routing reasons pass through; a state mismatch carries no URL', () => {
    expect(
      authResult({
        status: 'unavailable',
        url: '',
        reason: 'missing-state',
        message: 'state',
      }),
    ).toEqual({
      status: 'unavailable',
      reason: 'missing-state',
      message: 'state',
    });
    expect(
      authResult({
        status: 'unavailable',
        url: '',
        reason: 'wrong-project',
        message: '',
      }),
    ).toEqual({status: 'unavailable', reason: 'wrong-project'});
    expect(
      authResult({
        status: 'failed',
        url: 'app://x?code=1',
        reason: 'state-mismatch',
        message: '',
      }),
    ).toEqual({status: 'failed', reason: 'state-mismatch'});
  });
});

describe('NativeWebView', () => {
  it('without its native view renders its fallback and reports no-native-view once (the absent-view contract)', () => {
    setNativeForTesting({WebView: null, WebViewCommands: null});
    setViewRegisteredForTesting(NATIVE_WEB_VIEW_NAME, false);
    const onError = jest.fn();
    const props: NativeWebViewProps = {
      source: {uri: 'https://a.example/'},
      onError,
    };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <NativeWebView {...props} fallback={<Text>no web view</Text>} />,
      );
    });
    expect(tree.root.findByType(Text).props.children).toBe('no web view');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith({
      ok: false,
      reason: 'no-native-view',
      message: expect.any(String),
      url: '',
    });
    act(() => tree.update(<NativeWebView {...props} />));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(tree.toJSON()).toBeNull();
    act(() => tree.unmount());
  });

  it("source={{uri}} is the hello world: no allowed origins, light, 1×, scrolling; the appearance provider's scheme applies; {url} still crosses", () => {
    const seen: Record<string, unknown>[] = [];
    const Host = (props: Record<string, unknown>) => {
      seen.push(props);
      return <View />;
    };
    const Rendered = createNativeWebView(Host as never, null);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Rendered source={{uri: 'https://a.example/'}} />);
    });
    // Told nothing: `system` (the OS decides), the same rule as PdfView.
    expect(seen[seen.length - 1]).toMatchObject({
      url: 'https://a.example/',
      allowedOrigins: [],
      colorScheme: 'system',
      textScale: 1,
      scrollEnabled: true,
    });
    expect(seen[seen.length - 1]!.html).toBeUndefined();
    act(() =>
      tree.update(
        <PlatformAppearanceProvider
          value={{colorScheme: 'dark', themeName: '', radius: 0}}>
          <Rendered source={{url: 'https://b.example/'}} />
        </PlatformAppearanceProvider>,
      ),
    );
    expect(seen[seen.length - 1]).toMatchObject({
      url: 'https://b.example/',
      colorScheme: 'dark',
    });
    // An explicit scheme wins over the provider's.
    act(() =>
      tree.update(
        <PlatformAppearanceProvider
          value={{colorScheme: 'dark', themeName: '', radius: 0}}>
          <Rendered source={{uri: 'https://b.example/'}} colorScheme="light" />
        </PlatformAppearanceProvider>,
      ),
    );
    expect(seen[seen.length - 1]).toMatchObject({colorScheme: 'light'});
    // A provider scheme of `system` crosses as the host's own `system` (the OS decides), not `light`.
    act(() =>
      tree.update(
        <PlatformAppearanceProvider
          value={{colorScheme: 'system', themeName: '', radius: 0}}>
          <Rendered source={{uri: 'https://b.example/'}} />
        </PlatformAppearanceProvider>,
      ),
    );
    expect(seen[seen.length - 1]).toMatchObject({colorScheme: 'system'});
    act(() => tree.unmount());
    // The library's seam names on `./host` are the same types.
    const handle: React.RefObject<WebEngineViewHandle | null> =
      React.createRef<NativeWebViewHandle>();
    const seam: WebEngineViewProps = {
      source: {uri: 'x'},
      onNavigationBlocked: event => event.url,
    };
    const current: NativeWebViewProps = seam;
    expect([current, handle]).toBeDefined();
  });

  it('maps the seam’s props onto the host and its events back; the handle sends the commands', () => {
    const seen: Record<string, unknown>[] = [];
    const Host = ({
      ref,
      ...props
    }: Record<string, unknown> & {
      ref?: React.Ref<React.ComponentRef<typeof View>>;
    }) => {
      seen.push(props);
      return <View ref={ref} />;
    };
    const commands = {postMessage: jest.fn(), reload: jest.fn()};
    const Rendered = createNativeWebView(Host as never, commands);
    const handle = React.createRef<WebEngineViewHandle>();
    const events = {
      onLoad: jest.fn(),
      onError: jest.fn(),
      onMessage: jest.fn(),
      onContentHeight: jest.fn(),
      onOpenExternal: jest.fn(),
      onProgress: jest.fn(),
      onLoadStart: jest.fn(),
    };
    const props: NativeWebViewProps = {
      source: {html: '<p/>', baseUrl: 'https://a.example/'},
      allowedOrigins: ['https://b.example'],
      colorScheme: 'dark',
      textScale: 1.3,
      isScrollEnabled: false,
      ref: handle,
      ...events,
    };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Rendered {...props} />);
    });
    const host = seen[seen.length - 1]!;
    expect(host).toMatchObject({
      html: '<p/>',
      baseUrl: 'https://a.example/',
      allowedOrigins: ['https://b.example'],
      colorScheme: 'dark',
      textScale: 1.3,
      scrollEnabled: false,
    });
    expect(host.url).toBeUndefined();
    (host.onWebLoad as (event: object) => void)({
      nativeEvent: {url: 'https://a.example/', title: 'A'},
    });
    (host.onWebError as (event: object) => void)({
      nativeEvent: {url: 'x', reason: 'ssl', message: 'bad'},
    });
    (host.onWebMessage as (event: object) => void)({nativeEvent: {data: 'hi'}});
    // Revision 11: the sender, from the engine; an older binary's event (above) carries data alone.
    (host.onWebMessage as (event: object) => void)({
      nativeEvent: {
        data: 'who',
        origin: 'https://a.example',
        isMainFrame: true,
      },
    });
    (host.onWebContentHeight as (event: object) => void)({
      nativeEvent: {height: 500},
    });
    (host.onWebOpenExternal as (event: object) => void)({
      nativeEvent: {url: 'https://c.example'},
    });
    expect(events.onLoad).toHaveBeenCalledWith({
      url: 'https://a.example/',
      title: 'A',
    });
    expect(events.onError).toHaveBeenCalledWith({
      ok: false,
      reason: 'ssl',
      message: 'bad',
      url: 'x',
    });
    expect(events.onMessage).toHaveBeenNthCalledWith(1, {data: 'hi'});
    expect(events.onMessage).toHaveBeenNthCalledWith(2, {
      data: 'who',
      origin: 'https://a.example',
      isMainFrame: true,
    });
    expect(events.onContentHeight).toHaveBeenCalledWith({height: 500});
    expect(events.onOpenExternal).toHaveBeenCalledWith({
      url: 'https://c.example',
    });
    act(() => handle.current?.postMessage('to page'));
    act(() => handle.current?.reload());
    expect(commands.postMessage).toHaveBeenCalledWith(
      expect.anything(),
      'to page',
    );
    expect(commands.reload).toHaveBeenCalled();
    act(() => tree.unmount());
    expect(webErrorReason('future-reason')).toBe('error');
  });

  it('revision 12: `warm` crosses only with a bundle source (a URL or HTML view never asks for a warm page)', () => {
    setNativeForTesting({
      webViewInfo: {
        getConstants: () => ({version: 12, channelIsolation: true}),
      } as never,
    });
    const seen: Record<string, unknown>[] = [];
    const Rendered = createNativeWebView(
      ((props: Record<string, unknown>) => {
        seen.push(props);
        return <View />;
      }) as never,
      null,
    );
    act(() => {
      renderer.create(
        <Rendered
          source={{bundle: {name: 'viewer', path: '/index.html'}}}
          warm
        />,
      );
    });
    expect(seen[seen.length - 1]).toMatchObject({
      bundleName: 'viewer',
      bundlePath: '/index.html',
      warm: true,
    });
    act(() => {
      renderer.create(<Rendered source={{bundle: {name: 'viewer'}}} />);
    });
    expect(seen[seen.length - 1]!.warm).toBeUndefined();
    act(() => {
      renderer.create(<Rendered source={{uri: 'https://a.example/'}} warm />);
    });
    expect(seen[seen.length - 1]!.warm).toBeUndefined();
  });

  it('a session naming no session is refused before anything crosses: nothing renders, onError gets invalid-config once per page; a real id loads', () => {
    const seen: Record<string, unknown>[] = [];
    const Host = (props: Record<string, unknown>) => {
      seen.push(props);
      return <View />;
    };
    const Rendered = createNativeWebView(Host as never, null);
    const onError = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Rendered
          source={{uri: 'https://a.example/app/'}}
          session={{sessionId: ''}}
          onError={onError}
        />,
      );
    });
    expect(seen).toHaveLength(0);
    expect(tree.toJSON()).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenLastCalledWith({
      ok: false,
      reason: 'invalid-config',
      message: expect.stringContaining('session.sessionId names no session'),
      url: 'https://a.example/app/',
    });
    // The same refusal again (a re-render) reports nothing new; another page under it reports once more.
    act(() => {
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/app/'}}
          session={{sessionId: ''}}
          onError={onError}
        />,
      );
    });
    expect(onError).toHaveBeenCalledTimes(1);
    act(() => {
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/other/'}}
          session={{sessionId: ''}}
          onError={onError}
        />,
      );
    });
    expect(onError).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenLastCalledWith(
      expect.objectContaining({
        reason: 'invalid-config',
        url: 'https://a.example/other/',
      }),
    );
    // The id `create` answered: the host renders with it alone.
    act(() => {
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/other/'}}
          session={{sessionId: 'ws-1'}}
          onError={onError}
        />,
      );
    });
    expect(seen[seen.length - 1]).toMatchObject({
      url: 'https://a.example/other/',
      sessionId: 'ws-1',
    });
    expect(onError).toHaveBeenCalledTimes(2);
    // Revision 7: `allowsPageStorage: false` on a binary before it is refused as unsupported (nothing renders, one more
    // report for this page); at 7 it crosses and reports nothing.
    setNativeForTesting({
      webViewInfo: {getConstants: () => ({version: 6})} as never,
    });
    const rendered = seen.length;
    act(() => {
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/other/'}}
          session={{allowsPageStorage: false}}
          onError={onError}
        />,
      );
    });
    expect(seen).toHaveLength(rendered);
    expect(onError).toHaveBeenCalledTimes(3);
    expect(onError).toHaveBeenLastCalledWith({
      ok: false,
      reason: 'unsupported',
      message: expect.stringContaining('pageStorage'),
      url: 'https://a.example/other/',
    });
    setNativeForTesting({
      webViewInfo: {getConstants: () => ({version: 7})} as never,
    });
    act(() => {
      tree.update(
        <Rendered
          source={{uri: 'https://a.example/other/'}}
          session={{allowsPageStorage: false}}
          onError={onError}
        />,
      );
    });
    expect(seen[seen.length - 1]).toMatchObject({
      url: 'https://a.example/other/',
      allowsPageStorage: false,
    });
    expect(onError).toHaveBeenCalledTimes(3);
  });
});

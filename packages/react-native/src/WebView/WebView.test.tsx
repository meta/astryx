// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * WebView over the web package's `WebView` (scripted through the platform's loader): the props it hands the platform's
 * view (source, mode, text size, scrolling, the Android layer, `grantsOrigin`), its events and its handle; and its
 * fallback without the package or with the platform off. Test-renderer facts; the native views are checked on the
 * simulator and the emulator.
 */
import React from 'react';
import {act, type ReactTestRenderer} from 'react-test-renderer';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {fakeWeb, type FakeWeb} from '../../test/fakeWeb';
import {renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {htmlToText} from './internal/htmlToText';
import {WebView, type WebViewHandle} from './WebView';

let web: FakeWeb | null = null;
const last = () => web!.views[web!.views.length - 1]!;
const mounted: ReactTestRenderer[] = [];
beforeEach(() => {
  web = fakeWeb();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  web?.restore();
  web = null;
});
function mount(
  element: React.ReactElement,
  isPlatformEnabled = true,
): ReactTestRenderer {
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider isPlatformEnabled={isPlatformEnabled}>
      {element}
    </AstryxCapabilitiesProvider>,
  );
  mounted.push(tree);
  return tree;
}

describe('WebView', () => {
  it('hands the platform’s view the source, the theme’s mode and text size, scrolling and the Android layer (software by default)', () => {
    const tree = mount(
      <WebView label="Docs" url="https://example.com" id="v" />,
    );
    expect(last()).toMatchObject({
      source: {uri: 'https://example.com'},
      allowedOrigins: [],
      colorScheme: 'light',
      textScale: 1,
      isScrollEnabled: true,
      layerTypeAndroid: 'software',
    });
    expect(findByTestID(tree.root, 'v').props.accessibilityLabel).toBe('Docs');
    mount(
      <WebView
        label="Docs"
        html="<p/>"
        isScrollEnabled={false}
        layerTypeAndroid="hardware"
      />,
    );
    expect(last()).toMatchObject({
      source: {html: '<p/>'},
      isScrollEnabled: false,
      layerTypeAndroid: 'hardware',
    });
  });

  it('html with a baseUrl keeps an opaque origin unless grantsOrigin asks for the base’s (the view’s revision-4 key)', () => {
    mount(
      <WebView
        label="Docs"
        html="<a href='/x'>x</a>"
        baseUrl="https://example.com"
      />,
    );
    expect(last().source).toEqual({
      html: "<a href='/x'>x</a>",
      baseUrl: 'https://example.com',
    });
    mount(
      <WebView
        label="Docs"
        html="<a href='/x'>x</a>"
        baseUrl="https://example.com"
        grantsOrigin
      />,
    );
    expect(last().source).toEqual({
      html: "<a href='/x'>x</a>",
      baseUrl: 'https://example.com',
      grantsOrigin: true,
    });
  });

  it('passes the page’s events through (the latest callbacks) and the ref’s commands down', () => {
    const onLoad = jest.fn();
    const onMessage = jest.fn();
    const onContentHeight = jest.fn();
    const handle = React.createRef<WebViewHandle>();
    mount(
      <WebView
        label="Docs"
        html="<p/>"
        ref={handle}
        onLoad={onLoad}
        onMessage={onMessage}
        onContentHeight={onContentHeight}
      />,
    );
    act(() => last().onLoad?.({url: 'about:blank', title: 'T'}));
    act(() => last().onMessage?.({data: 'hi'}));
    act(() => last().onContentHeight?.({height: 300}));
    expect(onLoad).toHaveBeenCalledWith({url: 'about:blank', title: 'T'});
    expect(onMessage).toHaveBeenCalledWith({data: 'hi'});
    expect(onContentHeight).toHaveBeenCalledWith({height: 300});
    act(() => handle.current?.postMessage('to page'));
    act(() => handle.current?.reload());
    expect(web!.commands).toEqual(['postMessage to page', 'reload']);
  });

  it('hands the platform’s one-object events on as they are (NativeWebView, round 2 R1#4: on<Event>(event) everywhere)', () => {
    const onLoadStart = jest.fn();
    const onProgress = jest.fn();
    const onOpenExternal = jest.fn();
    const onNavigationBlocked = jest.fn();
    const onError = jest.fn();
    mount(
      <WebView
        label="Docs"
        url="https://example.com"
        onLoadStart={onLoadStart}
        onProgress={onProgress}
        onOpenExternal={onOpenExternal}
        onNavigationBlocked={onNavigationBlocked}
        onError={onError}
      />,
    );
    expect(last().source).toEqual({uri: 'https://example.com'});
    expect(last().ref).toBeDefined();
    expect(last().handleRef).toBeUndefined();
    act(() => last().onLoadStart?.({url: 'https://example.com/'}));
    act(() => last().onProgress?.({progress: 0.5}));
    act(() => last().onOpenExternal?.({url: 'https://elsewhere.example/'}));
    act(() =>
      last().onNavigationBlocked?.({
        url: 'https://blocked.example/',
        reason: 'external',
      }),
    );
    act(() =>
      last().onError?.({
        ok: false,
        reason: 'timeout',
        message: 'Timed out',
        url: 'https://example.com/',
      }),
    );
    expect(onLoadStart).toHaveBeenCalledWith({url: 'https://example.com/'});
    expect(onProgress).toHaveBeenCalledWith({progress: 0.5});
    expect(onOpenExternal).toHaveBeenCalledWith({
      url: 'https://elsewhere.example/',
    });
    expect(onNavigationBlocked).toHaveBeenCalledWith({
      url: 'https://blocked.example/',
      reason: 'external',
    });
    expect(onNavigationBlocked.mock.calls[0]).toHaveLength(1);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        reason: 'timeout',
        message: 'Timed out',
        url: 'https://example.com/',
      }),
    );
  });

  it('content process end (revision 13): the opt-out crosses only when false, and the event is handed on as it is (never onError)', () => {
    const onContentProcessEnded = jest.fn();
    const onError = jest.fn();
    mount(<WebView label="Docs" url="https://example.com" />);
    expect(last().reloadsOnContentProcessEnd).toBeUndefined();
    mount(
      <WebView
        label="Docs"
        url="https://example.com"
        reloadsOnContentProcessEnd={false}
        onContentProcessEnded={onContentProcessEnded}
        onError={onError}
      />,
    );
    expect(last().reloadsOnContentProcessEnd).toBe(false);
    act(() =>
      last().onContentProcessEnded?.({
        reason: 'killed-for-memory',
        willReload: false,
        url: 'https://example.com/',
      }),
    );
    expect(onContentProcessEnded).toHaveBeenCalledWith({
      reason: 'killed-for-memory',
      willReload: false,
      url: 'https://example.com/',
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it('without the web view (the package absent, its view unregistered, or the platform off): the page’s text', () => {
    const off = mount(
      <WebView label="Docs" html="<h1>Plan</h1><p>A &amp; B</p>" />,
      false,
    );
    expect(
      off.root.findAll(node => node.props.children === 'Plan\n\nA & B').length,
    ).toBeGreaterThan(0);
    web!.restore();
    web = fakeWeb({webView: false});
    const unregistered = mount(<WebView label="Docs" html="<h1>Plan</h1>" />);
    expect(
      unregistered.root.findAll(node => node.props.children === 'Plan').length,
    ).toBeGreaterThan(0);
    web.restore();
    web = null;
    const absent = mount(<WebView label="Docs" html="<h1>Plan</h1>" />);
    expect(
      absent.root.findAll(node => node.props.children === 'Plan').length,
    ).toBeGreaterThan(0);
  });
});

describe('htmlToText', () => {
  it('keeps the words: blocks and breaks as lines, list bullets, entities decoded, scripts and styles dropped', () => {
    expect(
      htmlToText(
        '<style>p{}</style><h2>Plan</h2><ul><li>One</li><li>Two &#8212; &lt;b&gt;</li></ul>line<br>next',
      ),
    ).toBe('Plan\n\n• One\n• Two — <b>\nline\nnext');
  });
});

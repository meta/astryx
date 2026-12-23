// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * WebContent over the web package's `WebView` (scripted through the platform's loader): the props it hands the
 * platform's view, its states and its handle; and without it, the fallback. Test-renderer facts; the native views are
 * checked on the simulator and emulator.
 */
import React from 'react';
import {act, type ReactTestRenderer} from 'react-test-renderer';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {HostServicesProvider} from '../platform/hostServices';
import {EN_US_STRINGS} from '../i18n/strings';
import {fakeWeb, type FakeWeb} from '../../test/fakeWeb';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import type {WebViewHandle} from '../WebView/WebView';
import {WebContent} from './WebContent';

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

describe('WebContent', () => {
  it('hands the platform’s view (through WebView) the source, the theme’s mode and text size, the allowed origins, and no outer scroll for auto height', () => {
    mount(
      <WebContent
        label="Notes"
        html="<p>Hi</p>"
        baseUrl="https://example.com/"
        allowedOrigins={['https://docs.example.com']}
      />,
    );
    expect(last()).toMatchObject({
      source: {html: '<p>Hi</p>', baseUrl: 'https://example.com/'},
      allowedOrigins: ['https://docs.example.com'],
      colorScheme: 'light',
      textScale: 1,
      isScrollEnabled: false,
    });
    expect(last().source).not.toHaveProperty('grantsOrigin');
    mount(
      <WebContent
        label="Notes"
        html="<p>Hi</p>"
        baseUrl="https://example.com/"
        grantsOrigin
      />,
    );
    expect(last().source).toEqual({
      html: '<p>Hi</p>',
      baseUrl: 'https://example.com/',
      grantsOrigin: true,
    });
    mount(
      <WebContent label="Help" url="https://example.com/help" height="fill" />,
    );
    expect(last()).toMatchObject({
      source: {uri: 'https://example.com/help'},
      isScrollEnabled: true,
    });
  });

  it('auto height: a spinner until the page loads, then the page’s reported height; the region carries the label', () => {
    const tree = mount(<WebContent label="Notes" html="<p>Hi</p>" id="w" />);
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'Notes' &&
          typeof node.type === 'string',
      ).length,
    ).toBe(1);
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityRole === 'progressbar' &&
          typeof node.type === 'string',
      ).length,
    ).toBeGreaterThan(0);
    act(() => last().onContentHeight?.({height: 420}));
    act(() => last().onLoad?.({url: 'about:blank', title: ''}));
    expect(findByTestID(tree.root, 'w').props.style).toEqual(
      expect.arrayContaining([{height: 420}]),
    );
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityRole === 'progressbar' &&
          typeof node.type === 'string',
      ),
    ).toHaveLength(0);
  });

  it('a failed load shows the failure line and Try again, which reloads; onError hears the reason', () => {
    const onError = jest.fn();
    const tree = mount(
      <WebContent label="Help" url="https://example.com" onError={onError} />,
    );
    act(() =>
      last().onError?.({
        ok: false,
        reason: 'offline',
        message: 'The Internet connection appears to be offline.',
        url: 'https://example.com',
      }),
    );
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({reason: 'offline'}),
    );
    expect(
      tree.root.findAll(
        node => node.props.children === EN_US_STRINGS.webContentFailed,
      ).length,
    ).toBeGreaterThan(0);
    press(
      tree.root.find(
        node =>
          node.props.accessibilityLabel === EN_US_STRINGS.webContentRetry &&
          typeof node.type === 'string',
      ),
    );
    expect(web!.commands).toEqual(['reload']);
  });

  it('the ref posts to the page and the page’s messages reach onMessage', () => {
    const onMessage = jest.fn();
    const handle = React.createRef<WebViewHandle>();
    mount(
      <WebContent
        label="Demo"
        html="<p/>"
        ref={handle}
        onMessage={onMessage}
      />,
    );
    act(() => handle.current?.postMessage('hello'));
    expect(web!.commands).toEqual(['postMessage hello']);
    act(() => last().onMessage?.({data: 'from page'}));
    expect(onMessage).toHaveBeenCalledWith({data: 'from page'});
  });

  it('without a web view: the page’s text for html, Open in browser for a url (through the host’s links)', () => {
    const tree = mount(
      <WebContent
        label="Notes"
        html="<h1>Trip</h1><p>Two &amp; three</p><script>x()</script>"
      />,
      false,
    );
    expect(
      tree.root.findAll(node => node.props.children === 'Trip\n\nTwo & three')
        .length,
    ).toBeGreaterThan(0);
    const opened: string[] = [];
    const links = {
      open: (url: string) => {
        opened.push(url);
        return Promise.resolve(true);
      },
      canOpen: () => Promise.resolve(true),
    };
    web!.restore();
    web = fakeWeb({webView: false});
    const second = mount(
      <HostServicesProvider services={{links}}>
        <WebContent label="Help" url="https://example.com/help" />
      </HostServicesProvider>,
    );
    press(
      second.root.find(
        node =>
          node.props.accessibilityLabel ===
            EN_US_STRINGS.webContentOpenInBrowser &&
          typeof node.type === 'string',
      ),
    );
    expect(opened).toEqual(['https://example.com/help']);
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web view's link long-press menu (web view revision 10; src/web/linkMenu.ts): how a link is read, which schemes
// can get a menu at all, the declarative matcher (schemes, hosts with `*.` subdomains, whole-segment path prefixes), the
// order and filtering of actions, the host's JSON, the seam's mapping onto AstryxWebView and back, and the feature probe.
// ios/web/tests/AstryxWebLinkMenuTests.mm walks the same cases against the native reader.
/* eslint-disable no-script-url -- the scheme allow-list's tests name script URLs on purpose (they must get no menu) */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {LinkMenu} from '../index';
import {createNativeWebView} from './NativeWebView';
import {webViewSupports} from './features';
import {
  isLinkMenuLink,
  LINK_MENU_SCHEMES,
  linkHostMatches,
  linkMatches,
  linkMenuActionsFor,
  linkMenuHostValue,
  linkParts,
  linkPathMatches,
} from './linkMenu';
import type {Spec as WebViewInfoSpec} from '../specs/web/NativeAstryxWebViewInfo';

/** A stand-in for the Public Suffix List's answer (the native side reads the package's list). */
const psl = (domain: string) =>
  ['com', 'co.uk', 'github.io', 'example'].includes(domain);

describe('reading a link', () => {
  it('scheme lower-cased; host from the authority without user info or port, lower-cased; path as written up to ? or #', () => {
    expect(
      linkParts('HTTPS://User:Pw@Docs.Example.COM:8443/A%2Fb/C?q=1#frag'),
    ).toEqual({scheme: 'https', host: 'docs.example.com', path: '/A%2Fb/C'});
    expect(linkParts('https://example.com')).toEqual({
      scheme: 'https',
      host: 'example.com',
      path: '/',
    });
    expect(linkParts('https://example.com?x')).toEqual({
      scheme: 'https',
      host: 'example.com',
      path: '/',
    });
    expect(linkParts('https://example.com#top')).toEqual({
      scheme: 'https',
      host: 'example.com',
      path: '/',
    });
    expect(linkParts('http://[::1]:8080/x')).toEqual({
      scheme: 'http',
      host: '[::1]',
      path: '/x',
    });
    // The last `@` ends the user info: the host is what the browser connects to.
    expect(linkParts('https://example.com@evil.example/')).toEqual({
      scheme: 'https',
      host: 'evil.example',
      path: '/',
    });
  });

  it('no `//`: an empty host and the rest as the path; no scheme: not a link', () => {
    expect(linkParts('mailto:Someone@Example.com?subject=hi')).toEqual({
      scheme: 'mailto',
      host: '',
      path: 'Someone@Example.com',
    });
    expect(linkParts('tel:+15551234')).toEqual({
      scheme: 'tel',
      host: '',
      path: '+15551234',
    });
    expect(linkParts('/relative/path')).toBeNull();
    expect(linkParts('example.com/x')).toBeNull();
    expect(linkParts(' javascript:alert(1)')).toBeNull();
    expect(linkParts('')).toBeNull();
    expect(linkParts(undefined as never)).toBeNull();
  });
});

describe('which links can get a menu', () => {
  it('http, https, mailto, tel and sms only', () => {
    expect(LINK_MENU_SCHEMES).toEqual([
      'http',
      'https',
      'mailto',
      'tel',
      'sms',
    ]);
    for (const href of [
      'http://a.example/',
      'HTTPS://a.example/',
      'mailto:a@b.example',
      'tel:1',
      'sms:1',
    ]) {
      expect(isLinkMenuLink(href)).toBe(true);
    }
  });

  it('javascript:, data:, blob:, file:, about:, vbscript:, view-source:, an app scheme and a relative link never do — not even when a matcher names the scheme', () => {
    const hrefs = [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      'data:text/html,<p>x</p>',
      'blob:https://a.example/uuid',
      'file:///etc/hosts',
      'about:blank',
      'vbscript:x',
      'view-source:https://a.example/',
      'myapp://open',
      'intent://x#Intent;end',
      '/x',
    ];
    const menu: LinkMenu = {
      actions: [
        {id: 'any', title: 'Any'},
        {
          id: 'named',
          title: 'Named',
          match: {
            schemes: [
              'javascript',
              'data',
              'blob',
              'file',
              'about',
              'vbscript',
              'view-source',
              'myapp',
              'intent',
            ],
          },
        },
      ],
    };
    for (const href of hrefs) {
      expect(isLinkMenuLink(href)).toBe(false);
      expect(linkMenuActionsFor(menu, href, psl)).toEqual([]);
    }
  });
});

describe('the matcher', () => {
  it('omitted: every navigable link; every given field must fit', () => {
    expect(linkMatches(undefined, 'https://a.example/x', psl)).toBe(true);
    expect(linkMatches({}, 'mailto:a@b.example', psl)).toBe(true);
    expect(
      linkMatches(
        {schemes: ['https'], hosts: ['a.example'], pathPrefix: '/x'},
        'https://a.example/x/y',
        psl,
      ),
    ).toBe(true);
    expect(
      linkMatches(
        {schemes: ['https'], hosts: ['a.example'], pathPrefix: '/x'},
        'http://a.example/x/y',
        psl,
      ),
    ).toBe(false);
    expect(
      linkMatches(
        {schemes: ['https'], hosts: ['a.example'], pathPrefix: '/x'},
        'https://b.example/x/y',
        psl,
      ),
    ).toBe(false);
    expect(
      linkMatches(
        {schemes: ['https'], hosts: ['a.example'], pathPrefix: '/x'},
        'https://a.example/y',
        psl,
      ),
    ).toBe(false);
  });

  it('schemes compare lower-case; an empty list fits nothing', () => {
    expect(linkMatches({schemes: ['HTTPS']}, 'https://a.example/', psl)).toBe(
      true,
    );
    expect(linkMatches({schemes: ['mailto']}, 'MAILTO:a@b.example', psl)).toBe(
      true,
    );
    expect(linkMatches({schemes: []}, 'https://a.example/', psl)).toBe(false);
  });

  it('hosts: exact and case-insensitive; `*.` is subdomains only; an empty list fits nothing; a host-less link fits no host', () => {
    expect(linkHostMatches('Docs.Example.com', 'docs.example.com', psl)).toBe(
      true,
    );
    expect(linkHostMatches('example.com', 'docs.example.com', psl)).toBe(false);
    expect(linkHostMatches('*.example.com', 'docs.example.com', psl)).toBe(
      true,
    );
    expect(linkHostMatches('*.example.com', 'a.b.example.com', psl)).toBe(true);
    expect(linkHostMatches('*.example.com', 'example.com', psl)).toBe(false);
    expect(linkHostMatches('*.example.com', 'badexample.com', psl)).toBe(false);
    expect(
      linkHostMatches('*.example.com', 'example.com.evil.example', psl),
    ).toBe(false);
    expect(linkMatches({hosts: []}, 'https://a.example/', psl)).toBe(false);
    expect(
      linkMatches({hosts: ['*.example.com']}, 'mailto:a@example.com', psl),
    ).toBe(false);
    expect(
      linkMatches(
        {hosts: ['a.example', '*.example.com']},
        'https://www.example.com/',
        psl,
      ),
    ).toBe(true);
  });

  it('a `*.` pattern over a public suffix (by the list the caller passes), a single label or an empty label fits nothing', () => {
    expect(linkHostMatches('*.com', 'example.com', psl)).toBe(false);
    expect(linkHostMatches('*.localhost', 'a.localhost', psl)).toBe(false);
    expect(linkHostMatches('*..example.com', 'a..example.com', psl)).toBe(
      false,
    );
    expect(linkHostMatches('*.', 'a.', psl)).toBe(false);
    expect(linkHostMatches('*.co.uk', 'example.co.uk', psl)).toBe(false);
    expect(linkHostMatches('*.example.co.uk', 'www.example.co.uk', psl)).toBe(
      true,
    );
    expect(linkHostMatches('*.github.io', 'me.github.io', psl)).toBe(false);
    expect(linkHostMatches('*.me.github.io', 'docs.me.github.io', psl)).toBe(
      true,
    );
    expect(
      linkMatches({hosts: ['*.co.uk']}, 'https://example.co.uk/', psl),
    ).toBe(false);
  });

  it("pathPrefix: whole segments (a session pin's rule); one not starting with / fits nothing", () => {
    expect(linkPathMatches('/', '/anything')).toBe(true);
    expect(linkPathMatches('/docs/', '/docs/')).toBe(true);
    expect(linkPathMatches('/docs/', '/docs/a')).toBe(true);
    expect(linkPathMatches('/docs/', '/docs')).toBe(true);
    expect(linkPathMatches('/docs/', '/docsx')).toBe(false);
    expect(linkPathMatches('/docs', '/docs')).toBe(true);
    expect(linkPathMatches('/docs', '/docs/a')).toBe(true);
    expect(linkPathMatches('/docs', '/docsx')).toBe(false);
    expect(linkPathMatches('/Docs', '/docs')).toBe(false);
    expect(linkPathMatches('docs', 'docs')).toBe(false);
    expect(linkPathMatches('', '/')).toBe(false);
    expect(
      linkMatches({pathPrefix: '/a/'}, 'https://x.example/a/b?c#d', psl),
    ).toBe(true);
  });
});

describe('the menu', () => {
  const menu: LinkMenu = {
    actions: [
      {id: 'open', title: 'Open', icon: 'arrow.up.right'},
      {
        id: 'tab',
        title: 'Open in new tab',
        icon: 'plus.square.on.square',
        match: {
          schemes: ['https'],
          hosts: ['*.example.com'],
          pathPrefix: '/a/',
        },
      },
      {id: 'mail', title: 'Copy address', match: {schemes: ['mailto']}},
      {
        id: 'remove',
        title: 'Remove',
        isDestructive: true,
        match: {hosts: ['admin.example.com']},
      },
    ],
  };

  it('holds the matching actions in the order given; none: no menu', () => {
    expect(
      linkMenuActionsFor(menu, 'https://www.example.com/a/1', psl).map(
        action => action.id,
      ),
    ).toEqual(['open', 'tab']);
    expect(
      linkMenuActionsFor(menu, 'https://admin.example.com/b', psl).map(
        action => action.id,
      ),
    ).toEqual(['open', 'remove']);
    expect(
      linkMenuActionsFor(menu, 'mailto:a@b.example', psl).map(
        action => action.id,
      ),
    ).toEqual(['open', 'mail']);
    expect(
      linkMenuActionsFor(
        {actions: [{id: 'tab', title: 'Tab', match: {hosts: ['a.example']}}]},
        'https://b.example/',
        psl,
      ),
    ).toEqual([]);
    expect(linkMenuActionsFor(undefined, 'https://b.example/', psl)).toEqual(
      [],
    );
  });

  it('leaves malformed actions out (no string id, an empty id, no string title) and never throws', () => {
    const bad = {
      actions: [
        null,
        {id: 1, title: 'x'},
        {id: '', title: 'x'},
        {id: 'a'},
        {id: 'ok', title: ''},
      ],
    } as unknown as LinkMenu;
    expect(
      linkMenuActionsFor(bad, 'https://a.example/', psl).map(
        action => action.id,
      ),
    ).toEqual(['ok']);
    expect(
      linkMenuActionsFor(
        {actions: 'nope'} as unknown as LinkMenu,
        'https://a.example/',
        psl,
      ),
    ).toEqual([]);
    expect(
      linkMenuHostValue({actions: 'nope'} as unknown as LinkMenu),
    ).toBeUndefined();
  });

  it('a malformed match fits nothing rather than everything (and crosses as one that fits nothing)', () => {
    for (const match of ['https', ['https'], 1, true]) {
      const malformed = {
        actions: [{id: 'a', title: 'A', match}],
      } as unknown as LinkMenu;
      expect(linkMenuActionsFor(malformed, 'https://a.example/', psl)).toEqual(
        [],
      );
      expect(
        JSON.parse(linkMenuHostValue(malformed, undefined)!).actions[0].match,
      ).toEqual({schemes: []});
    }
    const lists = {
      actions: [
        {
          id: 'a',
          title: 'A',
          match: {schemes: 'https', hosts: 'a.example', pathPrefix: 7},
        },
      ],
    } as unknown as LinkMenu;
    expect(linkMenuActionsFor(lists, 'https://a.example/', psl)).toEqual([]);
    expect(
      JSON.parse(linkMenuHostValue(lists, undefined)!).actions[0].match,
    ).toEqual({schemes: [], hosts: [], pathPrefix: ''});
  });
});

describe('the host value', () => {
  it('JSON with the title (href by default), match lists lower-cased, destructive only when set, icons resolved through the table', () => {
    const symbols = {
      link: 'link',
      externalLink: 'arrow.up.right',
      checkDouble: '',
    };
    const value = linkMenuHostValue(
      {
        actions: [
          {
            id: 'open',
            title: 'Open',
            icon: 'externalLink',
            match: {
              schemes: ['HTTPS'],
              hosts: ['Docs.Example.com'],
              pathPrefix: '/A/',
            },
          },
          {id: 'copy', title: 'Copy link', icon: 'link'},
          {id: 'tab', title: 'Open in new tab', icon: 'plus.square.on.square'},
          {
            id: 'none',
            title: 'No glyph',
            icon: 'checkDouble',
            isDestructive: true,
          },
        ],
      },
      symbols,
    );
    expect(JSON.parse(value!)).toEqual({
      title: 'href',
      actions: [
        {
          id: 'open',
          title: 'Open',
          image: 'arrow.up.right',
          icon: 'externalLink',
          match: {
            schemes: ['https'],
            hosts: ['docs.example.com'],
            pathPrefix: '/A/',
          },
        },
        {id: 'copy', title: 'Copy link', image: 'link', icon: 'link'},
        {
          id: 'tab',
          title: 'Open in new tab',
          image: 'plus.square.on.square',
          icon: 'plus.square.on.square',
        },
        {id: 'none', title: 'No glyph', icon: 'checkDouble', destructive: true},
      ],
    });
    expect(
      JSON.parse(
        linkMenuHostValue(
          {title: 'none', actions: [{id: 'a', title: 'A'}]},
          undefined,
        )!,
      ),
    ).toEqual({title: 'none', actions: [{id: 'a', title: 'A'}]});
  });

  it('absent when there is nothing to show (the view then keeps link previews off): no menu, no actions, only malformed ones', () => {
    expect(linkMenuHostValue(undefined)).toBeUndefined();
    expect(linkMenuHostValue({actions: []})).toBeUndefined();
    expect(
      linkMenuHostValue({actions: [{id: '', title: 'x'}]}),
    ).toBeUndefined();
  });

  it('keeps every action and every entry (no caps)', () => {
    const actions = Array.from({length: 500}, (_, index) => ({
      id: `a${index}`,
      title: `Action ${index}`,
      match: {
        hosts: Array.from({length: 50}, (__, host) => `h${host}.example`),
      },
    }));
    const parsed = JSON.parse(linkMenuHostValue({actions}, undefined)!) as {
      actions: {match: {hosts: string[]}}[];
    };
    expect(parsed.actions).toHaveLength(500);
    expect(parsed.actions[499]!.match.hosts).toHaveLength(50);
  });
});

describe('NativeWebView', () => {
  it('sends linkMenu as the host JSON and maps onWebLinkMenuAction back to onLinkMenuAction({id, href}); without one the prop stays absent', () => {
    const seen: Record<string, unknown>[] = [];
    const Host = (props: Record<string, unknown>) => {
      seen.push(props);
      return <View />;
    };
    const Rendered = createNativeWebView(Host as never, null);
    const onLinkMenuAction = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Rendered
          source={{uri: 'https://a.example/'}}
          linkMenu={{
            actions: [
              {
                id: 'tab',
                title: 'Open in new tab',
                icon: 'plus.square.on.square',
              },
            ],
          }}
          onLinkMenuAction={onLinkMenuAction}
        />,
      );
    });
    const host = seen[seen.length - 1]!;
    expect(JSON.parse(host.linkMenu as string)).toEqual({
      title: 'href',
      actions: [
        {
          id: 'tab',
          title: 'Open in new tab',
          image: 'plus.square.on.square',
          icon: 'plus.square.on.square',
        },
      ],
    });
    (
      host.onWebLinkMenuAction as (event: {
        nativeEvent: {id: string; href: string};
      }) => void
    )({nativeEvent: {id: 'tab', href: 'https://a.example/b'}});
    expect(onLinkMenuAction).toHaveBeenCalledWith({
      id: 'tab',
      href: 'https://a.example/b',
    });
    act(() => tree.update(<Rendered source={{uri: 'https://a.example/'}} />));
    expect('linkMenu' in seen[seen.length - 1]!).toBe(false);
    expect('onWebLinkMenuAction' in seen[seen.length - 1]!).toBe(false);
    act(() => tree.unmount());
  });
});

describe('the feature', () => {
  const info = (version: number) =>
    ({getConstants: () => ({version})}) as unknown as WebViewInfoSpec;

  it('linkMenu from revision 10, on iOS only (Android reports 10 and ignores the prop)', () => {
    const {Platform} = require('react-native');
    const os = Platform.OS;
    try {
      Platform.OS = 'ios';
      expect(webViewSupports(info(9), 'linkMenu')).toBe(false);
      expect(webViewSupports(info(10), 'linkMenu')).toBe(true);
      expect(webViewSupports(null, 'linkMenu')).toBe(false);
      Platform.OS = 'android';
      expect(webViewSupports(info(10), 'linkMenu')).toBe(false);
    } finally {
      Platform.OS = os;
    }
  });
});

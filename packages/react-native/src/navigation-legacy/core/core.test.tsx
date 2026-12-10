// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'fs';
import path from 'path';
import React from 'react';
import {Linking, Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {astryxFor, onPlatform} from '../../../test/navigation-legacy/astryx';
import {moduleReferences, parseSource} from '../../../test/sourceAst';
import {
  AstryxInsetsProvider,
  createHrefOpener,
  hex,
  hrefTarget,
  inAppPath,
  labelFace,
  navigationColors,
  navigationFonts,
  searchBarValues,
  SHEET_DETENTS,
  sheetValues,
  stackValues,
  TabBarChromeListener,
  tabValues,
  themeIconSource,
  useAstryxInsets,
} from './index';

const BASE_FONTS = {
  regular: {fontFamily: 'System', fontWeight: '400'},
  medium: {fontFamily: 'System', fontWeight: '500'},
  bold: {fontFamily: 'System', fontWeight: '600'},
  heavy: {fontFamily: 'System', fontWeight: '700'},
} as const;

describe('router-agnostic core', () => {
  it('imports no router: the core reaches neither @react-navigation nor a *-router package', () => {
    const files = fs
      .readdirSync(__dirname)
      .filter(file => /\.tsx?$/.test(file) && !file.includes('.test.'));
    expect(files.length).toBeGreaterThan(4);
    for (const file of files) {
      // Every module the file names (imports, re-exports, require and import()), read from the parsed source.
      const specifiers = moduleReferences(
        parseSource(file, fs.readFileSync(path.join(__dirname, file), 'utf8')),
      ).map(reference => reference.specifier);
      expect({
        file,
        routers: specifiers.filter(specifier =>
          /^(?:@react-navigation\/|[a-z0-9-]+-router(?:\/|$))/.test(specifier),
        ),
      }).toEqual({file, routers: []});
    }
  });

  it('maps tokens onto theme colours and the body family through the font registry', () => {
    const a = astryxFor();
    const c = a.tokens.color;
    expect(navigationColors(a)).toEqual({
      primary: hex(c.accent),
      background: hex(c.backgroundBody),
      card: hex(c.backgroundSurface),
      text: hex(c.textPrimary),
      border: hex(c.border),
      notification: hex(c.error),
    });
    expect(navigationFonts(a, BASE_FONTS).bold).toEqual({
      fontFamily: 'Figtree-SemiBold',
      fontWeight: '600',
    });
    expect(
      navigationFonts(astryxFor({fonts: {}}), BASE_FONTS).regular.fontFamily,
    ).toBe('System');
    expect(labelFace(a).fontFamily).toMatch(/^Figtree-/);
  });

  it('builds stack values per platform, sheet and search values, and tab values with Android paint only on Android', () => {
    const a = astryxFor();
    const ios = onPlatform('ios', '26.0', () => stackValues(a));
    expect(ios).toMatchObject({
      headerTransparent: true,
      headerLargeTitleEnabled: true,
      scrollEdgeEffects: {top: 'soft', bottom: 'soft'},
    });
    expect(ios).not.toHaveProperty('headerStyle');
    expect(onPlatform('android', 36, () => stackValues(a)).headerStyle).toEqual(
      {backgroundColor: hex(a.tokens.color.backgroundBody)},
    );
    expect(sheetValues(a).sheetAllowedDetents).toEqual([...SHEET_DETENTS]);
    expect(searchBarValues(a).tintColor).toBe(hex(a.tokens.color.accent));
    expect(Platform.OS).toBe('ios');
    expect(tabValues(a)).not.toHaveProperty('android');
    expect(onPlatform('android', 36, () => tabValues(a)).android).toEqual({
      background: hex(a.tokens.color.backgroundSurface),
      indicator: hex(a.tokens.color.accentMuted),
      ripple: hex(a.tokens.color.overlayPressed),
    });
    // The built-in icons are vector glyphs, not images a navigator can take: no source; an app-registered image is one.
    expect(themeIconSource(a, 'search')).toBeUndefined();
    const mark = {uri: 'mark.png'};
    expect(
      themeIconSource(
        {
          ...a,
          icons: {
            resolve: () => ({kind: 'image', source: mark}),
            sources: () => [mark],
          },
        },
        'app:mark',
      ),
    ).toBe(mark);
  });
});

describe('href routing decisions', () => {
  it('turns a path or a prefixed URL into the in-app path; external hrefs have none', () => {
    expect(inAppPath('/components/Button')).toBe('/components/Button');
    expect(
      inAppPath('AstryxDemo://components/Slider?x=1', ['astryxdemo://']),
    ).toBe('/components/Slider?x=1');
    expect(inAppPath('astryxdemo:///themes', ['astryxdemo://'])).toBe(
      '/themes',
    );
    expect(inAppPath('astryxdemo://', ['astryxdemo://'])).toBe('/');
    expect(inAppPath('https://example.com', ['astryxdemo://'])).toBeUndefined();
    expect(hrefTarget('//cdn.example.com/x')).toBe('external');
  });

  it('opens in-app hrefs through the router navigation, and everything it declines with the system', async () => {
    const openURL = jest
      .spyOn(Linking, 'openURL')
      .mockImplementation(() => Promise.resolve());
    const navigate = jest.fn((href: string) => href !== '/missing');
    const opener = createHrefOpener({prefixes: ['app://'], navigate});
    await opener.open('/components/Button');
    await opener.open('app://themes');
    expect(navigate.mock.calls.map(call => call[0])).toEqual([
      '/components/Button',
      'app://themes',
    ]);
    expect(openURL).not.toHaveBeenCalled();
    await opener.open('/missing');
    await opener.open('https://example.com');
    expect(openURL.mock.calls.map(call => call[0])).toEqual([
      '/missing',
      'https://example.com',
    ]);
    const throwing = createHrefOpener({
      prefixes: [],
      navigate: () => {
        throw new Error('no route');
      },
    });
    await throwing.open('/x');
    expect(openURL).toHaveBeenLastCalledWith('/x');
    expect(
      createHrefOpener({prefixes: ['app://'], enabled: false, navigate}).target(
        '/x',
      ),
    ).toBe('external');
    openURL.mockRestore();
  });
});

describe('insets bridge', () => {
  it('a listener outside the provider draws nothing; inside, it reports the measured tab bar as chrome', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TabBarChromeListener />);
    });
    expect(tree!.toJSON()).toBeNull();
    act(() => tree!.unmount());

    let insets: ReturnType<typeof useAstryxInsets> | undefined;
    function Root() {
      insets = useAstryxInsets();
      return <TabBarChromeListener />;
    }
    act(() => {
      tree = renderer.create(
        <SafeAreaProvider>
          <AstryxInsetsProvider>
            <Root />
          </AstryxInsetsProvider>
        </SafeAreaProvider>,
      );
    });
    const listener = tree!.root.findAll(
      node =>
        node.props.testID === 'astryx-tab-chrome-listener' &&
        typeof node.props.onChange === 'function',
    )[0];
    act(() =>
      listener!.props.onChange({
        insets: {top: 0, right: 0, bottom: 49, left: 0},
        frame: {x: 0, y: 0, width: 320, height: 640},
      }),
    );
    expect(insets?.chrome).toEqual({bottom: 49});
    act(() => tree!.unmount());
  });
});

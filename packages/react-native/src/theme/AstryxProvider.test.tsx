// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxProvider, useAstryx, typography and fonts. These tests check what the code hands React Native, not
 * what VoiceOver, TalkBack or a device renders.
 */
import React from 'react';
import {Appearance, Text, Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {AstryxProvider} from './AstryxProvider';
import {createFontResolver, heavierWeight, nearestWeight} from './fonts';
import {defaultTheme} from './generated/defaultTheme';
import {neutralTheme} from './generated/neutralTheme';
import {y2kTheme} from './generated/y2kTheme';
import {adaptationHolds, deepMerge, tokensFor} from './internal/state';
import {withoutPlatformAdaptations} from '../internal/mobileSizing';
import {
  DYNAMIC_TYPE_RAMP,
  scaledLineHeight,
  textRamp,
  textStyle,
  typeSize,
} from './typography';
import {useAstryx, type Astryx} from './useAstryx';
import renderer from 'react-test-renderer';

const useColorSchemeMock = jest.requireMock(
  'react-native/Libraries/Utilities/useColorScheme',
).default as jest.Mock;

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function capture(node: (probe: React.ReactElement) => React.ReactElement): {
  get: () => Astryx;
  tree: ReactTestRenderer;
} {
  let latest: Astryx | undefined;
  const probe = <Probe onValue={a => (latest = a)} />;
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node(probe));
  });
  return {get: () => latest as Astryx, tree: tree as ReactTestRenderer};
}

afterEach(() =>
  useColorSchemeMock.mockReset().mockImplementation(() => 'light'),
);

describe('useAstryx without a provider', () => {
  it('returns core default tokens, the system mode and settings off', () => {
    const {get} = capture(probe => probe);
    expect(get().themeName).toBe('default');
    expect(get().mode).toBe('light');
    expect(get().isReduceMotion).toBe(false);
    expect(get().tokens.color.accent).toBe(defaultTheme.light.color.accent);
  });

  it('follows the system colour scheme', () => {
    // Outside a provider the scheme is read from Appearance through one external store (no per-component hook).
    const scheme = jest
      .spyOn(Appearance, 'getColorScheme')
      .mockReturnValue('dark');
    const {get} = capture(probe => probe);
    scheme.mockRestore();
    expect(get().mode).toBe('dark');
    expect(get().tokens.color.backgroundSurface).toBe(
      defaultTheme.dark.color.backgroundSurface,
    );
  });
});

describe('AstryxProvider', () => {
  it('applies the theme and pinned mode', () => {
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="dark" textScaleOverride={1}>
        {probe}
      </AstryxProvider>
    ));
    expect(get().themeName).toBe('neutral');
    expect(get().mode).toBe('dark');
    expect(get().tokens.color.textPrimary).toBe(
      neutralTheme.dark.color.textPrimary,
    );
  });

  it('mode="system" reads the colour scheme', () => {
    useColorSchemeMock.mockImplementation(() => 'dark');
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme}>{probe}</AstryxProvider>
    ));
    expect(get().mode).toBe('dark');
  });

  it('applies the coarse-pointer adaptation below its width (16 px body on a phone, DECISIONS B1), then the platform layer', () => {
    const rule = neutralTheme.adaptations[0];
    expect(rule?.when).toEqual({pointer: 'coarse', widthBelow: 1024});
    // Under Jest's default platform (iOS) the iOS layer holds too, with the same touch body; without the platform layers,
    // core's coarse-pointer rule alone.
    expect(tokensFor(neutralTheme, 'light', null, 390).font.body.size).toBe(16);
    const core = withoutPlatformAdaptations(neutralTheme);
    expect(tokensFor(core, 'light', null, 390).font.body.size).toBe(16);
    expect(tokensFor(core, 'light', null, 1366).font.body.size).toBe(14);
    // The iOS layer holds at every width: a wide tablet keeps the touch body (the desktop's is 14).
    expect(tokensFor(neutralTheme, 'light', null, 1366).font.body.size).toBe(
      Platform.OS === 'ios' ? 16 : 14,
    );
    expect(adaptationHolds({pointer: 'fine'}, 390)).toBe(false);
  });

  it('returns referentially stable tokens for the same inputs', () => {
    expect(tokensFor(neutralTheme, 'dark', null, 390)).toBe(
      tokensFor(neutralTheme, 'dark', null, 390),
    );
    expect(tokensFor(neutralTheme, 'dark', 'dark', 390)).not.toBe(
      tokensFor(neutralTheme, 'dark', null, 390),
    );
  });

  it('a nested provider replaces only what it sets', () => {
    const fonts = {Figtree: {400: 'Figtree-Regular'}} as const;
    const {get} = capture(probe => (
      <AstryxProvider
        theme={neutralTheme}
        mode="dark"
        fonts={fonts}
        textScaleOverride={1.5}>
        <AstryxProvider theme={y2kTheme}>{probe}</AstryxProvider>
      </AstryxProvider>
    ));
    expect(get().themeName).toBe('y2k');
    expect(get().mode).toBe('dark');
    expect(get().textScale).toBe(1.5);
  });

  it('scaled() grows with the text scale; border() follows Increase Contrast', () => {
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={2}>
        {probe}
      </AstryxProvider>
    ));
    expect(get().scaled(16)).toBe(32);
    expect(get().border()).toBe(neutralTheme.light.color.border);
  });

  it('reads system settings once at the root and updates on change', () => {
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light">
        {probe}
      </AstryxProvider>
    ));
    expect(get().isReduceMotion).toBe(false);
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(get().isReduceMotion).toBe(true);
    fakeAccessibilityInfo.set('boldText', true);
    expect(get().isBoldText).toBe(true);
  });

  it('direction follows the nearest InternationalizationProvider', () => {
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme}>
        <InternationalizationProvider locale="he-IL">
          {probe}
        </InternationalizationProvider>
      </AstryxProvider>
    ));
    expect(get().isRTL).toBe(true);
  });

  it('resolves neutral icons through the theme and app registrations first', () => {
    const appIcon = {uri: 'app-close'};
    const {get} = capture(probe => (
      <AstryxProvider
        theme={neutralTheme}
        icons={{close: appIcon}}
        nativeTheme={{icons: {search: {assetName: 'brandSearch'}}}}>
        {probe}
      </AstryxProvider>
    ));
    expect(get().icons.resolve('close')).toEqual({
      kind: 'image',
      source: appIcon,
    });
    expect(get().icons.resolve('check')?.kind).toBe('glyph');
    expect(get().icons.resolve('search')).toBeUndefined();
    expect(get().icons.resolve('nothing:here')).toBeUndefined();
  });

  it('renders no view of its own', () => {
    const tree = renderWithTheme(<Text>hi</Text>);
    expect(tree.toJSON()).toMatchObject({type: 'Text'});
  });
});

describe('deepMerge', () => {
  it('replaces leaves and arrays, merges objects', () => {
    expect(
      deepMerge({a: {b: 1, c: 2}, d: [1]}, {a: {b: 3}, d: [2, 3]}),
    ).toEqual({a: {b: 3, c: 2}, d: [2, 3]});
    const base = {a: 1};
    expect(deepMerge(base, undefined)).toBe(base);
  });
});

describe('textStyle', () => {
  it('leaves the system text size to React Native: no override → token size and line height, body family, textPrimary', () => {
    // React Native's Jest window mock reports fontScale 2; textStyle never applies it (RN scales type itself).
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light">
        {probe}
      </AstryxProvider>
    ));
    const style = textStyle(get(), 'body');
    const body = get().tokens.font.body;
    expect(get().typeScale).toBe(1);
    expect(style.fontSize).toBe(body.size);
    expect(style.lineHeight).toBeCloseTo(body.size * body.leading, 2);
    expect(style.color).toBe(get().tokens.color.textPrimary);
    expect(style.fontWeight).toBe(String(body.weight));
    expect(style).not.toHaveProperty('maxFontSizeMultiplier');
    expect(style).not.toHaveProperty('allowFontScaling');
  });

  it('textScaleOverride grows type itself (compounding with the system size RN applies on top), with no cap', () => {
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={3}>
        {probe}
      </AstryxProvider>
    ));
    const a = get();
    const body = a.tokens.font.body;
    const display = a.tokens.font.display1;
    expect(a.typeScale).toBe(3);
    expect(textStyle(a, 'body')).toMatchObject({fontSize: body.size * 3});
    expect(textStyle(a, 'body').lineHeight).toBeCloseTo(
      body.size * body.leading * 3,
      2,
    );
    expect(textStyle(a, 'display-1').fontSize).toBe(display.size * 3);
    expect(typeSize(a, a.tokens.font.size.xs)).toBe(a.tokens.font.size.xs * 3);
    // A box one line tall scales the token line height once (not the already-grown textStyle value again).
    expect(scaledLineHeight(a, 'body')).toBeCloseTo(
      body.size * body.leading * 3,
      2,
    );
    const huge = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={12}>
        {probe}
      </AstryxProvider>
    )).get();
    expect(textStyle(huge, 'body').fontSize).toBe(body.size * 12);
  });

  it('a nested provider inherits the override', () => {
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={2}>
        <AstryxProvider mode="dark">{probe}</AstryxProvider>
      </AstryxProvider>
    ));
    expect(get().typeScale).toBe(2);
    expect(textStyle(get(), 'body').fontSize).toBe(
      get().tokens.font.body.size * 2,
    );
  });

  it('walks the registered family and steps it under Bold Text', () => {
    const fonts = {
      Figtree: {
        400: 'Figtree-Regular',
        600: 'Figtree-SemiBold',
        700: 'Figtree-Bold',
      },
    } as const;
    const {get} = capture(probe => (
      <AstryxProvider theme={neutralTheme} mode="light" fonts={fonts}>
        {probe}
      </AstryxProvider>
    ));
    expect(textStyle(get(), 'body')).toMatchObject({
      fontFamily: 'Figtree-Regular',
      fontWeight: '400',
    });
    expect(textStyle(get(), {heading: 1})).toMatchObject({
      fontFamily: 'Figtree-SemiBold',
    });
    expect(textStyle(get(), 'code').fontFamily).toBe('Menlo');
    fakeAccessibilityInfo.set('boldText', true);
    expect(textStyle(get(), 'body')).toMatchObject({
      fontFamily: 'Figtree-SemiBold',
      fontWeight: '600',
    });
  });

  it('maps text types to iOS Dynamic Type ramps', () => {
    expect(textRamp('supporting')).toEqual({dynamicTypeRamp: 'footnote'});
    expect(textRamp({heading: 1})).toEqual({dynamicTypeRamp: 'title1'});
    expect(DYNAMIC_TYPE_RAMP.display1).toBe('largeTitle');
  });
});

describe('fonts', () => {
  it('picks the nearest registered weight, ties heavier', () => {
    expect(nearestWeight([400, 600], 500)).toBe(600);
    expect(nearestWeight([400, 700], 500)).toBe(400);
    expect(nearestWeight([], 400)).toBeUndefined();
  });

  it('stops at system and monospace names; skips unregistered families', () => {
    const resolver = createFontResolver({Poppins: {400: 'Poppins-Regular'}});
    expect(
      resolver.resolve(['Figtree', '-apple-system', 'Poppins'], 400),
    ).toEqual({fontWeight: '400'});
    expect(resolver.resolve(['JetBrains Mono', 'SF Mono'], 400)).toEqual({
      fontFamily: 'Menlo',
      fontWeight: '400',
    });
    expect(resolver.resolve(['Nope', 'Poppins'], 700)).toEqual({
      fontFamily: 'Poppins-Regular',
      fontWeight: '700',
    });
    expect(resolver.resolve(['Nope'], 400)).toEqual({fontWeight: '400'});
  });

  it('steps weights for Bold Text', () => {
    expect([400, 500, 600, 700, 300].map(w => heavierWeight(w as 400))).toEqual(
      [600, 600, 700, 800, 400],
    );
  });
});

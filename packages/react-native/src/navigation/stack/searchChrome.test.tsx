// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The iOS native chrome follows the theme, not UIKit's reading of the mode: in every published theme and appearance a
 * stack screen's own `appearance` reaches the native screen as the theme's chrome appearance (dark when the page fill is
 * dark: Gothic in light appearance), and the native search field gets the theme's text, secondary text, accent and muted
 * background — the drawn field's pair — so its placeholder and typed text read at 4.5:1 on its fill. A theme that asks
 * for the system's own field fill (iOS Default) sends no colours: UIKit's field, in the trait the chrome gives it, and so
 * does a binary without the named feature `search-field-colors`.
 */
import React from 'react';
import {Platform, processColor, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts, mockPlatform} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {contrastOf, TEXT_CONTRAST} from '../../theme/contrast';
import {useAstryx} from '../../theme/useAstryx';
import {useAstryxContextValue} from '../../theme/internal/state';
import {lightnessStep, opaqueOver} from '../../internal/paint';
import {splitAlpha} from '../../internal/nativeCapsule';
import {AUTO_EDGE_BELOW} from '../../SearchField/internal/fill';
import {chromeAppearance} from '../chrome/color';
import {ASTRYX_THEMES} from '../../theme/generated/themes';
import {NavigationRoot, createStack} from '../index';
import type {StackOptions} from '../index';
import type {RouterStackOptions} from './options';
import {searchFieldColors} from './hostProps';
import {nativeScreenAppearance} from './screenAppearance';
import type {Astryx} from '../../theme/useAstryx';

type Mode = 'light' | 'dark';
type ThemeColors = Record<string, string>;
type Entry = {
  name: string;
  theme: Record<Mode, {color: ThemeColors}> & {
    native?: {textFieldFill?: 'theme' | 'system'};
  };
};
const THEMES = ASTRYX_THEMES as unknown as readonly Entry[];

let hosts: NavigationHostsMock;
let platform: {restore(): void};
const originalOS = Platform.OS;

beforeEach(() => {
  Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
  hosts = mockNavigationHosts();
  // A binary built from this package (epoch 1): its StackScreen builds the native search field and lists the screen's
  // appearance and the field's colours among its named features.
  platform = mockPlatform({
    platformInfo: {
      getConstants: () => ({
        version: 1,
        app: {version: '0.0.0', build: '1', identifier: 'org.example.test'},
        capabilities: 'navigation',
        components: [{name: 'AstryxStackScreen', revision: 1}],
        contractFeatures: [
          'AstryxStackScreen.screen-appearance',
          'AstryxStackScreen.search-field-colors',
        ],
      }),
    },
  });
});
afterEach(() => {
  platform.restore();
  hosts.restore();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

function routeKeyOf(tree: ReactTestRenderer): string {
  const node = tree.root.findAll(
    n =>
      typeof n.props.testID === 'string' &&
      n.props.testID.startsWith('astryx-stack-screen:'),
  )[0]!;
  return node.props.testID.split(':')[1];
}

/** WCAG luminance of `#rrggbb[aa]`. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

/** The chrome a page fill asks for: dark when white text contrasts more with it than black. */
function chromeFor(fill: string): Mode {
  const l = luminance(fill);
  return 1.05 / (l + 0.05) > (l + 0.05) / 0.05 ? 'dark' : 'light';
}

const processed = (color: string) => processColor(color) as unknown as number;

/** `options` as the router reads them (the header's search included, as the composed header sets it). */
function app(theme: string, mode: Mode, options: RouterStackOptions) {
  const S = createStack<{Home: undefined}>();
  return themedElement(
    <NavigationRoot>
      <S.Navigator render="system">
        <S.Screen
          name="Home"
          component={() => <Text>rows</Text>}
          options={options as StackOptions}
        />
      </S.Navigator>
    </NavigationRoot>,
    {theme: theme as never, mode},
  );
}

/** The theme's Astryx value and native defaults in `mode` (read through the provider, as the router reads them). */
function themeValue(
  name: string,
  mode: Mode,
): {a: Astryx; native: {textFieldFill?: 'theme' | 'system'} | undefined} {
  let a!: Astryx;
  let native: {textFieldFill?: 'theme' | 'system'} | undefined;
  function Probe() {
    a = useAstryx();
    native = useAstryxContextValue().inputs.theme.native;
    return null;
  }
  const tree = mount(themedElement(<Probe />, {theme: name as never, mode}));
  act(() => tree.unmount());
  return {a, native};
}

function expectedColors(name: string, mode: Mode) {
  const {a, native} = themeValue(name, mode);
  return searchFieldColors(a, native)!;
}

describe('iOS native chrome per theme and appearance', () => {
  for (const {name, theme} of THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      const c = theme[mode].color;
      const systemField = theme.native?.textFieldFill === 'system';
      it(`${name} ${mode}: the screen's appearance crosses as the chrome appearance; the search field ${systemField ? "keeps UIKit's colours" : 'takes the theme colours at 4.5:1'}`, () => {
        const tree = mount(
          app(name, mode, {
            appearance: mode,
            headerSearchBarOptions: {placeholder: 'Search components'},
          }),
        );
        const props = hosts.stackScreen(routeKeyOf(tree))!;
        expect([name, mode, props.appearance]).toEqual([
          name,
          mode,
          chromeFor(c.backgroundBody!),
        ]);
        const search = props.headerSearchBarOptions as Record<string, unknown>;
        if (systemField) {
          for (const key of [
            'textColor',
            'placeholderColor',
            'tintColor',
            'fieldColor',
          ]) {
            expect(search).not.toHaveProperty(key);
          }
          return;
        }
        // What crosses is the theme's field colours (the fill only where it shows: the visibility suite below), processed.
        const expected = expectedColors(name, mode);
        expect(search).toMatchObject({
          textColor: processed(String(expected.textColor)),
          placeholderColor: processed(String(expected.placeholderColor)),
          tintColor: processed(c.accent!),
        });
        if (expected.fieldColor === undefined) {
          expect(search).not.toHaveProperty('fieldColor');
        } else {
          expect(search.fieldColor).toBe(processed(c.backgroundMuted!));
        }
        act(() => tree.unmount());
      });
    }
  }

  it('Gothic in light appearance: a dark-page theme gets dark chrome (the reported case: a light field trait on its dark page)', () => {
    const gothic = THEMES.find(entry => entry.name === 'gothic')!;
    expect(chromeFor(gothic.theme.light.color.backgroundBody!)).toBe('dark');
    const tree = mount(
      app('gothic', 'light', {
        appearance: 'light',
        headerSearchBarOptions: {placeholder: 'Search components'},
      }),
    );
    expect(hosts.stackScreen(routeKeyOf(tree))?.appearance).toBe('dark');
  });

  it('a screen without an appearance sends none (it follows the host, whose colorScheme is the chrome appearance) but still sends the field colours', () => {
    const tree = mount(
      app('gothic', 'light', {
        headerSearchBarOptions: {placeholder: 'Search components'},
      }),
    );
    const props = hosts.stackScreen(routeKeyOf(tree))!;
    expect(props).not.toHaveProperty('appearance');
    expect(hosts.stack()?.colorScheme).toBe('dark');
    expect(props.headerSearchBarOptions).toHaveProperty('placeholderColor');
  });

  it('a binary without the search-field-colors feature is sent no colours (UIKit draws its own field); the appearance still crosses', () => {
    platform.restore();
    hosts.restore();
    hosts = mockNavigationHosts();
    platform = mockPlatform({
      platformInfo: {
        getConstants: () => ({
          version: 1,
          app: {version: '0.0.0', build: '1', identifier: 'org.example.test'},
          capabilities: 'navigation',
          components: [{name: 'AstryxStackScreen', revision: 1}],
          contractFeatures: ['AstryxStackScreen.screen-appearance'],
        }),
      },
    });
    const tree = mount(
      app('gothic', 'light', {
        appearance: 'light',
        headerSearchBarOptions: {placeholder: 'Search components'},
      }),
    );
    const props = hosts.stackScreen(routeKeyOf(tree))!;
    expect(props.appearance).toBe('dark');
    expect(props.headerSearchBarOptions).toMatchObject({
      enabled: true,
      placeholder: 'Search components',
    });
    for (const key of [
      'textColor',
      'placeholderColor',
      'tintColor',
      'fieldColor',
    ]) {
      expect(props.headerSearchBarOptions).not.toHaveProperty(key);
    }
  });

  it('a screen without native search sends no field colours', () => {
    const tree = mount(app('gothic', 'light', {title: 'Plain'}));
    expect(
      hosts.stackScreen(routeKeyOf(tree))?.headerSearchBarOptions,
    ).toBeUndefined();
  });
});

describe('nativeScreenAppearance and searchFieldColors (pure)', () => {
  const astryx = (fill: string) =>
    ({
      mode: 'light',
      tokens: {
        color: {
          backgroundBody: fill,
          textPrimary: '#000000',
          textSecondary: '#555555',
          accent: '#0000ff',
          backgroundMuted: '#eeeeee',
        },
      },
    }) as unknown as Astryx;

  it('iOS: the chrome appearance of the screen theme; Android: the appearance as given; none: none', () => {
    expect(nativeScreenAppearance('light', astryx('#111111'))).toBe('dark');
    expect(nativeScreenAppearance('light', astryx('#ffffff'))).toBe('light');
    expect(
      nativeScreenAppearance(undefined, astryx('#111111')),
    ).toBeUndefined();
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    expect(nativeScreenAppearance('light', astryx('#111111'))).toBe('light');
  });

  it("the field's colours are the theme's text pair; a system-fill theme sends none", () => {
    expect(searchFieldColors(astryx('#ffffff'))).toEqual({
      textColor: '#000000',
      placeholderColor: '#555555',
      tintColor: '#0000ff',
      fieldColor: '#eeeeee',
    });
    // A muted background that is the page colour would not show: no fill is sent, UIKit's own stays.
    const flat = astryx('#ffffff');
    (flat.tokens.color as {backgroundMuted: string}).backgroundMuted =
      '#ffffff';
    expect(searchFieldColors(flat)).not.toHaveProperty('fieldColor');
    expect(
      searchFieldColors(astryx('#ffffff'), {textFieldFill: 'system'}),
    ).toBeUndefined();
    expect(
      searchFieldColors(astryx('#ffffff'), {textFieldFill: 'theme'}),
    ).toBeDefined();
  });
});

/**
 * UIKit's own search field fill (tertiarySystemFillColor) per interface style, as the iOS 26.5 simulator draws it on a
 * page: #767680 at 12 % in light, 24 % in dark (measured: #e2e2e3 on #f1f1f1, #313133 on #1b1b1b, #282b2e on #101314);
 * with Increase Contrast on, 20 % and 32 % (UIKit's published values for the setting).
 */
const UIKIT_FIELD_FILL = {light: '#7676801f', dark: '#7676803d'} as const;
const UIKIT_FIELD_FILL_CONTRAST = {
  light: '#76768033',
  dark: '#76768052',
} as const;

describe("the native field's fill is visible on its page in every theme and appearance", () => {
  for (const {name, theme} of THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      if (theme.native?.textFieldFill === 'system') {
        continue;
      }
      it(`${name} ${mode}: a fill with alpha, an L* step from the page at the drawn field's floor, text and placeholder at 4.5:1 on it`, () => {
        const {a, native} = themeValue(name, mode);
        const colors = searchFieldColors(a, native)!;
        const page = String(a.tokens.color.backgroundBody);
        const chrome = chromeAppearance(a);
        // The field's fill: the one sent, else UIKit's own in the field's interface style.
        const sent =
          colors.fieldColor === undefined ? null : String(colors.fieldColor);
        if (sent !== null) {
          expect([name, mode, (splitAlpha(sent)?.alpha ?? 0) > 0]).toEqual([
            name,
            mode,
            true,
          ]);
        }
        const fill = opaqueOver(sent ?? UIKIT_FIELD_FILL[chrome], page)!;
        expect([
          name,
          mode,
          lightnessStep(fill, page) >= AUTO_EDGE_BELOW[chrome],
        ]).toEqual([name, mode, true]);
        // The ink reads on the fill in the default and the Increase Contrast setting (UIKit's fill is stronger there).
        const fills =
          sent === null
            ? [fill, opaqueOver(UIKIT_FIELD_FILL_CONTRAST[chrome], page)!]
            : [fill];
        for (const shown of fills) {
          for (const [what, ink] of [
            ['placeholder', colors.placeholderColor],
            ['text', colors.textColor],
          ] as const) {
            expect([
              name,
              mode,
              shown,
              what,
              (contrastOf(ink, shown) ?? 0) >= TEXT_CONTRAST,
            ]).toEqual([name, mode, shown, what, true]);
          }
        }
      });
    }
  }
});

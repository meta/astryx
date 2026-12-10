// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Script-face line-height floor (typography.ts SCRIPT_FACE_MIN_LEADING). On iOS a line shorter than the face's own
 * line height draws the ink above the Text's frame, where a clipping ancestor cuts it (Matcha's display-3 drew "Aa" as
 * "Ua"). These tests check the line heights handed to React Native; the glyphs themselves are simulator evidence.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {AstryxProvider} from './AstryxProvider';
import type {FontRegistry} from './fonts';
import type {ThemeDefinition} from './generated/Tokens';
import {defaultTheme as coreDefaults} from './generated/defaultTheme';
import {
  butterTheme,
  chocolateTheme,
  gothicTheme,
  matchaTheme,
  neutralTheme,
  stoneTheme,
  y2kTheme,
} from './generated/themes';
import {
  SCRIPT_FACE_MIN_LEADING,
  scaledLineHeight,
  textStyle,
  type TextStyleType,
} from './typography';
import {useAstryx, type Astryx} from './useAstryx';

const TYPES: readonly TextStyleType[] = [
  'display-1',
  'display-2',
  'display-3',
  {heading: 1},
  {heading: 2},
  {heading: 3},
  {heading: 4},
  {heading: 5},
  {heading: 6},
  'body',
  'label',
  'supporting',
  'large',
  'code',
];
const THEMES: Readonly<Record<string, ThemeDefinition>> = {
  neutral: neutralTheme,
  stone: stoneTheme,
  gothic: gothicTheme,
  chocolate: chocolateTheme,
  butter: butterTheme,
  y2k: y2kTheme,
  coreDefaults,
  matcha: matchaTheme,
};

/** Every family a theme names, registered at every weight it draws (as the doc-site app bundles them). */
function registryFor(theme: ThemeDefinition): FontRegistry {
  const out: Record<string, Record<number, string>> = {};
  for (const family of Object.values(theme.light.font.family).map(
    stack => stack[0]!,
  )) {
    out[family] = {
      400: `${family}-400`,
      500: `${family}-500`,
      600: `${family}-600`,
      700: `${family}-700`,
    };
  }
  return out as FontRegistry;
}

function astryxFor(
  theme: ThemeDefinition,
  fonts: FontRegistry | undefined,
  textScaleOverride = 1,
): Astryx {
  let latest: Astryx | undefined;
  function Probe() {
    latest = useAstryx();
    return null;
  }
  act(() => {
    renderer.create(
      <AstryxProvider
        theme={theme}
        mode="light"
        textScaleOverride={textScaleOverride}
        {...(fonts ? {fonts} : null)}>
        <Probe />
      </AstryxProvider>,
    );
  });
  return latest!;
}

const keyOf = (type: TextStyleType) =>
  (typeof type === 'object'
    ? `heading${type.heading}`
    : type.replace('-', '')) as keyof Astryx['tokens']['font'];

describe('script-face line-height floor', () => {
  const floor = SCRIPT_FACE_MIN_LEADING['Playwrite US Trad']!;

  it('Matcha with its script face registered: every display and heading line is at least the floor × the size', () => {
    const a = astryxFor(matchaTheme, registryFor(matchaTheme));
    for (const type of TYPES.filter(
      t => typeof t === 'object' || t.startsWith('display'),
    )) {
      const style = textStyle(a, type);
      expect(style.fontFamily).toMatch(/^Playwrite US Trad-/);
      expect(
        (style.lineHeight as number) / (style.fontSize as number),
      ).toBeGreaterThanOrEqual(floor - 0.005);
      // A box one line tall agrees with the text it holds (monogram tiles, list-look glyphs).
      expect(scaledLineHeight(a, type)).toBeCloseTo(
        style.lineHeight as number,
        1,
      );
    }
    // display-3 was 39 / 48 (leading 1.23): now 39 / 62.4.
    expect(textStyle(a, 'display-3')).toMatchObject({
      fontSize: 39,
      lineHeight: 62.4,
    });
  });

  it('Matcha body, label and code faces keep their token leading', () => {
    const a = astryxFor(matchaTheme, registryFor(matchaTheme));
    for (const type of [
      'body',
      'label',
      'supporting',
      'large',
      'code',
    ] as const) {
      const token = a.tokens.font[keyOf(type)] as {
        size: number;
        leading: number;
      };
      expect(textStyle(a, type).lineHeight).toBeCloseTo(
        token.size * token.leading,
        2,
      );
    }
  });

  it('the floor grows with the text size like every other line height', () => {
    const a = astryxFor(matchaTheme, registryFor(matchaTheme), 2);
    expect(textStyle(a, 'display-3')).toMatchObject({
      fontSize: 78,
      lineHeight: 124.8,
    });
  });

  it('without the face registered (the system fallback draws), Matcha keeps its token leading', () => {
    const a = astryxFor(matchaTheme, undefined);
    const token = a.tokens.font.display3;
    expect(textStyle(a, 'display-3').lineHeight).toBeCloseTo(
      token.size * token.leading,
      2,
    );
  });

  it.each(Object.entries(THEMES).filter(([name]) => name !== 'matcha'))(
    '%s: every line height is unchanged',
    (_name, theme) => {
      const a = astryxFor(theme, registryFor(theme));
      for (const type of TYPES) {
        const token = a.tokens.font[keyOf(type)] as {
          size: number;
          leading: number;
        };
        expect(textStyle(a, type).lineHeight).toBeCloseTo(
          token.size * token.leading,
          2,
        );
        expect(scaledLineHeight(a, type)).toBeCloseTo(
          Math.round(token.size * token.leading * 100) / 100,
          2,
        );
      }
    },
  );
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file How the swatch color table resolves a token's value, over token maps
 * written for each case. Expected colors are worked out by hand, given by the
 * CSS specifications, or read from Chromium and culori; none comes from the
 * color library the script uses.
 */

import {describe, expect, it} from 'vitest';
import {
  formatColor,
  resolveColor,
  sideFor,
  swatchTable,
} from './generate-swatch-colors.mjs';

/**
 * @param {string} name
 * @param {'light' | 'dark'} mode
 * @param {Record<string, unknown>} tokens
 */
const hex = (name, mode, tokens) => {
  const color = resolveColor(name, mode, tokens);
  return 'problem' in color ? color : formatColor(color);
};

describe('resolveColor', () => {
  it('reads a hex value, a short one, and one with alpha', () => {
    const tokens = {
      '--color-a': '#0171e3',
      '--color-b': '#fff',
      '--color-c': '#00000014',
    };
    expect(hex('--color-a', 'light', tokens)).toBe('#0171E3');
    expect(hex('--color-b', 'dark', tokens)).toBe('#FFFFFF');
    expect(hex('--color-c', 'light', tokens)).toBe('#00000014');
  });

  it('takes the side of a light-dark() value or a pair for the mode', () => {
    const tokens = {
      '--color-a': 'light-dark(#F1F4F7, #F2F4F6)',
      '--color-b': ['#FFFFFF', '#262626'],
    };
    expect(hex('--color-a', 'light', tokens)).toBe('#F1F4F7');
    expect(hex('--color-a', 'dark', tokens)).toBe('#F2F4F6');
    expect(hex('--color-b', 'light', tokens)).toBe('#FFFFFF');
    expect(hex('--color-b', 'dark', tokens)).toBe('#262626');
  });

  it('follows a var() chain in the same mode', () => {
    const tokens = {
      '--color-a': 'var(--color-b)',
      '--color-b': 'light-dark(var(--color-c), #123456)',
      '--color-c': '#ABCDEF',
    };
    expect(hex('--color-a', 'light', tokens)).toBe('#ABCDEF');
    expect(hex('--color-a', 'dark', tokens)).toBe('#123456');
  });

  it('mixes in sRGB as CSS Color Level 5 defines', () => {
    const tokens = {
      // 25% of an opaque color with transparent: the color at 25% alpha.
      // 0.25 * 255 = 63.75, which rounds to 64 (0x40).
      '--color-a': 'color-mix(in srgb, #BCE0BB 25%, transparent)',
      // Half red, half blue: 127.5 rounds half up to 128 (0x80).
      '--color-b': 'color-mix(in srgb, #FF0000, #0000FF)',
      // Percentages that sum under 100 scale the alpha: 30 + 30 = 60%.
      // 0.6 * 255 = 153 (0x99).
      '--color-c': 'color-mix(in srgb, #000000 30%, #000000 30%)',
    };
    expect(hex('--color-a', 'light', tokens)).toBe('#BCE0BB40');
    expect(hex('--color-b', 'light', tokens)).toBe('#800080');
    expect(hex('--color-c', 'light', tokens)).toBe('#00000099');
  });

  // Each expected value is Chromium 156's computed value for the color,
  // converted to sRGB with the culori library, then clipped and rounded:
  // neither is the library this script uses. Where the CSS specifications
  // give the color, the comment says so.
  it.each([
    // CSS Color 4: lab(54.29% 80.8 69.89) is sRGB red.
    ['lab(54.29% 80.8 69.89)', '#FF0000'],
    // CSS Color 4: sRGB red in OKLab.
    ['oklab(0.627955 0.224863 0.125846)', '#FF0000'],
    ['hsl(120deg 100% 25%)', '#008000'],
    ['hwb(120 20% 30%)', '#33B333'],
    ['rgb(255 0 0 / 50%)', '#FF000080'],
    ['rgba(0, 128, 255, 0.25)', '#0080FF40'],
    // Parse-time clamps (CSS Color 4): saturation, and Lab lightness.
    ['hsl(120 150% 30%)', '#009900'],
    ['hsl(120 -20% 30%)', '#4D4D4D'],
    ['lab(120% 20 30)', '#FFF0C5'],
    // rgb() clamps its channels as it parses; color(srgb) does not.
    ['color-mix(in srgb, rgb(300 0 0), black)', '#800000'],
    ['color-mix(in srgb, color(srgb 1.2 0 0), black)', '#990000'],
    // Alpha clamps to 0–1 as it parses (the library clamps it).
    ['color-mix(in srgb, rgb(255 0 0 / 2), black)', '#800000'],
    // Function names match without case.
    ['RGB(255 0 0)', '#FF0000'],
    // Outside the sRGB gamut: clipped, channel by channel.
    ['oklch(0.7 0.4 140)', '#00CD00'],
    ['color(display-p3 1 0 0)', '#FF0000'],
  ])('reads %s as %s', (value, expected) => {
    expect(hex('--color-a', 'light', {'--color-a': value})).toBe(expected);
  });

  it.each([
    ['color-mix(red, blue)', '#8C53A2'],
    ['color-mix(in oklch, red, blue)', '#BA00C2'],
    ['color-mix(in hsl longer hue, red, blue)', '#00FF00'],
    ['color-mix(in lch decreasing hue, #0080ff, #ff8000 25%)', '#00A3E3'],
    ['color-mix(in hwb, #ff0000 80%, rgb(0 0 255 / 50%))', '#FF0066E6'],
    ['color-mix(in lab, #00000066, #ffffff)', '#AFAFAFB3'],
    ['color-mix(in oklch, red, transparent)', '#FF000080'],
    // A missing component takes the other color's.
    ['color-mix(in oklch, oklch(0.5 none 30), oklch(0.7 0.1 90))', '#AC713E'],
    ['color-mix(in display-p3, red 30%, blue)', '#4D08BD'],
    ['color-mix(in a98-rgb, #123456, #fedcba 40%)', '#78797F'],
    ['color-mix(in prophoto-rgb, #ff8000, #0080ff)', '#BA81A2'],
    ['color-mix(in srgb-linear, red, blue)', '#BC00BC'],
    // From Chromium's own drawing, which culori cannot read.
    ['color-mix(in display-p3-linear, red, blue)', '#BC00BC'],
    ['color-mix(in xyz, red, lime)', '#BCBC00'],
    ['color-mix(in xyz-d50, #ff0000 75%, #0000ff)', '#E10089'],
    // The current CSS Color 4 draft encodes rec2020 with a 2.4 gamma, worked
    // out here with culori's rec2020 matrix; Chromium 156 still uses the
    // BT.2020 curve, which gives #C5A2A6.
    ['color-mix(in rec2020, #00ff00, #ff00ff)', '#C5A0A4'],
    // Percentages that sum under 100 scale the alpha.
    ['color-mix(in srgb, red 30%, blue 30%)', '#80008099'],
    // A color outside the sRGB gamut mixes as it is, and only the result
    // clips: no gamut mapping before the mix.
    ['color-mix(in srgb, color(display-p3 1 0 0), black)', '#8B0000'],
    ['color-mix(in srgb, oklch(0.7 0.4 140), white)', '#48E649'],
    ['color-mix(in hsl, color(display-p3 0 1 0), blue)', '#00FFFF'],
    ['color-mix(in display-p3, color(rec2020 0 1 0), black)', '#008700'],
    // An alpha missing in both colors stays missing, and counts as 0 at the
    // end; missing in one, it takes the other's.
    [
      'color-mix(in srgb, rgb(255 0 0 / none), rgb(0 0 255 / none))',
      '#80008000',
    ],
    [
      'color-mix(in srgb, rgb(255 0 0 / none) 30%, rgb(0 0 255 / none) 30%)',
      '#80008000',
    ],
    ['color-mix(in srgb, rgb(255 0 0 / none), blue)', '#800080'],
    // A powerless hue (white, gray) takes the other color's hue.
    ['color-mix(in oklch, red, white)', '#FFA191'],
    ['color-mix(in lch, #808080, blue)', '#6E4FC0'],
    ['color-mix(in hwb, white, red)', '#FF8080'],
    // A percentage is any CSS number: a sign, an exponent, before the color.
    ['color-mix(in srgb, red 1e1%, blue)', '#1A00E6'],
    ['color-mix(in srgb, red +30%, blue)', '#4D00B3'],
    ['color-mix(in srgb, red .5e2%, blue)', '#800080'],
    ['color-mix(in srgb, 30% red, blue)', '#4D00B3'],
  ])('mixes %s as %s', (value, expected) => {
    expect(hex('--color-a', 'light', {'--color-a': value})).toBe(expected);
  });

  it('reads var(), color-mix(), and light-dark() in any case', () => {
    expect(
      hex('--color-a', 'light', {
        '--color-a': 'rgb(VAR(--channel) 0 0)',
        '--channel': '255',
      }),
    ).toBe('#FF0000');
    expect(
      hex('--color-a', 'dark', {
        '--color-a':
          'Color-Mix(in srgb, LIGHT-DARK(#000000, #FFFFFF), Var(--color-b))',
        '--color-b': '#FFFFFF',
      }),
    ).toBe('#FFFFFF');
  });

  it('substitutes a var() inside a color, with its fallback for an undefined token', () => {
    expect(
      hex('--color-a', 'light', {
        '--color-a': 'rgb(var(--channel) 0 0)',
        '--channel': '255',
      }),
    ).toBe('#FF0000');
    expect(
      hex('--color-a', 'light', {'--color-a': 'var(--color-gone, #00ff00)'}),
    ).toBe('#00FF00');
    expect(
      hex('--color-a', 'dark', {
        '--color-a': 'color-mix(in srgb, var(--color-b) 50%, #000000)',
        '--color-b': 'light-dark(#000000, #FFFFFF)',
      }),
    ).toBe('#808080');
  });

  it('names a token in relative color syntax as a problem in each mode, naming the limit', () => {
    const table = swatchTable({
      '--color-a': 'oklch(from #0171E3 l c h)',
      '--color-b': 'light-dark(#FFFFFF, rgb(from red r g b))',
    });
    expect(table.colors).toEqual({'--color-b': ['#FFFFFF', null]});
    expect(table.problems).toEqual({
      '--color-a': {
        light:
          '"oklch(from #0171E3 l c h)" uses relative color syntax, which the swatch resolver does not support',
        dark: '"oklch(from #0171E3 l c h)" uses relative color syntax, which the swatch resolver does not support',
      },
      '--color-b': {
        dark: '"rgb(from red r g b)" uses relative color syntax, which the swatch resolver does not support',
      },
    });
  });

  it.each([
    'color-mix(in srgb, red, blue, lime)',
    'color-mix(in display-p4, red, blue)',
    'color-mix(in srgb longer hue, red, blue)',
    'color-mix(in srgb, red 120%, blue)',
    'color-mix(in srgb, red 0%, blue 0%)',
    'color-mix(in srgb, red ..%, blue)',
    'color-mix(in srgb, red 1.2.3%, blue)',
    'color-mix(in srgb, red %, blue)',
    'color-mix(in srgb, red NaN%, blue)',
    'color-mix(in srgb, ..% red, blue)',
    'color-mix(in srgb, red -10%, blue)',
  ])('names %s as a problem, as CSS refuses it', value => {
    expect(hex('--color-a', 'light', {'--color-a': value})).toEqual({
      problem: `"${value}" is not valid CSS`,
    });
  });

  it('names a reference to an undefined token, a cycle, and an unknown form', () => {
    expect(
      resolveColor('--color-a', 'light', {'--color-a': 'var(--color-gone)'}),
    ).toEqual({problem: 'refers to --color-gone, which is not defined'});
    expect(
      resolveColor('--color-a', 'light', {
        '--color-a': 'var(--color-b)',
        '--color-b': 'var(--color-a)',
      }),
    ).toEqual({
      problem: 'a cycle of references: --color-a → --color-b → --color-a',
    });
    expect(
      resolveColor('--color-a', 'light', {'--color-a': 'currentColor'}),
    ).toEqual({
      problem: '"currentColor" is not a color this table can resolve',
    });
    expect(resolveColor('--color-gone', 'light', {})).toEqual({
      problem: 'no such token',
    });
  });
});

describe('formatColor', () => {
  it('clips each channel to the sRGB gamut and rounds halves up', () => {
    expect(formatColor({r: 1.2, g: -0.1, b: 0.5 / 255, a: 1})).toBe('#FF0001');
    expect(formatColor({r: 0, g: 0, b: 0, a: 254.5 / 255})).toBe('#000000');
    expect(formatColor({r: 0, g: 0, b: 0, a: 254.4 / 255})).toBe('#000000FE');
  });
});

describe('sideFor', () => {
  it('returns a value with no mode as it is', () => {
    expect(sideFor('#FFFFFF', 'dark')).toBe('#FFFFFF');
  });
});

describe('swatchTable', () => {
  it('lists only color tokens, and each mode that does not resolve with its reason', () => {
    const table = swatchTable({
      '--color-a': '#000000',
      '--color-b': 'var(--color-gone)',
      '--color-c': 'light-dark(#FFFFFF, var(--color-gone))',
      '--spacing-1': '0.25rem',
    });
    // A token that resolves in one mode keeps that mode's value.
    expect(table.colors).toEqual({
      '--color-a': ['#000000', '#000000'],
      '--color-c': ['#FFFFFF', null],
    });
    expect(table.problems).toEqual({
      '--color-b': {
        light: 'refers to --color-gone, which is not defined',
        dark: 'refers to --color-gone, which is not defined',
      },
      '--color-c': {dark: 'refers to --color-gone, which is not defined'},
    });
  });
});

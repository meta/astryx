// Copyright (c) Meta Platforms, Inc. and affiliates.

import {
  dataTokenDefaults,
  generateThemeCSS,
  resolveThemeTokens,
} from '@astryxdesign/core/theme';
import {describe, expect, it} from 'vitest';
import {neutralPalettes} from './neutralPalettes';
import {neutralTheme} from './neutralTheme';

const modes = ['light', 'dark'] as const;
const dataNames = Object.keys(dataTokenDefaults).sort();
const coreColorNames = Object.keys(
  resolveThemeTokens(undefined, {mode: 'light'}),
)
  .filter(name => name.startsWith('--color-'))
  .sort();

function neutralColorScope() {
  const css = generateThemeCSS(neutralTheme).component;
  return (
    css.match(
      /@scope \(\[data-astryx-theme="neutral"\]\) to \(\[data-astryx-theme\]\) \{\s*:scope \{([^}]+)\}/,
    )?.[1] ?? ''
  );
}

function luminance(hex: string) {
  const weights = [0.2126, 0.7152, 0.0722];
  return [1, 3, 5].reduce((sum, offset, index) => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    const linear =
      srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    return sum + linear * weights[index];
  }, 0);
}

function contrast(a: string, b: string) {
  const lightness = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lightness[0] + 0.05) / (lightness[1] + 0.05);
}

describe('Neutral chart colors', () => {
  it('supplies every public Core color in the Neutral scope', () => {
    const overrides = Array.from(
      neutralColorScope().matchAll(/^\s*(--color-[\w-]+):/gm),
      ([, name]) => name,
    ).sort();
    expect(overrides).toEqual(coreColorNames);
  });

  it('keeps the inverted foreground readable in either page mode', () => {
    for (const mode of modes) {
      const colors = resolveThemeTokens(neutralTheme, {mode});
      const inverse =
        colors[mode === 'light' ? '--color-on-dark' : '--color-on-light'];
      expect(
        contrast(colors['--color-background-inverted'], inverse),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(
          colors['--color-background-error-inverted'],
          colors['--color-on-dark'],
        ),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('emits exactly the Core chart roles as Neutral overrides', () => {
    const emitted = Array.from(
      neutralColorScope().matchAll(
        /(--color-data-[\w-]+):\s*light-dark\((#[\da-f]{6}),\s*(#[\da-f]{6})\)/gi,
      ),
    );
    expect(emitted.map(([, name]) => name).sort()).toEqual(dataNames);
    const light = resolveThemeTokens(neutralTheme, {mode: 'light'});
    const dark = resolveThemeTokens(neutralTheme, {mode: 'dark'});
    for (const [, name, first, second] of emitted) {
      expect(light[name], name).toBe(first);
      expect(dark[name], name).toBe(second);
    }
  });

  it('uses the selected Teal and Cyan stops in both modes', () => {
    const light = resolveThemeTokens(neutralTheme, {mode: 'light'});
    const dark = resolveThemeTokens(neutralTheme, {mode: 'dark'});
    expect(light['--color-data-categorical-teal']).toBe(
      neutralPalettes.teal.light[50],
    );
    expect(dark['--color-data-categorical-teal']).toBe(
      neutralPalettes.teal.dark[55],
    );
    expect(light['--color-data-categorical-cyan']).toBe(
      neutralPalettes.cyan.light[60],
    );
    expect(dark['--color-data-categorical-cyan']).toBe(
      neutralPalettes.cyan.dark[65],
    );
  });

  it.each(modes)('resolves every %s chart color to a palette stop', mode => {
    const stops = new Set<string>(
      Object.values(neutralPalettes).flatMap(family =>
        typeof family === 'string' ? [] : Object.values(family[mode]),
      ),
    );
    const resolved = resolveThemeTokens(neutralTheme, {mode});
    for (const token of dataNames) {
      if (token === '--color-data-categorical-indigo') {
        // The same approved Indigo stop is used in both modes.
        expect(resolved[token]).toBe(neutralPalettes.indigo.light[60]);
      } else {
        expect(stops.has(resolved[token]), token).toBe(true);
      }
    }
    const categorical = dataNames
      .filter(token => token.startsWith('--color-data-categorical-'))
      .map(token => resolved[token]);
    expect(new Set(categorical).size).toBe(categorical.length);
    for (const color of categorical) {
      expect(
        contrast(color, resolved['--color-background-surface']),
        color,
      ).toBeGreaterThanOrEqual(3);
    }
    expect(resolved['--color-data-categorical-brown']).toBe(
      neutralPalettes.yellow[mode][mode === 'light' ? 60 : 70],
    );
  });

  it.each(modes)(
    'keeps the %s sequential ramps in light-to-dark order',
    mode => {
      const resolved = resolveThemeTokens(neutralTheme, {mode});
      for (const first of dataNames.filter(name => name.endsWith('-1'))) {
        const prefix = first.slice(0, -1);
        const values = [1, 2, 3, 4, 5].map(step =>
          luminance(resolved[`${prefix}${step}`]),
        );
        for (let i = 1; i < values.length; i++) {
          expect(values[i], `${prefix}${i + 1}`).toBeLessThan(values[i - 1]);
        }
      }
    },
  );
});

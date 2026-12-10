// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * theme/contrast: dark-mode edges that stay visible (visual audit VA-27–VA-30). Token arithmetic, every theme.
 */
import {composite, contrastRatio} from '../../test/contrast';
import type {Astryx} from './internal/state';
import {
  boundaryColor,
  contrastOf,
  CONTROL_BOUNDARIES,
  controlBoundaryColors,
  NON_TEXT_CONTRAST,
  separatorColor,
} from './contrast';
import {neutralTheme} from './generated/neutralTheme';
import {themeFixtures} from '../../test/themes';

type Mode = 'light' | 'dark';
const astryx = (tokens: Astryx['tokens'], mode: Mode, increase = false) =>
  ({
    tokens,
    mode,
    border: () =>
      increase ? tokens.color.borderEmphasized : tokens.color.border,
  }) as unknown as Astryx;

describe('theme/contrast', () => {
  it('contrastOf matches the test helper, translucent tokens composited over the surface', () => {
    const {color} = neutralTheme.dark;
    const expected = contrastRatio(
      composite(color.backgroundSurface as string, color.border as string),
      composite(color.backgroundSurface as string),
    );
    expect(contrastOf(color.border, color.backgroundSurface)).toBeCloseTo(
      expected,
      5,
    );
    expect(contrastOf('rgb(1, 2, 3)', color.backgroundSurface)).toBeNull();
  });

  it('separatorColor: borderEmphasized in dark; a.border() in light (Increase Contrast included)', () => {
    const dark = neutralTheme.dark;
    const light = neutralTheme.light;
    expect(separatorColor(astryx(dark, 'dark'))).toBe(
      dark.color.borderEmphasized,
    );
    expect(separatorColor(astryx(light, 'light'))).toBe(light.color.border);
    expect(separatorColor(astryx(light, 'light', true))).toBe(
      light.color.borderEmphasized,
    );
  });

  it.each(Object.entries(themeFixtures))(
    '%s: a dark boundary reaches 3:1 over the surface; light keeps the token',
    (_name, theme) => {
      const dark = theme.dark;
      const light = theme.light;
      for (const token of [
        dark.color.borderEmphasized,
        dark.color.backgroundGray,
      ]) {
        const color = boundaryColor(
          astryx(dark, 'dark'),
          token,
          dark.color.backgroundSurface,
        );
        expect(
          contrastOf(color, dark.color.backgroundSurface),
        ).toBeGreaterThanOrEqual(NON_TEXT_CONTRAST - 0.01);
      }
      expect(
        boundaryColor(
          astryx(light, 'light'),
          light.color.borderEmphasized,
          light.color.backgroundSurface,
        ),
      ).toBe(light.color.borderEmphasized);
    },
  );

  it('Neutral dark: the checkbox outline was 1.9:1 and the switch off track 1.2:1; now at least 3:1, the thumb too', () => {
    const {color} = neutralTheme.dark;
    expect(
      contrastOf(color.borderEmphasized, color.backgroundSurface)!,
    ).toBeLessThan(2);
    expect(
      contrastOf(color.backgroundGray, color.backgroundSurface)!,
    ).toBeLessThan(1.3);
    const track = boundaryColor(
      astryx(neutralTheme.dark, 'dark'),
      color.backgroundGray,
      color.backgroundSurface,
    );
    // The thumb is the surface colour: thumb against track is the same pair.
    expect(contrastOf(track, color.backgroundSurface)!).toBeGreaterThanOrEqual(
      NON_TEXT_CONTRAST,
    );
  });

  it('controlBoundaryColors lists exactly the dark colours the named boundaries draw (the literal-colour gate accepts them)', () => {
    const dark = neutralTheme.dark;
    const a = astryx(dark, 'dark');
    const drawn = Object.values(CONTROL_BOUNDARIES).map(([token, surface]) =>
      boundaryColor(a, dark.color[token], dark.color[surface]),
    );
    expect(controlBoundaryColors(dark.color)).toEqual(drawn);
  });
});

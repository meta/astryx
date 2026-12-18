// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The generator's grouped-page mirror (text-contrast.mjs groupedPage) equals the runtime's theme/contrast
 * groupedBackgroundFor in every theme and mode, so the textSecondary floor is computed against the page the library
 * actually paints; and every generated theme's textSecondary is already at the floor (the generator would leave it). The
 * module is plain ESM, so it runs in a child node (as theme-generator.test runs the generator).
 */
import {execFileSync} from 'child_process';
import path from 'path';
import {pathToFileURL} from 'url';
import {groupedBackgroundFor} from '../../src/theme/contrast';
import {ASTRYX_THEMES} from '../../src/theme/generated/themes';

type Colors = Record<string, string>;
const themes = ASTRYX_THEMES as unknown as ReadonlyArray<{
  name: string;
  theme: Record<'light' | 'dark', {color: Colors}>;
}>;
const cells = themes.flatMap(({name, theme}) =>
  (['light', 'dark'] as const).map(mode => ({
    name,
    mode,
    color: theme[mode].color,
  })),
);

const moduleURL = pathToFileURL(path.join(__dirname, 'text-contrast.mjs')).href;
const script = `
  const {groupedPage, secondaryBackgrounds, stepToFloor} = await import(${JSON.stringify(moduleURL)});
  const cells = JSON.parse(process.argv[1]);
  console.log(JSON.stringify(cells.map(({mode, color}) => ({
    page: groupedPage(color.backgroundSurface, color.backgroundBody, mode),
    stepped: stepToFloor(color.textSecondary, secondaryBackgrounds(color, mode), mode),
  }))));
`;
const results: ReadonlyArray<{page: string; stepped: string}> = JSON.parse(
  execFileSync(
    process.execPath,
    ['--input-type=module', '-e', script, JSON.stringify(cells)],
    {encoding: 'utf8'},
  ),
);
const norm = (hex: string) =>
  (hex.length === 7 ? `${hex}ff` : hex).toLowerCase();

describe('text-contrast.mjs (the generator) stays in step with theme/contrast (the runtime)', () => {
  cells.forEach(({name, mode, color}, index) => {
    it(`${name} ${mode}: the grouped page matches groupedBackgroundFor; textSecondary is already at the floor (Astryx-designed themes)`, () => {
      expect([name, mode, norm(results[index]!.page)]).toEqual([
        name,
        mode,
        norm(String(groupedBackgroundFor(color as never, mode))),
      ]);
      // The floor is the Astryx-designed themes' (the generator's); iOS Default mirrors the system's labels.
      if (name !== 'iosDefault') {
        expect([name, mode, results[index]!.stepped]).toEqual([
          name,
          mode,
          color.textSecondary,
        ]);
      }
    });
  });
});

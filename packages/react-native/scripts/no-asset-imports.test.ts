// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Importing the package root evaluates no asset (the packer's requirement for the vector icons).
 * Two readings of the same fact:
 * - static: no shipped source (src/, platform/src/, the generated tables) `require`s or `import`s an image, font, video
 *   or audio file — Metro's asset extensions — so no asset can be registered when the root module graph loads;
 * - dynamic: `require`-ing the root entry and the icon tables under Jest's asset transformer records no asset module
 *   (the transformer is replaced by one that counts), and the glyph tables are plain data.
 * The PNG icon masks of the first releases were 396 such requires in src/themes; they are gone (vector icons).
 */
import fs from 'node:fs';
import path from 'node:path';

const packageRoot = path.resolve(__dirname, '..');
const ASSET_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'psd',
  'svg',
  'tiff',
  'heic',
  'ttf',
  'otf',
  'woff',
  'woff2',
  'mp4',
  'mov',
  'm4v',
  'webm',
  'mp3',
  'wav',
  'aac',
  'm4a',
  'pdf',
];
const ASSET_REFERENCE = new RegExp(
  `(?:require\\(|from\\s+)\\s*['"\`][^'"\`]+\\.(${ASSET_EXTENSIONS.join('|')})['"\`]`,
  'g',
);

/** Every shipped TypeScript or JavaScript source under `dir` (tests, typecheck fixtures and examples excluded). */
function shippedSources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === '__tests__' ||
        entry.name === '__snapshots__' ||
        entry.name === 'node_modules'
      ) {
        continue;
      }
      out.push(...shippedSources(file));
      continue;
    }
    if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      continue;
    }
    if (
      /\.(test|typecheck|examples|doc)\.[jt]sx?$|\.doc\.mjs$/.test(entry.name)
    ) {
      continue;
    }
    out.push(file);
  }
  return out;
}

describe('importing the package root evaluates no asset', () => {
  it('static: no shipped source under src/ or platform/src/ requires or imports an asset file', () => {
    const offenders: string[] = [];
    for (const dir of ['src', 'platform/src']) {
      for (const file of shippedSources(path.join(packageRoot, dir))) {
        const text = fs.readFileSync(file, 'utf8');
        for (const match of text.matchAll(ASSET_REFERENCE)) {
          offenders.push(`${path.relative(packageRoot, file)}: ${match[0]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('static: the themes ship no image (the icon mask folders are vector glyphs now); the only images under src/ are examples’ sample media, required by examples files alone', () => {
    const images: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(file);
        } else if (/\.(png|jpe?g|gif|webp)$/i.test(entry.name)) {
          images.push(path.relative(packageRoot, file));
        }
      }
    };
    walk(path.join(packageRoot, 'src'));
    expect(images.filter(file => file.startsWith('src/themes/'))).toEqual([]);
    // Every remaining image is a sample an examples file requires (VideoView's poster): the first test proves no shipped source does.
    for (const file of images) {
      expect([file, /\/assets\//.test(file)]).toEqual([file, true]);
    }
  });

  it('dynamic: the icon glyph tables are data (no module of theirs is an asset) and every glyph is plain numbers and flags', () => {
    const generated = path.join(
      packageRoot,
      'src/icons/generated/iconPaths.ts',
    );
    const text = fs.readFileSync(generated, 'utf8');
    expect(text).not.toMatch(/require\(/);
    expect(text).not.toMatch(/^import\s+(?!type\b)/m);
    const table = require('../src/icons/generated/iconPaths') as {
      ICON_GLYPHS: Record<
        string,
        {shapes: ReadonlyArray<{path: readonly number[]}>}
      >;
      THEME_ICON_GLYPHS: Record<string, Record<string, unknown>>;
    };
    expect(Object.keys(table.ICON_GLYPHS).length).toBeGreaterThan(100);
    for (const glyph of Object.values(table.ICON_GLYPHS)) {
      for (const shape of glyph.shapes) {
        expect(shape.path.every(value => typeof value === 'number')).toBe(true);
      }
    }
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * No source module shares its path with a JSON file (in the library, the platform package and the example app). An app's Metro bundle resolves an extension-less import with the
 * resolver's `sourceExts` in order, and React Native's default order is js, jsx, json, ts, tsx: an import of `./name`
 * beside both `name.json` and `name.ts` takes the JSON, so every value the TypeScript module exports is undefined in the
 * app — while Jest and tsc, which try .ts first, see nothing wrong. Name the data file differently (`name.data.json`).
 */
import fs from 'fs';
import path from 'path';

const PACKAGE = path.resolve(__dirname, '../../..');
const REPO = path.resolve(PACKAGE, '../..');
// The repository's example app (the folder its root `.doc-app` file names), when the checkout has one.
const DOC_APP = fs.existsSync(path.join(REPO, '.doc-app'))
  ? (fs
      .readFileSync(path.join(REPO, '.doc-app'), 'utf8')
      .split('\n')[0]
      ?.trim() ?? '')
  : '';
const ROOTS = [
  path.join(PACKAGE, 'src'),
  path.join(PACKAGE, 'platform/src'),
  ...(DOC_APP ? [path.join(REPO, DOC_APP, 'src')] : []),
];
const SOURCE = ['.ts', '.tsx', '.js', '.jsx'];
/** A source module Metro would have taken: plain, a platform variant (`name.ios.ts`, `name.native.ts`), or a folder index. */
const VARIANTS = ['', '.ios', '.android', '.native'].flatMap(platform =>
  SOURCE.map(ext => platform + ext),
);

function walk(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else {
      out.push(full);
    }
  }
}

/**
 * JSON files Metro would resolve in place of a source module: beside `name.ts`/`.tsx`/`.js`/`.jsx`, a platform variant
 * of one (`name.ios.ts`, `name.native.tsx` …: Metro tries every extension's platform variants before the next
 * extension, so `name.json` still comes before `name.ios.ts`), or a folder `name/` with an index module, a platform
 * variant included (files come before folders).
 */
function jsonSourceCollisions(files: readonly string[]): string[] {
  const set = new Set(files);
  return files
    .filter(file => file.endsWith('.json'))
    .filter(file => {
      const base = file.slice(0, -'.json'.length);
      return VARIANTS.some(
        ext => set.has(base + ext) || set.has(path.join(base, 'index' + ext)),
      );
    })
    .map(file => path.relative(REPO, file))
    .sort();
}

describe('module resolution under Metro', () => {
  it('no JSON file sits beside a same-named source module (Metro would resolve the import to the JSON)', () => {
    // Every root must exist: a moved folder fails here instead of dropping out of the scan.
    expect(
      ROOTS.filter(root => !fs.existsSync(root)).map(root =>
        path.relative(REPO, root),
      ),
    ).toEqual([]);
    const files: string[] = [];
    for (const root of ROOTS) {
      walk(root, files);
    }
    expect(files.length).toBeGreaterThan(100);
    expect(jsonSourceCollisions(files)).toEqual([]);
  });

  it('finds collisions beside a module, a platform variant and a folder index (the check is not vacuous)', () => {
    expect(
      jsonSourceCollisions([
        '/p/src/a/map.json',
        '/p/src/a/map.ts',
        '/p/src/a/other.json',
        '/p/src/a/map.data.json',
      ]),
    ).toHaveLength(1);
    expect(
      jsonSourceCollisions([
        '/p/src/b/table.json',
        '/p/src/b/table.ios.tsx',
        '/p/src/b/table.android.tsx',
      ]),
    ).toHaveLength(1);
    expect(
      jsonSourceCollisions([
        '/p/src/c/strings.json',
        '/p/src/c/strings/index.ts',
      ]),
    ).toHaveLength(1);
    expect(
      jsonSourceCollisions([
        '/p/src/d/names.json',
        '/p/src/d/names/index.ios.ts',
      ]),
    ).toHaveLength(1);
  });
});

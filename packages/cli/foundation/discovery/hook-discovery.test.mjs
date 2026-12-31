// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Colocated tests for hook-discovery, run against the real
 * @astryxdesign/core source tree plus throwaway fixtures. Pins the
 * category grouping, the missing-src guarding (which differs from
 * component-discovery), and strict name resolution (no fuzzy fallback) in
 * findHookDoc.
 * Also gates the index against the hooks barrel: every hook the built barrel
 * exports must be discoverable, so adding a hook without a doc fails here.
 */

import {describe, it, expect, afterAll} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {
  discoverHooks,
  findHookDoc,
  getAllHookNames,
  getOpenableHookNames,
} from './hook-discovery.mjs';
import {compareText} from '../text/compare-text.mjs';

const REPO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../..',
);
const CORE = path.join(REPO, 'packages', 'core');
const SLOW = 30_000;

const tmpDirs = [];
function mkTmp(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
}
afterAll(() => {
  for (const d of tmpDirs) fs.rmSync(d, {recursive: true, force: true});
});

describe('discoverHooks (real core)', () => {
  it(
    'discovers real hooks grouped by category',
    () => {
      const hooks = discoverHooks(CORE);
      const cats = Object.keys(hooks);
      expect(cats.length).toBeGreaterThan(1);
      if (cats.includes('Other')) expect(cats[cats.length - 1]).toBe('Other');
      const nonOther = cats.filter(c => c !== 'Other');
      expect([...nonOther].sort((a, b) => compareText(a, b))).toEqual(nonOther);
      for (const members of Object.values(hooks)) {
        expect([...members].sort()).toEqual(members);
      }
      const all = getAllHookNames(CORE);
      expect(all).toContain('useMediaQuery');
      expect(all.length).toBeGreaterThan(10);
    },
    SLOW,
  );

  it('capitalizes categories and buckets category-less docs into Other', () => {
    const core = mkTmp('as-hd-cat-');
    const hooksDir = path.join(core, 'src', 'hooks');
    fs.mkdirSync(hooksDir, {recursive: true});
    fs.writeFileSync(
      path.join(hooksDir, 'useThing.doc.mjs'),
      "export default {\n  category: 'layout',\n};\n",
    );
    fs.writeFileSync(
      path.join(hooksDir, 'useOrphan.doc.mjs'),
      'export default {};\n',
    );
    expect(discoverHooks(core)).toEqual({
      Layout: ['useThing'],
      Other: ['useOrphan'],
    });
  });

  it('discovers use*.doc.mjs colocated in component directories', () => {
    const core = mkTmp('as-hd-colo-');
    const compDir = path.join(core, 'src', 'Resizable');
    fs.mkdirSync(compDir, {recursive: true});
    fs.writeFileSync(
      path.join(compDir, 'useResizable.doc.mjs'),
      "export default {\n  category: 'interaction',\n};\n",
    );
    expect(discoverHooks(core)).toEqual({Interaction: ['useResizable']});
  });

  it('discovers a create*.doc.mjs factory documented as a hook, but no other file', () => {
    const core = mkTmp('as-hd-factory-');
    const dir = path.join(core, 'src', 'reorderable');
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(
      path.join(dir, 'createReorderable.doc.mjs'),
      "export default {\n  category: 'interaction',\n};\n",
    );
    // Neither a component doc nor a lowercase `create` prefix is a hook.
    fs.writeFileSync(path.join(dir, 'Creator.doc.mjs'), 'export default {};\n');
    fs.writeFileSync(
      path.join(dir, 'createdHelpers.doc.mjs'),
      'export default {};\n',
    );
    expect(discoverHooks(core)).toEqual({Interaction: ['createReorderable']});
    expect(findHookDoc(core, 'createReorderable')).toBe(
      path.join(dir, 'createReorderable.doc.mjs'),
    );
  });

  it('lists a create*.doc.mjs factory beside its own hook, not on its own, when its relatedHooks names that hook', () => {
    const core = mkTmp('as-hd-beside-');
    const dir = path.join(core, 'src', 'thing');
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(
      path.join(dir, 'useThing.doc.mjs'),
      "export default {\n  category: 'interaction',\n};\n",
    );
    fs.writeFileSync(
      path.join(dir, 'createThing.doc.mjs'),
      "export default {\n  relatedHooks: ['useThing'],\n  category: 'interaction',\n};\n",
    );
    // A factory that names another hook still lists on its own.
    fs.writeFileSync(
      path.join(dir, 'createOther.doc.mjs'),
      "export default {\n  relatedHooks: ['useThing'],\n  category: 'interaction',\n};\n",
    );
    expect(discoverHooks(core)).toEqual({
      Interaction: ['createOther', 'useThing'],
    });
    expect(findHookDoc(core, 'createThing')).toBe(
      path.join(dir, 'createThing.doc.mjs'),
    );
  });

  it('names a factory listed beside its own hook among the names `hook` opens', () => {
    const core = mkTmp('as-hd-openable-');
    const dir = path.join(core, 'src', 'thing');
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(
      path.join(dir, 'useThing.doc.mjs'),
      "export default {\n  category: 'interaction',\n};\n",
    );
    fs.writeFileSync(
      path.join(dir, 'createThing.doc.mjs'),
      "export default {\n  relatedHooks: ['useThing'],\n  category: 'interaction',\n};\n",
    );
    expect(getAllHookNames(core)).toEqual(['useThing']);
    // The listed hooks keep their order; the factory follows them.
    expect(getOpenableHookNames(core)).toEqual(['useThing', 'createThing']);
    expect(getOpenableHookNames(core, name => name !== 'useThing')).toEqual([
      'createThing',
    ]);
    expect(getOpenableHookNames(core, undefined, new Set(['other']))).toEqual(
      [],
    );
  });

  it('returns {} when src/ is missing (guarded with existsSync)', () => {
    const core = mkTmp('as-hd-nosrc-');
    expect(discoverHooks(core)).toEqual({});
    expect(getAllHookNames(core)).toEqual([]);
  });
});

describe('findHookDoc (real core)', () => {
  it(
    'resolves an exact hook name',
    () => {
      expect(findHookDoc(CORE, 'useMediaQuery')).toMatch(
        /useMediaQuery\.doc\.mjs$/,
      );
    },
    SLOW,
  );

  it(
    'resolves a bare (use-prefix-stripped, case-insensitive) name',
    () => {
      expect(findHookDoc(CORE, 'mediaquery')).toMatch(
        /useMediaQuery\.doc\.mjs$/,
      );
    },
    SLOW,
  );

  it(
    "never reads a component's doc as a hook",
    () => {
      // `Layer` is both a component (Layer.doc.mjs) and the bare name of
      // useLayer; `Button` is only a component.
      expect(findHookDoc(CORE, 'Layer')).toMatch(/useLayer\.doc\.mjs$/);
      expect(findHookDoc(CORE, 'layer')).toMatch(/useLayer\.doc\.mjs$/);
      expect(findHookDoc(CORE, 'Button')).toBeNull();
    },
    SLOW,
  );

  it('returns null when src/ is missing (guarded)', () => {
    const core = mkTmp('as-fhd-nosrc-');
    expect(findHookDoc(core, 'useFoo')).toBeNull();
  });
});

describe('findHookDoc refuses near-name fallbacks', () => {
  it(
    'returns null for near-names that are not real hooks',
    () => {
      const names = getAllHookNames(CORE);
      expect(names).not.toContain('useLayers');
      expect(names).toContain('useLayer');
      expect(names).not.toContain('useModal');
      expect(findHookDoc(CORE, 'useLayers')).toBeNull();
      expect(findHookDoc(CORE, 'useModal')).toBeNull();
    },
    SLOW,
  );

  it(
    'returns null for distant unknown names',
    () => {
      expect(findHookDoc(CORE, 'useZzzzzz')).toBeNull();
      expect(findHookDoc(CORE, 'zzzzzzzzzz')).toBeNull();
    },
    SLOW,
  );
});

/**
 * The set of hooks a barrel actually exports, read from the module itself
 * rather than from its text. Importing is what makes this a derivation: it sees
 * `export * from` re-exports, aliases and any other form the language allows,
 * and type-only exports have already been erased. A regex over the source can
 * only see the spellings someone thought to write a pattern for.
 * @param {string} entry absolute path to a built ESM barrel
 */
async function exportedHookNames(entry) {
  const mod = await import(pathToFileURL(entry).href);
  return new Set(Object.keys(mod).filter(name => /^use[A-Z]/.test(name)));
}

describe('core hooks barrel coverage (real core)', () => {
  // Discovery is filesystem-driven: a hook is only reachable from `astryx hook`
  // and `astryx search` if it ships a .doc.mjs. Nothing about adding a hook
  // forces one, so the index silently goes stale; seven exported hooks,
  // useAnnounce among them, were invisible until this check existed.
  //
  // Only the standalone hooks in src/hooks/ are in scope. Hooks that belong to
  // a component's API (useDialog, useToast, ...) are documented in that
  // component's directory and deliberately never enter this barrel, so their
  // absence from it is not a defect.
  it(
    'every hook exported from the barrel has a doc and is discoverable',
    async () => {
      // The built barrel, not src/hooks/index.ts: this suite runs in the `node`
      // project, which has no StyleX babel transform, so importing core's TS
      // source throws on the first stylex.defineVars it reaches. dist is present
      // because the project's globalSetup builds core before any worker forks.
      const exported = await exportedHookNames(
        path.join(CORE, 'dist', 'hooks', 'index.js'),
      );
      expect(exported.size).toBeGreaterThan(10);

      const discovered = new Set(getAllHookNames(CORE));
      const missing = [...exported]
        .filter(name => !discovered.has(name))
        .sort();
      if (missing.length) {
        throw new Error(
          `${missing.length} exported hook(s) are missing from the CLI hook index, so ` +
            `\`astryx hook <name>\` and \`astryx search\` deny they exist. Add a ` +
            `<hook>.doc.mjs next to each hook in packages/core/src/hooks/:\n  ${missing.join('\n  ')}`,
        );
      }
      expect(missing).toEqual([]);
    },
    SLOW,
  );

  it('sees hooks re-exported with `export *`, which a regex over `export {…}` misses', async () => {
    const dir = mkTmp('as-hd-star-');
    fs.writeFileSync(
      path.join(dir, 'useStarred.mjs'),
      'export function useStarred() {}\n',
    );
    fs.writeFileSync(
      path.join(dir, 'useNamed.mjs'),
      'export function useNamed() {}\n',
    );
    fs.writeFileSync(
      path.join(dir, 'index.mjs'),
      "export * from './useStarred.mjs';\nexport {useNamed} from './useNamed.mjs';\n",
    );

    expect(await exportedHookNames(path.join(dir, 'index.mjs'))).toEqual(
      new Set(['useStarred', 'useNamed']),
    );
  });
});

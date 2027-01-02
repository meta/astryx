// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for kept-tree: a stored summary is used only while every folder
 * it listed and every file it read is unchanged, a warm hit lists no folder,
 * and a summary of a tree that just changed is not stored. Summaries live in
 * the kept gathers' store, which only an installed CLI with a build id uses,
 * so the CLI's root is set to an installed-looking folder with one.
 */

import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import * as fs from 'node:fs';
import {syncBuiltinESMExports} from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import {useTestCacheHome} from '../../test-utils/test-home.mjs';

const SLOW = 30_000;

/** The time a stamp needs to settle before a summary is stored, plus margin. */
const SETTLE_WAIT_MS = 2200;

const {TEMP_ROOT} = await vi.hoisted(async () => {
  const nodeFs = await import('node:fs');
  const nodeOs = await import('node:os');
  const nodePath = await import('node:path');
  return {
    TEMP_ROOT: nodeFs.mkdtempSync(
      nodePath.join(nodeOs.tmpdir(), 'astryx-kept-tree-test-'),
    ),
  };
});

/** An installed-looking CLI root, so the store keeps entries. */
const FAKE_CLI_ROOT = path.join(
  TEMP_ROOT,
  'node_modules',
  '@astryxdesign',
  'cli',
);

vi.mock('./paths.mjs', async importOriginal => ({
  .../** @type {object} */ (await importOriginal()),
  CLI_ROOT: path.join(TEMP_ROOT, 'node_modules', '@astryxdesign', 'cli'),
}));

/** @type {typeof import('./kept-tree.mjs').keptTreeSummary} */
let keptTreeSummary;
/** The kept store, in a home of the test file's own. */
const STORE = useTestCacheHome(TEMP_ROOT);

beforeAll(async () => {
  fs.mkdirSync(path.join(FAKE_CLI_ROOT, 'clients', 'cli'), {recursive: true});
  fs.writeFileSync(
    path.join(FAKE_CLI_ROOT, 'clients', 'cli', 'build-id.generated.json'),
    JSON.stringify({id: 'kept-tree-test'}),
  );
  // The kept gathers' store: used only once it exists, closed to others.
  fs.mkdirSync(STORE, {recursive: true, mode: 0o700});
  fs.chmodSync(path.dirname(STORE), 0o700);
  ({keptTreeSummary} = await import('./kept-tree.mjs'));
});

afterAll(() => {
  fs.rmSync(TEMP_ROOT, {recursive: true, force: true});
});

/** @returns {string[]} the summaries in the store */
const storedSummaries = () =>
  fs
    .readdirSync(STORE)
    .filter(name => name.startsWith('gather-') && name.endsWith('.json'))
    .filter(
      name =>
        JSON.parse(fs.readFileSync(path.join(STORE, name), 'utf8')).summary,
    );

/** @param {number} ms */
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Run `fn` and count the folders under `root` it lists. The count comes from
 * the module's own `readdirSync`, so it counts every folder a tree walk reads.
 * @template T
 * @param {string} root
 * @param {() => T} fn
 * @returns {{value: T, listed: number}}
 */
function countListings(root, fn) {
  const original = fs.default.readdirSync;
  let listed = 0;
  fs.default.readdirSync = /** @type {typeof original} */ (
    (/** @type {any} */ dir, /** @type {any} */ options) => {
      const at = String(dir);
      if (at === root || at.startsWith(root + path.sep)) listed++;
      return original(dir, options);
    }
  );
  syncBuiltinESMExports();
  try {
    return {value: fn(), listed};
  } finally {
    fs.default.readdirSync = original;
    syncBuiltinESMExports();
  }
}

// The CLI keeps nothing on a system with no user ids (Windows), where it cannot
// check who owns its cache folder, so a case that reads a kept value back cannot
// run there.
const keepsNoCache = process.getuid == null;

describe('keptTreeSummary', () => {
  it(
    'reuses a summary until a folder or a read file changes',
    async ({skip}) => {
      skip(keepsNoCache);
      const root = path.join(TEMP_ROOT, 'tree');
      fs.mkdirSync(path.join(root, 'a', 'b'), {recursive: true});
      fs.writeFileSync(path.join(root, 'a', 'one.doc.mjs'), 'Alpha');
      fs.writeFileSync(path.join(root, 'a', 'b', 'two.txt'), 'Beta');
      let made = 0;
      const summary = () =>
        keptTreeSummary({kind: 'test', roots: [root], code: []}, trees => {
          made++;
          const names = [];
          for (const {rel, entries} of trees[0].folders) {
            for (const {name, isDir} of entries) {
              if (isDir) continue;
              names.push(name);
              if (name.endsWith('.doc.mjs')) {
                names.push(trees[0].readText(path.join(rel, name)));
              }
            }
          }
          return names.sort();
        });

      // A tree that just changed is summarized each time.
      expect(summary()).toEqual(['Alpha', 'one.doc.mjs', 'two.txt']);
      expect(summary()).toEqual(['Alpha', 'one.doc.mjs', 'two.txt']);
      expect(made).toBe(2);

      await sleep(SETTLE_WAIT_MS);
      summary();
      expect(made).toBe(3);
      expect(summary()).toEqual(['Alpha', 'one.doc.mjs', 'two.txt']);
      expect(made).toBe(3);

      // A file the summary did not read can change without a new summary,
      // in place or by a save that renames a new copy over it.
      fs.writeFileSync(path.join(root, 'a', 'b', 'two.txt'), 'Gamma');
      summary();
      expect(made).toBe(3);
      fs.writeFileSync(path.join(root, 'a', 'b', 'two.txt.tmp'), 'Epsilon');
      fs.renameSync(
        path.join(root, 'a', 'b', 'two.txt.tmp'),
        path.join(root, 'a', 'b', 'two.txt'),
      );
      summary();
      expect(made).toBe(3);

      // A new file in a nested folder is seen. A folder's listing holds no
      // time, so the new summary is kept at once.
      fs.writeFileSync(path.join(root, 'a', 'b', 'three.txt'), '');
      expect(summary()).toEqual([
        'Alpha',
        'one.doc.mjs',
        'three.txt',
        'two.txt',
      ]);
      expect(made).toBe(4);
      summary();
      expect(made).toBe(4);

      // So is an edit to a file the summary read, kept once it settles.
      fs.writeFileSync(path.join(root, 'a', 'one.doc.mjs'), 'Delta');
      expect(summary()).toContain('Delta');
      expect(made).toBe(5);

      await sleep(SETTLE_WAIT_MS);
      summary();
      expect(made).toBe(6);
      summary();
      expect(made).toBe(6);

      // And a removed file, nested or read.
      fs.rmSync(path.join(root, 'a', 'b', 'three.txt'));
      expect(summary()).toEqual(['Delta', 'one.doc.mjs', 'two.txt']);
      expect(made).toBe(7);
      fs.rmSync(path.join(root, 'a', 'one.doc.mjs'));
      expect(summary()).toEqual(['two.txt']);
      expect(made).toBe(8);
    },
    SLOW,
  );

  it(
    'answers a warm hit from the stored summary without a walk, and walks again when a name is added, renamed or removed',
    async ({skip}) => {
      skip(keepsNoCache);
      const root = path.join(TEMP_ROOT, 'warm');
      fs.mkdirSync(path.join(root, 'inner'), {recursive: true});
      fs.writeFileSync(path.join(root, 'Alpha.doc.mjs'), '');
      fs.writeFileSync(path.join(root, 'inner', 'Beta.doc.mjs'), '');
      let made = 0;
      const names = () =>
        countListings(root, () =>
          keptTreeSummary(
            {kind: 'test-warm', roots: [root], code: []},
            trees => {
              made++;
              return trees[0].folders
                .flatMap(({entries}) => entries)
                .filter(entry => !entry.isDir)
                .map(entry => entry.name)
                .sort();
            },
          ),
        );
      /** @param {string[]} expected */
      const expectWalk = expected => {
        const before = made;
        const {value, listed} = names();
        expect(value).toEqual(expected);
        expect(listed).toBe(2);
        expect(made).toBe(before + 1);
      };
      /** @param {string[]} expected */
      const expectWarmHit = expected => {
        const before = made;
        const {value, listed} = names();
        expect(value).toEqual(expected);
        expect(listed).toBe(0);
        expect(made).toBe(before);
      };

      await sleep(SETTLE_WAIT_MS);
      const storedBefore = storedSummaries().length;
      expectWalk(['Alpha.doc.mjs', 'Beta.doc.mjs']);
      expect(storedSummaries().length).toBe(storedBefore + 1);
      expectWarmHit(['Alpha.doc.mjs', 'Beta.doc.mjs']);
      expectWarmHit(['Alpha.doc.mjs', 'Beta.doc.mjs']);

      // A new name walks again, and the new listing is kept at once.
      fs.writeFileSync(path.join(root, 'inner', 'Gamma.doc.mjs'), '');
      expectWalk(['Alpha.doc.mjs', 'Beta.doc.mjs', 'Gamma.doc.mjs']);
      expectWarmHit(['Alpha.doc.mjs', 'Beta.doc.mjs', 'Gamma.doc.mjs']);

      // A save that renames a new copy over a file keeps every name.
      fs.writeFileSync(path.join(root, 'inner', 'Beta.doc.mjs.tmp'), 'x');
      fs.renameSync(
        path.join(root, 'inner', 'Beta.doc.mjs.tmp'),
        path.join(root, 'inner', 'Beta.doc.mjs'),
      );
      expectWarmHit(['Alpha.doc.mjs', 'Beta.doc.mjs', 'Gamma.doc.mjs']);

      fs.renameSync(
        path.join(root, 'inner', 'Beta.doc.mjs'),
        path.join(root, 'inner', 'Delta.doc.mjs'),
      );
      expectWalk(['Alpha.doc.mjs', 'Delta.doc.mjs', 'Gamma.doc.mjs']);
      expectWarmHit(['Alpha.doc.mjs', 'Delta.doc.mjs', 'Gamma.doc.mjs']);

      fs.unlinkSync(path.join(root, 'Alpha.doc.mjs'));
      expectWalk(['Delta.doc.mjs', 'Gamma.doc.mjs']);
      expectWarmHit(['Delta.doc.mjs', 'Gamma.doc.mjs']);

      // A name whose type changes walks again.
      fs.unlinkSync(path.join(root, 'inner', 'Gamma.doc.mjs'));
      fs.mkdirSync(path.join(root, 'inner', 'Gamma.doc.mjs'));
      const before = made;
      const {value} = names();
      expect(value).toEqual(['Delta.doc.mjs']);
      expect(made).toBe(before + 1);
    },
    SLOW,
  );

  it(
    'with recorded reads, makes a summary again when a file it read outside the tree, or reused after a stat, changes',
    async ({skip}) => {
      skip(keepsNoCache);
      const root = path.join(TEMP_ROOT, 'recorded');
      const outside = path.join(TEMP_ROOT, 'recorded-outside');
      fs.mkdirSync(root, {recursive: true});
      fs.mkdirSync(outside, {recursive: true});
      const read = path.join(outside, 'read.txt');
      const reused = path.join(outside, 'reused.txt');
      fs.writeFileSync(read, 'one');
      fs.writeFileSync(reused, 'two');
      // A cache that reuses a text while the file's stat is unchanged, as
      // discovery's caches do: a reuse reads no content.
      /** @type {Map<string, {at: number, text: string}>} */
      const texts = new Map();
      /** @param {string} file */
      const cachedText = file => {
        const at = fs.statSync(file).mtimeMs;
        const hit = texts.get(file);
        if (hit?.at === at) return hit.text;
        const text = fs.readFileSync(file, 'utf8');
        texts.set(file, {at, text});
        return text;
      };
      cachedText(reused);
      let made = 0;
      const summary = () =>
        keptTreeSummary(
          {kind: 'test-recorded', roots: [root], code: [], recorded: true},
          () => {
            made++;
            return [fs.readFileSync(read, 'utf8'), cachedText(reused)];
          },
        );

      await sleep(SETTLE_WAIT_MS);
      expect(summary()).toEqual(['one', 'two']);
      expect(summary()).toEqual(['one', 'two']);
      expect(made).toBe(1);

      fs.writeFileSync(read, 'three');
      expect(summary()).toEqual(['three', 'two']);
      expect(made).toBe(2);
      await sleep(SETTLE_WAIT_MS);
      summary();
      expect(made).toBe(3);
      summary();
      expect(made).toBe(3);

      fs.writeFileSync(reused, 'four');
      expect(summary()).toEqual(['three', 'four']);
      expect(made).toBe(4);
    },
    SLOW,
  );

  it.skipIf(process.getuid?.() === 0)(
    'walks again when a folder it could not read becomes readable, and back',
    async () => {
      const root = path.join(TEMP_ROOT, 'permissions');
      const locked = path.join(root, 'locked');
      fs.mkdirSync(locked, {recursive: true});
      fs.writeFileSync(path.join(locked, 'Inner.doc.mjs'), '');
      fs.chmodSync(locked, 0o000);
      let made = 0;
      const names = () =>
        keptTreeSummary(
          {kind: 'test-permissions', roots: [root], code: []},
          trees => {
            made++;
            return trees[0].folders
              .flatMap(({entries}) => entries)
              .map(entry => entry.name)
              .sort();
          },
        );
      try {
        await sleep(SETTLE_WAIT_MS);
        expect(names()).toEqual(['locked']);
        expect(names()).toEqual(['locked']);
        expect(made).toBe(1);
        fs.chmodSync(locked, 0o755);
        expect(names()).toEqual(['Inner.doc.mjs', 'locked']);
        expect(made).toBe(2);
        fs.chmodSync(locked, 0o000);
        expect(names()).toEqual(['locked']);
        expect(made).toBe(3);
      } finally {
        fs.chmodSync(locked, 0o755);
      }
    },
    SLOW,
  );

  it(
    'walks again when the link a root goes through is re-pointed between two folders that list the same names',
    async () => {
      const base = path.join(TEMP_ROOT, 'versions');
      for (const version of ['1.0.0', '1.0.1']) {
        fs.mkdirSync(path.join(base, version), {recursive: true});
        fs.writeFileSync(path.join(base, version, 'Same.doc.mjs'), 'same');
      }
      const link = path.join(base, 'current');
      fs.symlinkSync(path.join(base, '1.0.0'), link);
      let made = 0;
      // A value that names where the root resolves.
      const where = () =>
        keptTreeSummary(
          {kind: 'test-relink', roots: [link], code: []},
          trees => {
            made++;
            return fs.realpathSync(trees[0].root);
          },
        );
      await sleep(SETTLE_WAIT_MS);
      expect(where()).toBe(fs.realpathSync(path.join(base, '1.0.0')));
      expect(where()).toBe(fs.realpathSync(path.join(base, '1.0.0')));
      expect(made).toBe(1);
      fs.rmSync(link);
      fs.symlinkSync(path.join(base, '1.0.1'), link);
      expect(where()).toBe(fs.realpathSync(path.join(base, '1.0.1')));
      expect(made).toBe(2);
    },
    SLOW,
  );

  it(
    'walks again when a link inside the tree is re-pointed to a folder that lists the same names',
    async () => {
      const root = path.join(TEMP_ROOT, 'inner-link');
      const versions = path.join(TEMP_ROOT, 'inner-link-versions');
      for (const version of ['1.0.0', '1.0.1']) {
        fs.mkdirSync(path.join(versions, version), {recursive: true});
        fs.writeFileSync(path.join(versions, version, 'Same.doc.mjs'), 'same');
      }
      fs.mkdirSync(root, {recursive: true});
      const link = path.join(root, 'current');
      fs.symlinkSync(path.join(versions, '1.0.0'), link);
      let made = 0;
      // A value that names where the link inside the tree resolves.
      const where = () =>
        keptTreeSummary(
          {kind: 'test-inner-link', roots: [root], code: []},
          () => {
            made++;
            return fs.realpathSync(link);
          },
        );
      await sleep(SETTLE_WAIT_MS);
      expect(where()).toBe(fs.realpathSync(path.join(versions, '1.0.0')));
      expect(where()).toBe(fs.realpathSync(path.join(versions, '1.0.0')));
      expect(made).toBe(1);
      fs.rmSync(link);
      fs.symlinkSync(path.join(versions, '1.0.1'), link);
      expect(where()).toBe(fs.realpathSync(path.join(versions, '1.0.1')));
      expect(made).toBe(2);
    },
    SLOW,
  );

  it('keeps one summary per key', async () => {
    const root = path.join(TEMP_ROOT, 'keyed');
    fs.mkdirSync(root, {recursive: true});
    await sleep(SETTLE_WAIT_MS);
    /** @param {string} key */
    const summary = key =>
      keptTreeSummary(
        {kind: 'test-keyed', roots: [root], code: [], key: [key]},
        () => key,
      );
    expect(summary('a')).toBe('a');
    expect(summary('b')).toBe('b');
    expect(summary('a')).toBe('a');
  });

  it('summarizes a missing root as an empty tree', () => {
    const root = path.join(TEMP_ROOT, 'missing');
    const folders = keptTreeSummary(
      {kind: 'test-missing', roots: [root], code: []},
      trees => trees[0].folders,
    );
    expect(folders).toEqual([{rel: '', entries: []}]);
  });
});

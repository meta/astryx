// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The accepted cache warning: with the DOCSITE_ICON_SET loaders, the
 * build log drops only Webpack's warning that its cache cannot follow the
 * import-url module's `import(url)`. A build-dependency warning for any other
 * file still shows.
 *
 * @input Next's Webpack, a filesystem cache whose build dependencies are the
 *   import-url module and another file with a dynamic import
 * @output Regression coverage for the cache warning plugin
 * @position Build-time docsite tooling verification
 * Run: pnpm -F @astryxdesign/docsite test
 */

import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterEach, beforeEach, expect, it} from 'vitest';
import {
  IMPORT_URL_MODULE,
  IconPreviewCacheWarning,
  isAcceptedCacheWarning,
} from '../../scripts/icon-preview-cache-warning.mjs';

const require = createRequire(import.meta.url);

let tmp: string;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'docsite-cache-warning-'));
});
afterEach(() => {
  fs.rmSync(tmp, {recursive: true, force: true});
});

/** The warnings a cached compile logs, with or without the plugin. */
async function cacheWarnings(withPlugin: boolean): Promise<string[]> {
  const webpack = require('next/dist/compiled/webpack/bundle5')().webpack;
  const other = path.join(tmp, 'other-loader.mjs');
  fs.writeFileSync(
    other,
    'export function load(file) {\n  return import(file);\n}\n',
  );
  const entry = path.join(tmp, 'entry.js');
  fs.writeFileSync(entry, 'export default 1;\n');
  const warnings: string[] = [];
  const capture = (...args: unknown[]) => warnings.push(args.join(' '));
  const compiler = webpack({
    mode: 'development',
    context: tmp,
    entry,
    output: {path: path.join(tmp, 'out')},
    cache: {
      type: 'filesystem',
      // A fresh cache: a stored one skips the build-dependency parse.
      cacheDirectory: path.join(
        tmp,
        withPlugin ? 'cache-with' : 'cache-without',
      ),
      buildDependencies: {loaders: [IMPORT_URL_MODULE, other]},
    },
    infrastructureLogging: {
      level: 'warn',
      console: {...console, warn: capture, error: capture},
    },
    plugins: withPlugin ? [new IconPreviewCacheWarning()] : [],
  });
  await new Promise<void>((resolve, reject) =>
    compiler.run((error: Error | null) => (error ? reject(error) : resolve())),
  );
  await new Promise<void>(resolve => compiler.close(() => resolve()));
  return warnings.filter(each => each.includes('for build dependencies'));
}

it('drops the import-url warning and keeps a warning for any other file', async () => {
  const without = await cacheWarnings(false);
  // Without the plugin, Webpack warns about both files.
  expect(without.some(each => each.includes(IMPORT_URL_MODULE))).toBe(true);
  expect(without.some(each => each.includes('other-loader.mjs'))).toBe(true);

  const kept = await cacheWarnings(true);
  expect(kept.some(each => each.includes(IMPORT_URL_MODULE))).toBe(false);
  expect(kept.some(each => each.includes('other-loader.mjs'))).toBe(true);
}, 60_000);

it('accepts only a warn that names the import-url module and its import(url)', () => {
  const message = `Parsing of ${IMPORT_URL_MODULE} for build dependencies failed at 'import(url)'.`;
  expect(isAcceptedCacheWarning('warn', [message])).toBe(true);
  expect(isAcceptedCacheWarning('info', [message])).toBe(false);
  expect(
    isAcceptedCacheWarning('warn', [
      "Parsing of /repo/other.mjs for build dependencies failed at 'import(url)'.",
    ]),
  ).toBe(false);
  expect(
    isAcceptedCacheWarning('warn', [
      `Parsing of ${IMPORT_URL_MODULE} for build dependencies failed at 'import(file)'.`,
    ]),
  ).toBe(false);
});

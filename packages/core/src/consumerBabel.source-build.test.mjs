// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file consumerBabel.source-build.test.mjs
 * @input Uses Babel, Next's Babel preset in an app config file, the StyleX
 *   plugin, and every Core source file the package publishes
 * @output Verifies each published Core source file that StyleX reads compiles
 *   when an app's own Babel config runs on Core source
 * @position Release gate for source builds that keep the app's Babel config
 *
 * An app can pass Core source to `@stylexjs/postcss-plugin` with
 * `babelrc: false` but without `configFile: false`. Babel then also loads the
 * app's `babel.config.js`, here `next/babel` with no browserslist. That preset
 * lowers arrow functions and computed keys before StyleX reads
 * `stylex.create`, and StyleX cannot evaluate the lowered code.
 */

import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import stylexBabelPlugin from '@stylexjs/babel-plugin';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import stylexResolution from '../../../scripts/stylex-module-resolution.cjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_ROOT = path.resolve(__dirname, '..');
// Core declares the preset, so it resolves from here, not from the folder
// the tests run in.
const require = createRequire(import.meta.url);

// The source files the package's `files` list leaves out of the tarball.
const UNPUBLISHED =
  /(?:\.test\.|\.spec\.|\.bench\.|\/__tests__\/|\/__mocks__\/)/;

const stylexPlugin = [
  stylexBabelPlugin,
  {
    dev: false,
    runtimeInjection: false,
    genConditionalClasses: true,
    treeshakeCompensation: true,
    unstable_moduleResolution: stylexResolution.stylexModuleResolution,
  },
];

/** @type {string} */
let appDir;

beforeAll(async () => {
  appDir = await fs.mkdtemp(path.join(os.tmpdir(), 'astryx-consumer-babel-'));
  await fs.writeFile(
    path.join(appDir, 'babel.config.js'),
    `module.exports = {presets: [${JSON.stringify(require.resolve('next/babel'))}]};\n`,
  );
});

afterAll(async () => {
  await fs.rm(appDir, {recursive: true, force: true});
});

/**
 * The files an app's `node_modules/@astryxdesign/core/**\/*.{ts,tsx}` include
 * matches and the plugin compiles: it skips declaration files and files that
 * do not name StyleX.
 */
async function consumerCompiledSources() {
  const files = [];
  for await (const entry of fs.glob('src/**/*.{ts,tsx}', {cwd: CORE_ROOT})) {
    const file = entry.split(path.sep).join('/');
    if (file.endsWith('.d.ts') || UNPUBLISHED.test(`/${file}`)) continue;
    const source = await fs.readFile(path.join(CORE_ROOT, file), 'utf8');
    if (source.includes('stylex')) files.push({file, source});
  }
  return files.sort((a, b) => a.file.localeCompare(b.file));
}

/** Compiles one file with the options the plugin gives Babel. */
function consumerCompile({file, source}) {
  const filename = path.join(CORE_ROOT, file);
  return transformAsync(source, {
    filename,
    caller: {name: '@stylexjs/postcss-plugin', platform: 'web', isDev: false},
    cwd: appDir,
    babelrc: false,
    plugins: [stylexPlugin],
  });
}

describe('Core source under an app Babel config', () => {
  it('compiles every published file that StyleX reads', async () => {
    const sources = await consumerCompiledSources();
    expect(sources.length).toBeGreaterThan(100);
    const failures = [];
    for (const entry of sources) {
      try {
        await consumerCompile(entry);
      } catch (error) {
        // Babel starts the message with the absolute file name.
        const message = String(error?.message ?? error)
          .replace(`${path.join(CORE_ROOT, entry.file)}: `, '')
          .split('\n')[0];
        failures.push(`${entry.file}: ${message}`);
      }
    }
    expect(failures).toEqual([]);
  }, 300_000);
});

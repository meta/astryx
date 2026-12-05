// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHitArea.consumer-babel.source-build.test.mjs
 * @input Uses Babel, Next's Babel preset in an app config file, the StyleX
 *   plugin, and the touchHitArea.stylex.ts source
 * @output Verifies the touch hit band compiles when an app's own Babel config
 *   runs on Core source, and gives the same CSS as the package's own compile
 * @position Regression test for touchHitArea source-build compatibility
 *
 * An app can pass Core source to `@stylexjs/postcss-plugin` with
 * `babelrc: false` but without `configFile: false`. Babel then also loads the
 * app's `babel.config.js`, here `next/babel`. That preset turns a computed key
 * in an object outside `stylex.create` into a helper call, and StyleX fails
 * with "Referenced constant is not defined".
 */

import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import stylexBabelPlugin from '@stylexjs/babel-plugin';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import stylexResolution from '../../../../scripts/stylex-module-resolution.cjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.join(__dirname, 'touchHitArea.stylex.ts');
// Core declares the presets, so they resolve from here, not from the folder
// the tests run in.
const require = createRequire(import.meta.url);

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
 * Compiles the source with the options `@stylexjs/postcss-plugin` gives Babel,
 * run from an app whose root `babel.config.js` uses `next/babel`.
 */
async function consumerCss() {
  const result = await transformAsync(await fs.readFile(SOURCE, 'utf8'), {
    filename: SOURCE,
    caller: {name: '@stylexjs/postcss-plugin', platform: 'web', isDev: false},
    cwd: appDir,
    babelrc: false,
    plugins: [stylexPlugin],
  });
  return stylexBabelPlugin.processStylexRules(
    result?.metadata?.stylex ?? [],
    false,
  );
}

/** Compiles the source the way the package stylesheet does. */
async function packageCss() {
  const result = await transformAsync(await fs.readFile(SOURCE, 'utf8'), {
    babelrc: false,
    configFile: false,
    filename: SOURCE,
    presets: [
      [
        require.resolve('@babel/preset-typescript'),
        {isTSX: true, allExtensions: true},
      ],
      [require.resolve('@babel/preset-react'), {runtime: 'automatic'}],
    ],
    plugins: [stylexPlugin],
  });
  return stylexBabelPlugin.processStylexRules(
    result?.metadata?.stylex ?? [],
    false,
  );
}

describe('touchHitArea under an app Babel config', () => {
  it('compiles to the same CSS as the package compile', async () => {
    const css = await consumerCss();
    expect(css).toMatch(
      /@media \(pointer: coarse\)\{[^}]*::after\{content:""\}/,
    );
    expect(css).toMatch(
      /@media \(pointer: coarse\)\{[^}]*\{isolation:isolate\}/,
    );
    expect(css).toMatch(/:nth-last-child\(1 of :not\(\[popover\]\)/);
    expect(css).toBe(await packageCss());
  });
});

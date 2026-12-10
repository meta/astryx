// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Core's lowered-scheme list against the first-party themes.
 * @input loweredSchemeCoreTokens.json, generate-lowered-scheme-tokens.mjs, and
 *   real themeBuild output for each published theme package
 * @output The list is current, and no first-party theme build declares a
 *   token the list holds, so Core never replaces a theme's own value
 * @position Guard for architecture:theme-compilation INV23; the node
 *   project's global setup supplies the compiled core package
 */

import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {loweredSchemeCoreTokens} from '../../../../../scripts/generate-lowered-scheme-tokens.mjs';
import {themeBuild} from './build.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../../..');
const THEMES_DIR = path.join(REPO_ROOT, 'packages/themes');
const {loweredSchemeCoreTokens: readList} = createRequire(import.meta.url)(
  '../../../../build/src/source-stylesheet.js',
);
const LIST = readList(path.join(REPO_ROOT, 'packages/core/src')).map(
  ({name}) => name,
);

const THEMES = fs
  .readdirSync(THEMES_DIR)
  .filter(name => {
    const manifest = path.join(THEMES_DIR, name, 'package.json');
    return (
      fs.existsSync(manifest) &&
      JSON.parse(fs.readFileSync(manifest, 'utf8')).private !== true
    );
  })
  .sort();

/** @type {string[]} */
const tmpDirs = [];
/** @type {Map<string, string>} */
const built = new Map();

beforeAll(async () => {
  for (const name of THEMES) {
    const packageDir = path.join(THEMES_DIR, name);
    const entry = fs
      .readdirSync(path.join(packageDir, 'src'))
      .find(file => /^[a-z0-9]+Theme\.ts$/.test(file));
    const tmpDir = fs.mkdtempSync(path.join(packageDir, '.tmp-lowered-list-'));
    tmpDirs.push(tmpDir);
    const out = path.join(tmpDir, 'theme.css');
    await themeBuild(path.join('src', entry), {out}, {cwd: packageDir});
    built.set(name, fs.readFileSync(out, 'utf8'));
  }
}, 240_000);

afterAll(() => {
  for (const tmpDir of tmpDirs) {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  }
});

describe('Core’s lowered-scheme list', () => {
  it('is the list the generator computes now', () => {
    expect(LIST).toEqual(loweredSchemeCoreTokens().map(([name]) => name));
  });

  it.each(THEMES)('holds no token the %s theme build declares', name => {
    const declared = new Set(
      [...built.get(name).matchAll(/(--[\w-]+)\s*:/g)].map(match => match[1]),
    );
    expect(LIST.filter(token => declared.has(token))).toEqual([]);
  });
});

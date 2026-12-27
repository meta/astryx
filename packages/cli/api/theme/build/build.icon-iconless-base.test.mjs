// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A theme with its own icons over a package base with or without any.
 * @input Real themeBuild calls over a package theme in node_modules.
 * @output The built module imports the package base only for icons it has.
 * @position Regression for a built module that carried a whole base theme to
 *   read an `icons` field the base does not have.
 */

import {afterEach, beforeEach, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {themeBuild} from './build.mjs';
import {
  makeLinkedFixture,
  removeLinkedFixture,
} from '../../../test-utils/linked-fixture.mjs';

/** @type {string} */
let tmpDir;

/** @param {string} file @param {string} source */
function write(file, source) {
  const target = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.writeFileSync(target, source);
}

/** @param {string} fields */
function writePackageBase(fields) {
  write(
    'node_modules/@fixture/base/package.json',
    JSON.stringify({
      name: '@fixture/base',
      type: 'module',
      exports: './index.mjs',
    }),
  );
  write(
    'node_modules/@fixture/base/index.mjs',
    `import {defineTheme} from '@astryxdesign/core/theme';
export const baseTheme = defineTheme({name: 'package-base', tokens: {}, ${fields}});
`,
  );
}

async function build() {
  await themeBuild('child.mjs', {out: 'child.css'}, {cwd: tmpDir});
  return fs.readFileSync(path.join(tmpDir, 'child.js'), 'utf8');
}

beforeEach(() => {
  tmpDir = makeLinkedFixture('astryx-iconless-base-', [
    '@astryxdesign',
    'react',
  ]);
  write('icons.mjs', `export const childIcons = {close: 'child-close'};\n`);
});

afterEach(() => removeLinkedFixture(tmpDir));

it.each([
  ['named', `import {baseTheme} from '@fixture/base';`, 'baseTheme'],
  ['namespace', `import * as base from '@fixture/base';`, 'base.baseTheme'],
])(
  'does not import a package base without icons (%s import)',
  async (_, statement, base) => {
    writePackageBase('');
    write(
      'child.mjs',
      `import {defineTheme} from '@astryxdesign/core/theme';
${statement}
import {childIcons} from './icons.mjs';
export const childTheme = defineTheme({name: 'child', extends: ${base}, tokens: {}, icons: childIcons});
`,
    );
    const js = await build();
    expect(js).not.toMatch(/^import .*@fixture\/base/mu);
    expect(js).toContain('export { themeIcons };');
    expect(js).toContain('icons: themeIcons');
  },
);

it('does not import a package base without icons under a local base', async () => {
  writePackageBase('');
  write(
    'middle.mjs',
    `import {defineTheme} from '@astryxdesign/core/theme';
import {baseTheme} from '@fixture/base';
export const middleTheme = defineTheme({name: 'middle', extends: baseTheme, tokens: {}});
`,
  );
  write(
    'child.mjs',
    `import {defineTheme} from '@astryxdesign/core/theme';
import {middleTheme} from './middle.mjs';
import {childIcons} from './icons.mjs';
export const childTheme = defineTheme({name: 'child', extends: middleTheme, tokens: {}, icons: childIcons});
`,
  );
  expect(await build()).not.toMatch(/^import .*@fixture\/base/mu);
});

it('keeps the import of a package base that has icons', async () => {
  writePackageBase(`icons: {check: 'base-check'}`);
  write(
    'child.mjs',
    `import {defineTheme} from '@astryxdesign/core/theme';
import {baseTheme} from '@fixture/base';
import {childIcons} from './icons.mjs';
export const childTheme = defineTheme({name: 'child', extends: baseTheme, tokens: {}, icons: childIcons});
`,
  );
  const js = await build();
  expect(js).toMatch(/^import .*@fixture\/base/mu);
  expect(js).toContain('{...baseTheme["icons"], ...childIcons}');
});

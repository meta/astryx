// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Regression coverage for `indicators` in a single theme's build.
 * @input Real themeBuild calls on themes that set, inherit or wrap indicators.
 * @output Checks the generated module in Node's native loader, and the warning
 *   for indicators the build cannot import.
 * @position Direct API regression suite; build.family.test.mjs covers families.
 */

import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {execFileSync} from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {themeBuild} from './build.mjs';
import {
  makeLinkedFixture,
  removeLinkedFixture,
} from '../../../test-utils/linked-fixture.mjs';

let tmpDir;
beforeEach(() => {
  tmpDir = makeLinkedFixture('astryx-indicators-', ['@astryxdesign', 'react']);
});
afterEach(() => {
  removeLinkedFixture(tmpDir);
});

function write(file, source) {
  const dest = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(dest), {recursive: true});
  fs.writeFileSync(dest, source);
}

/** A module of named components, each of which renders its own label. */
function writeComponents(file, labels) {
  write(
    file,
    Object.entries(labels)
      .map(([name, label]) => `export const ${name} = () => '${label}';\n`)
      .join(''),
  );
}

function writeTheme(file, body) {
  write(
    file,
    `import {defineTheme} from '@astryxdesign/core/theme';\n${body}\n`,
  );
}

const build = (file, options = {}) => themeBuild(file, options, {cwd: tmpDir});

/** What each of the built theme's indicators renders, in plain Node. */
function indicatorsOf(name, dir = '.') {
  const output = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '--eval',
      `const {${name}Theme: theme} = await import('./${dir}/${name}.js');
const rendered = Object.entries(theme.indicators ?? {}).map(([key, Part]) => [key, Part()]);
console.log(JSON.stringify(Object.fromEntries(rendered)));`,
    ],
    {cwd: tmpDir, encoding: 'utf8'},
  );
  return JSON.parse(output);
}

describe('theme build indicators', () => {
  it('keeps an imported registry', async () => {
    write(
      'indicators.js',
      `export const zzIndicators = {check: () => 'zz-check'};\n`,
    );
    writeTheme(
      'zz.ts',
      `import {zzIndicators} from './indicators.js';
export const zzTheme = defineTheme({name: 'zz', tokens: {}, indicators: zzIndicators});`,
    );
    const {warnings} = (await build('zz.ts')).data ?? {};
    expect(warnings ?? []).toEqual([]);
    expect(indicatorsOf('zz')).toEqual({check: 'zz-check'});
  });

  it('compiles a TypeScript registry beside the output', async () => {
    write(
      'indicators.tsx',
      `export const zzIndicators = {check: (): string => 'tsx-check'};\n`,
    );
    writeTheme(
      'zz.ts',
      `import {zzIndicators} from './indicators';
export const zzTheme = defineTheme({name: 'zz', tokens: {}, indicators: zzIndicators});`,
    );
    await build('zz.ts');
    expect(indicatorsOf('zz')).toEqual({check: 'tsx-check'});
  });

  describe('built into another folder', () => {
    /** @param {string} file */
    const buildInto = async file => {
      write(file, `export const zzIndicators = {check: () => 'zz-check'};\n`);
      writeTheme(
        'src/zz.ts',
        `import {zzIndicators} from './indicators${path.extname(file) === '.js' ? '.js' : ''}';
export const zzTheme = defineTheme({name: 'zz', tokens: {}, indicators: zzIndicators});`,
      );
      return (await build('src/zz.ts', {out: 'dist/zz.css'})).data.warnings;
    };

    it('leaves out ones in a JavaScript module that is not there, so the module loads', async () => {
      const warnings = (await buildInto('src/indicators.js')).join('\n');
      expect(warnings).toMatch(/leaves out the theme's indicators/);
      expect(warnings).toContain("imports './indicators.js'");
      expect(indicatorsOf('zz', 'dist')).toEqual({});
    });

    it('keeps ones in a JavaScript module that is there too', async () => {
      write(
        'dist/indicators.js',
        `export const zzIndicators = {check: () => 'dist-check'};\n`,
      );
      expect(await buildInto('src/indicators.js')).toEqual([]);
      expect(indicatorsOf('zz', 'dist')).toEqual({check: 'dist-check'});
    });

    it('keeps ones it compiles', async () => {
      expect(await buildInto('src/indicators.tsx')).toEqual([]);
      expect(indicatorsOf('zz', 'dist')).toEqual({check: 'zz-check'});
    });
  });

  it('keeps an inline object of imported components', async () => {
    writeComponents('parts.js', {check: 'part-check', Round: 'part-radio'});
    writeTheme(
      'zz.ts',
      `import {check, Round} from './parts.js';
export const zzTheme = defineTheme({name: 'zz', tokens: {}, indicators: {check, radio: Round}});`,
    );
    await build('zz.ts');
    expect(indicatorsOf('zz')).toEqual({
      check: 'part-check',
      radio: 'part-radio',
    });
  });

  it('spreads its own entries over a local base, whatever the imports are named', async () => {
    write(
      'base-indicators.js',
      `export const registry = {check: () => 'base-check', radio: () => 'base-radio'};\n`,
    );
    write('icons.js', `export const registry = {close: 'own-close'};\n`);
    writeComponents('parts.js', {Check: 'own-check'});
    writeTheme(
      'base.ts',
      `import {registry} from './base-indicators.js';
export const baseTheme = defineTheme({name: 'base', tokens: {}, indicators: registry});`,
    );
    writeTheme(
      'child.ts',
      `import {baseTheme} from './base';
import {registry} from './icons.js';
import {Check} from './parts.js';
export const childTheme = defineTheme({name: 'child', extends: baseTheme, icons: registry, indicators: {check: Check}});`,
    );
    await build('child.ts');
    expect(indicatorsOf('child')).toEqual({
      check: 'own-check',
      radio: 'base-radio',
    });
  });

  it('keeps the ones a package base gives', async () => {
    write(
      'node_modules/pkg-base/package.json',
      '{"name": "pkg-base", "type": "module", "exports": "./index.js"}',
    );
    write(
      'node_modules/pkg-base/index.js',
      `import {defineTheme} from '@astryxdesign/core/theme';
export const baseTheme = defineTheme({name: 'base', tokens: {}, indicators: {check: () => 'pkg-check'}});`,
    );
    writeTheme(
      'child.ts',
      `import {baseTheme} from 'pkg-base';
export const childTheme = defineTheme({name: 'child', extends: baseTheme});`,
    );
    await build('child.ts');
    expect(indicatorsOf('child')).toEqual({check: 'pkg-check'});
  });

  it.each([
    ['none', '', {check: 'own'}, false],
    [
      'some',
      `, indicators: {radio: () => 'pkg-radio'}`,
      {radio: 'pkg-radio', check: 'own'},
      true,
    ],
  ])(
    'keeps its own over a package base with %s, which it imports only then',
    async (_, field, expected, importsBase) => {
      write(
        'node_modules/pkg-base/package.json',
        '{"name": "pkg-base", "type": "module", "exports": "./index.js"}',
      );
      write(
        'node_modules/pkg-base/index.js',
        `import {defineTheme} from '@astryxdesign/core/theme';
export const baseTheme = defineTheme({name: 'base', tokens: {}${field}});`,
      );
      writeComponents('parts.js', {Check: 'own'});
      writeTheme(
        'child.ts',
        `import {baseTheme} from 'pkg-base';
import {Check} from './parts.js';
export const childTheme = defineTheme({name: 'child', extends: baseTheme, indicators: {check: Check}});`,
      );
      await build('child.ts');
      expect(indicatorsOf('child')).toEqual(expected);
      expect(
        fs
          .readFileSync(path.join(tmpDir, 'child.js'), 'utf8')
          .includes('pkg-base'),
      ).toBe(importsBase);
    },
  );

  it.each([
    [
      'defined in the theme file',
      `const Check = () => 'local';
export const zzTheme = defineTheme({name: 'zz', tokens: {}, indicators: {check: Check}});`,
      /The indicator for "check" is defined in the theme file/,
    ],
    [
      'in a theme a helper wraps',
      `import {Check} from './parts.js';
const same = theme => theme;
export const zzTheme = same(defineTheme({name: 'zz', tokens: {}, indicators: {check: Check}}));`,
      /a call to a helper/,
    ],
  ])('warns and still builds for indicators %s', async (_, body, reason) => {
    writeComponents('parts.js', {Check: 'part'});
    writeTheme('zz.ts', body);
    const receipt = await build('zz.ts');
    const warnings = receipt.data.warnings.join('\n');
    expect(warnings).toMatch(/leaves out the theme's indicators/);
    expect(warnings).toMatch(reason);
    expect(indicatorsOf('zz')).toEqual({});
  });
});

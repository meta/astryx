// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {themeAdd} from '../add/add.mjs';
import {themeUse} from './use.mjs';
import {themeRemove} from '../remove/remove.mjs';
import {parseThemeModuleRecord} from '../../../foundation/config/theme-state.mjs';
import {REPO_ROOT} from '../../../test-utils/repo-root.mjs';

let tmpDir;

function installThemes() {
  const packageDir = path.join(tmpDir, 'node_modules', '@acme', 'themes');
  fs.mkdirSync(path.join(packageDir, 'themes'), {recursive: true});
  fs.mkdirSync(path.join(packageDir, 'dist'), {recursive: true});
  const exports = {};
  for (const slug of ['ocean', 'reef']) {
    const sourceDir = path.join(packageDir, 'themes', slug);
    fs.mkdirSync(sourceDir);
    exports[`./themes/${slug}`] = `./dist/${slug}.js`;
    exports[`./themes/${slug}.css`] = `./dist/${slug}.css`;
    fs.writeFileSync(
      path.join(sourceDir, `${slug}Theme.doc.mjs`),
      `/** @type {import('@astryxdesign/cli/authoring').ThemeDoc} */\nexport default {type:'theme',name:'${slug}',displayName:'${slug}',description:'${slug}',maintained:true};\n`,
    );
    fs.writeFileSync(
      path.join(sourceDir, `${slug}Theme.ts`),
      `export const ${slug}Theme = {};\n`,
    );
    fs.writeFileSync(
      path.join(packageDir, `dist/${slug}.js`),
      `export const ${slug}Theme = {name:'${slug}',__built:true};\n`,
    );
    fs.writeFileSync(path.join(packageDir, `dist/${slug}.css`), '/* css */\n');
  }
  fs.writeFileSync(
    path.join(packageDir, 'package.json'),
    JSON.stringify({name: '@acme/themes', version: '1.0.0', exports}),
  );
  fs.writeFileSync(
    path.join(packageDir, 'astryx.integration.mjs'),
    "export default {themes:'./themes'};\n",
  );
}

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-theme-use-'));
  fs.mkdirSync(path.join(tmpDir, 'src'));
  fs.writeFileSync(
    path.join(tmpDir, 'package.json'),
    JSON.stringify({name: 'app', dependencies: {'@acme/themes': '^1.0.0'}}),
  );
  fs.writeFileSync(path.join(tmpDir, 'tsconfig.json'), '{}\n');
  installThemes();
  await themeAdd('ocean', {cwd: tmpDir, import: true, package: '@acme/themes'});
  await themeAdd('reef', {cwd: tmpDir, import: true, package: '@acme/themes'});
});

afterEach(() => {
  fs.rmSync(tmpDir, {recursive: true, force: true});
});

/**
 * A built local theme under src/themes.
 * @param {string} slug
 */
function addLocalTheme(slug) {
  const dir = path.join(tmpDir, 'src', 'themes', slug);
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(
    path.join(dir, `${slug}Theme.doc.mjs`),
    `/** @type {import('@astryxdesign/cli/authoring').ThemeDoc} */\nexport default {type:'theme',name:'${slug}',displayName:'${slug}',description:'${slug}',maintained:false};\n`,
  );
  fs.writeFileSync(
    path.join(dir, `${slug}Theme.ts`),
    `export const ${slug}Theme = {};\n`,
  );
  fs.writeFileSync(
    path.join(dir, `${slug}.js`),
    `export const ${slug}Theme = {name:'${slug}'};\n`,
  );
  fs.writeFileSync(path.join(dir, `${slug}.css`), '/* css */\n');
}

describe('themeUse', () => {
  it('changes the default and regenerates the module', async () => {
    const result = await themeUse('ReEf', {cwd: tmpDir});
    expect(result).toMatchObject({
      type: 'theme.app',
      data: {
        default: 'reef',
        change: {action: 'use', slug: 'reef', changed: true},
      },
    });
    expect(
      parseThemeModuleRecord(
        fs.readFileSync(path.join(tmpDir, 'src/astryx-themes.ts'), 'utf-8'),
      ),
    ).toEqual({
      themes: {ocean: '@acme/themes', reef: '@acme/themes'},
      defaultSlug: 'reef',
    });
  });

  it('regenerates and reports no change when already default', async () => {
    await themeUse('reef', {cwd: tmpDir});
    const moduleFile = path.join(tmpDir, 'src/astryx-themes.ts');
    fs.appendFileSync(moduleFile, '// edited\n');
    const result = await themeUse('reef', {cwd: tmpDir});
    expect(result.data.change.changed).toBe(false);
    expect(fs.readFileSync(moduleFile, 'utf-8')).not.toContain('// edited');
  });

  it('names theme add when an available theme is not added, else theme list', async () => {
    await expect(themeUse('butter', {cwd: tmpDir})).rejects.toMatchObject({
      code: 'ERR_UNKNOWN_THEME',
      message: expect.stringContaining(' theme add butter`'),
      suggestions: [{name: expect.stringMatching(/ theme add butter$/)}],
    });
    await expect(themeUse('missing', {cwd: tmpDir})).rejects.toMatchObject({
      code: 'ERR_UNKNOWN_THEME',
      suggestions: [{name: expect.stringMatching(/ theme list$/)}],
    });
  });

  it('names theme add with each --package when more than one package provides the slug', async () => {
    await themeRemove('reef', {cwd: tmpDir});
    const other = path.join(tmpDir, 'node_modules', '@other', 'themes');
    fs.cpSync(path.join(tmpDir, 'node_modules', '@acme', 'themes'), other, {
      recursive: true,
    });
    const pkg = JSON.parse(
      fs.readFileSync(path.join(other, 'package.json'), 'utf-8'),
    );
    fs.writeFileSync(
      path.join(other, 'package.json'),
      JSON.stringify({...pkg, name: '@other/themes'}),
    );
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({
        name: 'app',
        dependencies: {'@acme/themes': '^1.0.0', '@other/themes': '^1.0.0'},
      }),
    );
    await expect(themeUse('reef', {cwd: tmpDir})).rejects.toMatchObject({
      code: 'ERR_UNKNOWN_THEME',
      message: expect.stringContaining('more than one package provides it'),
      suggestions: [
        {
          name: expect.stringMatching(
            / theme add reef --package @acme\/themes$/,
          ),
        },
        {
          name: expect.stringMatching(
            / theme add reef --package @other\/themes$/,
          ),
        },
      ],
    });
  });

  it('leaves out an added local theme whose folder is gone, and says so', async () => {
    addLocalTheme('mint');
    await themeAdd('mint', {cwd: tmpDir});
    fs.rmSync(path.join(tmpDir, 'src/themes/mint'), {recursive: true});

    const result = await themeUse('ocean', {cwd: tmpDir});

    expect(result.data.themes.map(theme => theme.slug)).toEqual([
      'ocean',
      'reef',
    ]);
    expect(result.data.notes).toEqual([
      expect.stringMatching(
        /^Removed "mint" from the app themes: \.\/src\/themes no longer provides it\./,
      ),
    ]);
  });

  it('names the package in the re-add command when a local theme shares the removed slug', async () => {
    addLocalTheme('mint');
    await themeAdd('mint', {cwd: tmpDir});
    await themeUse('mint', {cwd: tmpDir});
    addLocalTheme('reef');
    fs.rmSync(path.join(tmpDir, 'node_modules/@acme'), {recursive: true});
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({name: 'app'}),
    );

    const result = await themeUse('mint', {cwd: tmpDir});

    expect(result.data.notes).toEqual([
      expect.stringMatching(
        /^Removed "ocean" from the app themes: @acme\/themes no longer provides it\. Restore it, then run `[^`]* theme add ocean` to add it again\.$/,
      ),
      expect.stringMatching(
        /^Removed "reef" from the app themes: @acme\/themes no longer provides it\. Restore it, then run `[^`]* theme add reef --package @acme\/themes` to add it again\.$/,
      ),
    ]);
  });

  /** Adds reef from @other/themes, then removes that package from the app. */
  async function addReefThenRemoveItsPackage() {
    await themeRemove('reef', {cwd: tmpDir});
    const other = path.join(tmpDir, 'node_modules', '@other', 'themes');
    fs.cpSync(path.join(tmpDir, 'node_modules', '@acme', 'themes'), other, {
      recursive: true,
    });
    const pkg = JSON.parse(
      fs.readFileSync(path.join(other, 'package.json'), 'utf-8'),
    );
    fs.writeFileSync(
      path.join(other, 'package.json'),
      JSON.stringify({...pkg, name: '@other/themes'}),
    );
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({
        name: 'app',
        dependencies: {'@acme/themes': '^1.0.0', '@other/themes': '^1.0.0'},
      }),
    );
    await themeAdd('reef', {cwd: tmpDir, package: '@other/themes'});
    fs.rmSync(path.join(tmpDir, 'node_modules/@other'), {recursive: true});
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({name: 'app', dependencies: {'@acme/themes': '^1.0.0'}}),
    );
  }

  it('reports a change when it leaves out a theme whose package is gone, even with the same default', async () => {
    await addReefThenRemoveItsPackage();

    const result = await themeUse('ocean', {cwd: tmpDir});

    expect(result.data.default).toBe('ocean');
    expect(result.data.notes).toEqual([
      expect.stringMatching(/^Removed "reef" from the app themes: @other\//),
    ]);
    expect(result.data.change.changed).toBe(true);
    expect(
      parseThemeModuleRecord(
        fs.readFileSync(path.join(tmpDir, 'src/astryx-themes.ts'), 'utf-8'),
      ).themes,
    ).toEqual({ocean: '@acme/themes'});
  });

  it('theme add of an added theme reports a change when it leaves out a theme whose package is gone', async () => {
    await addReefThenRemoveItsPackage();

    const result = await themeAdd('ocean', {cwd: tmpDir});

    expect(result.data.notes).toEqual([
      expect.stringMatching(/^Removed "reef" from the app themes: @other\//),
    ]);
    expect(result.data.change.changed).toBe(true);
    expect(
      parseThemeModuleRecord(
        fs.readFileSync(path.join(tmpDir, 'src/astryx-themes.ts'), 'utf-8'),
      ).themes,
    ).toEqual({ocean: '@acme/themes'});
  });

  it('keeps refusing when an added theme is only missing from an installed package', async () => {
    fs.rmSync(path.join(tmpDir, 'node_modules/@acme/themes/themes/reef'), {
      recursive: true,
    });
    await expect(themeUse('ocean', {cwd: tmpDir})).rejects.toMatchObject({
      code: 'ERR_UNKNOWN_THEME',
      message: expect.stringContaining(
        'Added theme "reef" from @acme/themes is unavailable',
      ),
    });
    expect(
      parseThemeModuleRecord(
        fs.readFileSync(path.join(tmpDir, 'src/astryx-themes.ts'), 'utf-8'),
      ).themes,
    ).toEqual({ocean: '@acme/themes', reef: '@acme/themes'});
  });

  it('names the reason when an added local theme fails validation', async () => {
    addLocalTheme('mint');
    await themeAdd('mint', {cwd: tmpDir});
    const descriptor = path.join(tmpDir, 'src/themes/mint/mintTheme.doc.mjs');
    fs.writeFileSync(
      descriptor,
      fs
        .readFileSync(descriptor, 'utf-8')
        .replace("name:'mint'", "name:'other'"),
    );
    await expect(themeUse('ocean', {cwd: tmpDir})).rejects.toMatchObject({
      code: 'ERR_THEME_INVALID',
      message: expect.stringMatching(
        /^Local theme "mint" in src\/themes\/mint is broken: .*names "other" but its directory is "mint"/,
      ),
    });
  });

  it('keeps refusing when a local theme folder is broken but present', async () => {
    addLocalTheme('mint');
    await themeAdd('mint', {cwd: tmpDir});
    fs.rmSync(path.join(tmpDir, 'src/themes/mint/mintTheme.doc.mjs'));
    await expect(themeUse('ocean', {cwd: tmpDir})).rejects.toMatchObject({
      code: 'ERR_UNKNOWN_THEME',
    });
  });
});

describe('what a receipt reads', () => {
  it('reads no app source: a receipt is the same whether or not the app imports the module', async () => {
    const before = await themeUse('reef', {cwd: tmpDir});
    fs.mkdirSync(path.join(tmpDir, 'src', 'app'), {recursive: true});
    fs.writeFileSync(
      path.join(tmpDir, 'src', 'app', 'providers.tsx'),
      "import {themes, defaultThemeSlug} from '../astryx-themes';\nexport const theme = themes[defaultThemeSlug];\n",
    );
    const after = await themeUse('reef', {cwd: tmpDir});
    expect(Object.keys(before.data.change).sort()).toEqual(
      Object.keys(after.data.change).sort(),
    );
    expect(before.data.change).not.toHaveProperty('notImported');
  });
});

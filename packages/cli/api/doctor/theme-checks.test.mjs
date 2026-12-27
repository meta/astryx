// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @file Fault-injection coverage for all eleven app-theme doctor checks. */

import {afterEach, describe, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {spawnSync} from 'node:child_process';
import {
  checkAppThemes,
  checkThemes,
  themeImportWiring,
} from './theme-checks.mjs';
import {runChecks} from './doctor.mjs';
import {recordDeclaredSettings} from '../../foundation/env/cli-command.mjs';
import {themeAdd} from '../theme/add/add.mjs';
import {themeEject} from '../theme/eject/eject.mjs';
import {themeBuild} from '../theme/build/build.mjs';
import {parseThemeModuleRecord} from '../../foundation/config/theme-state.mjs';
import {CLI_VERSION} from '../../test-utils/release-fixtures.mjs';
import {globalCli} from '../../test-utils/global-local-fixtures.mjs';

/** @type {string[]} */
const dirs = [];
const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');

/** @param {string} file @param {string} content */
function write(file, content) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, content);
}

/**
 * @param {Array<{slug: string, css?: string, fontFamily?: string, fontCss?: string, noFonts?: boolean}>} themeSpecs
 * @param {{peerRange?: string, importModule?: boolean, root?: string, noFonts?: boolean}} [options]
 *   `root`: the folder the fixture is made in (default: this package)
 */
async function fixture(themeSpecs = [{slug: 'ocean'}], options = {}) {
  const dir = fs.mkdtempSync(
    path.join(options.root ?? REPO_ROOT, '.astryx-doctor-themes-'),
  );
  dirs.push(dir);
  fs.mkdirSync(path.join(dir, 'src'), {recursive: true});
  write(path.join(dir, 'tsconfig.json'), '{}\n');
  write(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: 'doctor-app',
      private: true,
      dependencies: {
        '@acme/themes': '1.0.0',
        '@astryxdesign/core': '1.0.0',
      },
    }),
  );
  write(
    path.join(dir, 'node_modules/@astryxdesign/core/package.json'),
    JSON.stringify({name: '@astryxdesign/core', version: CLI_VERSION}),
  );

  const packageDir = path.join(dir, 'node_modules/@acme/themes');
  const exportsMap = {};
  for (const spec of themeSpecs) {
    exportsMap[`./themes/${spec.slug}`] = `./dist/${spec.slug}.js`;
    exportsMap[`./themes/${spec.slug}.css`] = `./dist/${spec.slug}.css`;
    if (spec.fontCss != null) {
      exportsMap[`./themes/${spec.slug}.fonts.css`] =
        `./dist/${spec.slug}.fonts.css`;
    }
  }
  write(
    path.join(packageDir, 'package.json'),
    JSON.stringify({
      name: '@acme/themes',
      version: '1.0.0',
      type: 'module',
      peerDependencies: {
        '@astryxdesign/core': options.peerRange ?? `^${CLI_VERSION}`,
      },
      exports: exportsMap,
    }),
  );
  write(
    path.join(packageDir, 'astryx.integration.mjs'),
    "export default {themes: './themes'};\n",
  );

  for (const spec of themeSpecs) {
    const exportName = spec.exportName ?? `${spec.slug}Theme`;
    const sourceDir = path.join(packageDir, 'themes', spec.slug);
    const fontProperty = spec.fontFamily
      ? `, fontFamily: ${JSON.stringify(spec.fontFamily)}`
      : '';
    write(
      path.join(sourceDir, `${exportName}.doc.mjs`),
      `/** @type {import('@astryxdesign/cli/authoring').ThemeDoc} */\nexport default {type: 'theme', name: '${spec.slug}', displayName: '${spec.slug}', description: '${spec.slug} theme.', maintained: true};\n`,
    );
    write(
      path.join(sourceDir, `${exportName}.ts`),
      `export const ${exportName} = {name: '${spec.slug}', tokens: {}${fontProperty}};\n`,
    );
    write(
      path.join(packageDir, `dist/${spec.slug}.js`),
      `export const ${exportName} = {name: '${spec.slug}', tokens: {}${fontProperty}};\n`,
    );
    write(
      path.join(packageDir, `dist/${spec.slug}.css`),
      spec.css ??
        `[data-astryx-theme="${spec.slug}"] { --color-text: black; }\n`,
    );
    if (spec.fontCss != null) {
      write(path.join(packageDir, `dist/${spec.slug}.fonts.css`), spec.fontCss);
    }
    await themeAdd(spec.slug, {
      cwd: dir,
      import: true,
      package: '@acme/themes',
      noFonts: spec.noFonts ?? options.noFonts,
    });
  }

  if (options.importModule !== false) {
    write(
      path.join(dir, 'src/index.tsx'),
      "import {themes, defaultThemeSlug} from './astryx-themes';\nvoid themes[defaultThemeSlug];\n",
    );
  }
  return {dir, packageDir, moduleFile: path.join(dir, 'src/astryx-themes.ts')};
}

/** @param {Awaited<ReturnType<typeof checkAppThemes>>} checks @param {string} id */
function check(checks, id) {
  const result = checks.find(item => item.id === id);
  if (!result) throw new Error(`Missing doctor check ${id}`);
  return result;
}

/** @param {string} dir */
function runDoctor(dir) {
  return spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, 'packages/cli/clients/cli/bin/astryx.mjs'), 'doctor'],
    {cwd: dir, encoding: 'utf-8', timeout: 30_000},
  );
}

afterEach(() => {
  while (dirs.length > 0) {
    fs.rmSync(dirs.pop(), {recursive: true, force: true});
  }
});

describe('the released themes check', () => {
  /** @param {string} name */
  function emptyApp(name) {
    const dir = fs.mkdtempSync(path.join(REPO_ROOT, `.astryx-doctor-${name}-`));
    dirs.push(dir);
    write(path.join(dir, 'package.json'), '{"name":"app","private":true}\n');
    return dir;
  }

  /** @param {string} dir @param {string} slug */
  function installThemePackage(dir, slug) {
    write(
      path.join(
        dir,
        'node_modules/@astryxdesign',
        `theme-${slug}`,
        'package.json',
      ),
      JSON.stringify({name: `@astryxdesign/theme-${slug}`, version: '1.0.0'}),
    );
  }

  it('keeps its released id, label, fields, and statuses without a generated theme module', async () => {
    const dir = emptyApp('themes-none');
    expect(checkThemes(dir, await checkAppThemes(dir))).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'warn',
      message: 'No @astryxdesign/theme-* packages are installed.',
      fix: expect.stringContaining('theme add neutral`.'),
    });
    recordDeclaredSettings(dir, [
      {
        name: '@acme/ui',
        installGuidance: 'Add {packages} to package.json, then relock',
      },
    ]);
    // Named at the release of the CLI that answers: the app has no Core.
    expect(checkThemes(dir, await checkAppThemes(dir)).fix).toContain(
      `\`Add @astryxdesign/theme-neutral@${CLI_VERSION} to package.json, then relock\``,
    );
    recordDeclaredSettings(dir, []);

    installThemePackage(dir, 'neutral');
    const unwired = checkThemes(dir, await checkAppThemes(dir));
    expect(unwired).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'warn',
      message:
        'Theme package(s) installed (@astryxdesign/theme-neutral) but no theme appears wired.',
      fix: expect.stringContaining('theme add <slug>`.'),
    });
    expect(unwired.fix).not.toContain('ASTRYX_THEME');

    write(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'app',
        private: true,
        astryx: {theme: '@astryxdesign/theme-neutral'},
      }),
    );
    expect(checkThemes(dir, await checkAppThemes(dir))).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'pass',
      message:
        'Theme package(s) installed (@astryxdesign/theme-neutral); wired via package.json astryx.theme.',
    });
  });

  it('reports the overall result of the app-theme checks with a generated module', async () => {
    const healthy = await fixture();
    expect(checkThemes(healthy.dir, await checkAppThemes(healthy.dir))).toEqual(
      {
        id: 'themes',
        label: 'Theme packages',
        status: 'pass',
        message:
          'App themes come from the generated theme module, and every theme check passes.',
      },
    );

    // A module is loaded once per process, so the broken one is a new fixture.
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/ocean.js'),
      `import '@acme/definitely-missing-dep';\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n`,
    );
    expect(checkThemes(dir, await checkAppThemes(dir))).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'fail',
      message: 'One theme check needs attention: theme-owners.',
      fix: 'Follow the fix on the theme-owners check.',
    });
  }, 30_000);

  it('passes the module rollup only when every summarized check passed', () => {
    /** @param {string} id @param {'pass'|'warn'|'fail'|'info'} status */
    const result = (id, status) => ({id, label: id, status, message: id});
    const passing = [
      result('theme-owners', 'pass'),
      result('theme-module', 'pass'),
    ];

    expect(
      checkThemes(process.cwd(), [
        ...passing,
        result('theme-stylesheet-imports', 'info'),
      ]),
    ).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'info',
      message:
        'One theme check could not prove its result: theme-stylesheet-imports.',
      fix: 'See the theme-stylesheet-imports check.',
    });
    expect(
      checkThemes(process.cwd(), [
        result('theme-owners', 'fail'),
        result('theme-module', 'pass'),
        result('theme-fonts', 'warn'),
        result('theme-global-rules', 'info'),
      ]),
    ).toMatchObject({
      status: 'fail',
      message: '2 theme checks need attention: theme-owners, theme-fonts.',
    });
    expect(checkThemes(process.cwd(), passing)).toMatchObject({
      status: 'pass',
    });
  });

  /**
   * An app with installed single-theme packages that export their built module
   * and stylesheet, as the published `@astryxdesign/theme-*` packages do.
   * @param {string} name @param {string[]} slugs
   */
  function appWithBuiltThemes(name, slugs) {
    const dir = emptyApp(name);
    write(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'app',
        private: true,
        dependencies: Object.fromEntries(
          slugs.map(slug => [`@astryxdesign/theme-${slug}`, CLI_VERSION]),
        ),
      }),
    );
    write(
      path.join(dir, 'node_modules/@astryxdesign/core/package.json'),
      JSON.stringify({name: '@astryxdesign/core', version: CLI_VERSION}),
    );
    for (const slug of slugs) {
      const packageDir = path.join(
        dir,
        'node_modules/@astryxdesign',
        `theme-${slug}`,
      );
      write(
        path.join(packageDir, 'package.json'),
        JSON.stringify({
          name: `@astryxdesign/theme-${slug}`,
          version: CLI_VERSION,
          type: 'module',
          exports: {
            '.': './dist/index.js',
            './built': `./dist/${slug}.js`,
            './theme.css': './dist/theme.css',
          },
        }),
      );
      write(
        path.join(packageDir, `dist/${slug}.js`),
        `export const ${slug}Theme = {name: '${slug}', tokens: {}};\n`,
      );
      write(
        path.join(packageDir, 'dist/index.js'),
        `export {${slug}Theme} from './${slug}.js';\n`,
      );
      write(
        path.join(packageDir, 'dist/theme.css'),
        `[data-astryx-theme="${slug}"] { --color-text: black; }\n`,
      );
    }
    return dir;
  }

  /** @param {string} dir */
  async function themesCheck(dir) {
    return checkThemes(
      dir,
      await checkAppThemes(dir),
      await themeImportWiring(dir),
    );
  }

  it('an editor theme and a theme source that extend a package theme wire nothing; the app importing it does', async () => {
    const dir = appWithBuiltThemes('themes-editor-unwired', ['neutral']);
    // The theme editor's generated settings module: it imports its base
    // only to extend it.
    write(
      path.join(dir, 'themes/t/t.settings.ts'),
      [
        '// Generated by `astryx experimental theme editor` from t.settings.json on every change: do not edit.',
        "import {defineTheme} from '@astryxdesign/core/theme';",
        "import {neutralTheme as base} from '@astryxdesign/theme-neutral/built';",
        '',
        'export const tSettings = defineTheme({',
        '  extends: base,',
        '});',
        '',
      ].join('\n'),
    );
    // A built module of it, generated by a build.
    write(
      path.join(dir, 'themes/t/t.js'),
      "/**\n * @generated by `astryx theme build`\n */\nimport {neutralTheme} from '@astryxdesign/theme-neutral/built';\nexport const tTheme = {...neutralTheme, name: 't'};\n",
    );
    // A theme source of the user's own with no generated header: it too
    // only extends the package theme.
    write(
      path.join(dir, 'themes/own/own.theme.ts'),
      "import {defineTheme} from '@astryxdesign/core/theme';\nimport {neutralTheme} from '@astryxdesign/theme-neutral/built';\nexport const ownTheme = defineTheme({name: 'own', extends: neutralTheme});\n",
    );

    expect((await themeImportWiring(dir)).wired).toEqual([]);
    expect(await themesCheck(dir)).toMatchObject({
      status: 'warn',
      message:
        'Theme package(s) installed (@astryxdesign/theme-neutral) but no theme appears wired.',
    });

    // The app itself imports the theme: wired.
    write(
      path.join(dir, 'app/layout.tsx'),
      "import '@astryxdesign/theme-neutral/theme.css';\nexport default function Layout() { return null; }\n",
    );
    expect(await themesCheck(dir)).toMatchObject({
      status: 'pass',
      message: expect.stringContaining(
        'wired by import: neutral (app/layout.tsx)',
      ),
    });
  });

  it('counts themes the app imports by their built module or stylesheet as wired, naming the file', async () => {
    // The shape of an internal app template: a layout that imports each
    // theme stylesheet and a provider that imports each built theme.
    const dir = appWithBuiltThemes('themes-imported', ['neutral', 'butter']);
    write(
      path.join(dir, 'app/layout.tsx'),
      "import '@astryxdesign/core/astryx.css';\nimport '@astryxdesign/theme-neutral/theme.css';\nimport '@astryxdesign/theme-butter/theme.css';\nexport default function Layout() { return null; }\n",
    );
    write(
      path.join(dir, 'app/themes/ThemeProvider.tsx'),
      "import {butterTheme} from '@astryxdesign/theme-butter/built';\nimport {neutralTheme} from '@astryxdesign/theme-neutral/built';\nexport const themes = {butterTheme, neutralTheme};\n",
    );

    expect((await themeImportWiring(dir)).wired).toEqual([
      {
        slug: 'butter',
        owner: '@astryxdesign/theme-butter',
        file: 'app/layout.tsx',
      },
      {
        slug: 'neutral',
        owner: '@astryxdesign/theme-neutral',
        file: 'app/layout.tsx',
      },
    ]);
    expect(await themesCheck(dir)).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'pass',
      message:
        'Theme package(s) installed (@astryxdesign/theme-butter, @astryxdesign/theme-neutral); wired by import: butter (app/layout.tsx), neutral (app/layout.tsx).',
    });
    const report = await runChecks({cwd: dir});
    expect(report.checks.find(item => item.id === 'themes')).toMatchObject({
      status: 'pass',
      message: expect.stringContaining(
        'wired by import: butter (app/layout.tsx)',
      ),
    });
  }, 30_000);

  it('counts a built module import alone, and a stylesheet @import', async () => {
    const dir = appWithBuiltThemes('themes-module-only', ['neutral', 'stone']);
    write(
      path.join(dir, 'src/theme.ts'),
      "export {neutralTheme} from '@astryxdesign/theme-neutral/built';\n",
    );
    write(
      path.join(dir, 'src/globals.css'),
      '@import "@astryxdesign/theme-stone/theme.css";\n',
    );

    expect((await themeImportWiring(dir)).wired).toEqual([
      {
        slug: 'neutral',
        owner: '@astryxdesign/theme-neutral',
        file: 'src/theme.ts',
      },
      {
        slug: 'stone',
        owner: '@astryxdesign/theme-stone',
        file: 'src/globals.css',
      },
    ]);
  });

  it('reads a stylesheet @import in url() without quotes, in any case', async () => {
    const dir = appWithBuiltThemes('themes-css-url', ['stone']);
    write(
      path.join(dir, 'src/globals.css'),
      '@IMPORT url(@astryxdesign/theme-stone/theme.css);\n',
    );

    expect((await themeImportWiring(dir)).wired).toEqual([
      {
        slug: 'stone',
        owner: '@astryxdesign/theme-stone',
        file: 'src/globals.css',
      },
    ]);
  });

  it('keeps the warning when the app only installs a theme, imports its types, or imports it from outside its own source', async () => {
    const dir = appWithBuiltThemes('themes-not-imported', ['neutral']);
    const warning = {
      id: 'themes',
      label: 'Theme packages',
      status: 'warn',
      message:
        'Theme package(s) installed (@astryxdesign/theme-neutral) but no theme appears wired.',
      fix: expect.stringContaining('theme add <slug>`.'),
    };
    expect(await themesCheck(dir)).toEqual(warning);

    write(
      path.join(dir, 'src/types.ts'),
      "import type {neutralTheme} from '@astryxdesign/theme-neutral/built';\nexport type T = typeof neutralTheme;\n",
    );
    write(
      path.join(dir, 'dist/app.js'),
      "import '@astryxdesign/theme-neutral/theme.css';\n",
    );
    write(
      path.join(dir, 'node_modules/some-lib/index.js'),
      "import '@astryxdesign/theme-neutral/theme.css';\n",
    );
    // Any other subpath of the package is not the theme's built import.
    write(
      path.join(dir, 'src/source.ts'),
      "import {neutralTheme} from '@astryxdesign/theme-neutral';\nvoid neutralTheme;\n",
    );
    expect(await themeImportWiring(dir)).toEqual({wired: [], unconfirmed: []});
    expect(await themesCheck(dir)).toEqual(warning);
  });

  it('follows a theme passed to Theme through a variable to its package', async () => {
    // A provider that picks the theme into a variable, from the package root.
    const dir = appWithBuiltThemes('themes-variable', ['matcha']);
    write(
      path.join(dir, 'app/providers.tsx'),
      [
        "import {Theme} from '@astryxdesign/core/theme';",
        "import {matchaTheme} from '@astryxdesign/theme-matcha';",
        'const appTheme = matchaTheme;',
        'export function Providers({children}: {children: React.ReactNode}) {',
        '  return <Theme theme={appTheme} mode="system">{children}</Theme>;',
        '}',
        '',
      ].join('\n'),
    );

    expect(await themeImportWiring(dir)).toEqual({
      wired: [
        {
          slug: 'matcha',
          owner: '@astryxdesign/theme-matcha',
          file: 'app/providers.tsx',
        },
      ],
      unconfirmed: [],
    });
    expect(await themesCheck(dir)).toMatchObject({
      status: 'pass',
      message: expect.stringContaining(
        'wired by import: matcha (app/providers.tsx)',
      ),
    });
  });

  it('follows an aliased Theme, defineTheme extends and a relative re-export', async () => {
    const dir = appWithBuiltThemes('themes-traced', ['neutral', 'stone']);
    write(
      path.join(dir, 'src/brand.ts'),
      [
        "import {defineTheme} from '@astryxdesign/core';",
        "import {neutralTheme as base} from '@astryxdesign/theme-neutral';",
        "export const brandTheme = defineTheme({name: 'brand', extends: base});",
        "export {stoneTheme as quietTheme} from '@astryxdesign/theme-stone';",
        '',
      ].join('\n'),
    );
    write(
      path.join(dir, 'src/App.tsx'),
      [
        "import {Theme as AppTheme} from '@astryxdesign/core';",
        "import {brandTheme, quietTheme} from './brand';",
        'export const App = () => (',
        '  <AppTheme theme={brandTheme}><AppTheme theme={quietTheme as never} /></AppTheme>',
        ');',
        '',
      ].join('\n'),
    );

    expect((await themeImportWiring(dir)).wired).toEqual([
      {
        slug: 'neutral',
        owner: '@astryxdesign/theme-neutral',
        file: 'src/App.tsx',
      },
      {slug: 'stone', owner: '@astryxdesign/theme-stone', file: 'src/App.tsx'},
    ]);
  });

  it('never counts a theme whose package is not installed', async () => {
    // The CLI bundles a descriptor for every official theme; that is not the
    // package being installed.
    const dir = emptyApp('themes-not-installed');
    write(
      path.join(dir, 'package.json'),
      JSON.stringify({name: 'app', private: true}),
    );
    write(
      path.join(dir, 'node_modules/@astryxdesign/core/package.json'),
      JSON.stringify({name: '@astryxdesign/core', version: CLI_VERSION}),
    );
    write(
      path.join(dir, 'app/providers.tsx'),
      [
        "import {Theme} from '@astryxdesign/core/theme';",
        "import {neutralTheme} from '@astryxdesign/theme-neutral/built';",
        "import '@astryxdesign/theme-neutral/theme.css';",
        'export const Providers = ({children}: any) => (',
        '  <Theme theme={neutralTheme}>{children}</Theme>',
        ');',
        '',
      ].join('\n'),
    );

    expect((await themeImportWiring(dir)).wired).toEqual([]);
    expect(await themesCheck(dir)).toMatchObject({
      status: 'warn',
      message: 'No @astryxdesign/theme-* packages are installed.',
    });
  });

  it('leaves a theme declared inside a component unconfirmed, like other module readers', async () => {
    const dir = appWithBuiltThemes('themes-inner-scope', ['matcha']);
    write(
      path.join(dir, 'app/providers.tsx'),
      [
        "import {Theme} from '@astryxdesign/core/theme';",
        "import {matchaTheme} from '@astryxdesign/theme-matcha';",
        'export function Providers({children}: any) {',
        '  const theme = matchaTheme;',
        '  return <Theme theme={theme}>{children}</Theme>;',
        '}',
        '',
      ].join('\n'),
    );

    expect(await themeImportWiring(dir)).toEqual({
      wired: [],
      unconfirmed: [{file: 'app/providers.tsx'}],
    });
  });

  it('says it could not confirm a theme passed to Theme that it cannot trace', async () => {
    const dir = appWithBuiltThemes('themes-untraced', ['matcha']);
    write(
      path.join(dir, 'app/providers.tsx'),
      [
        "import {Theme} from '@astryxdesign/core/theme';",
        'export function Providers({theme, children}: any) {',
        '  return <Theme theme={theme}>{children}</Theme>;',
        '}',
        '',
      ].join('\n'),
    );

    expect(await themeImportWiring(dir)).toEqual({
      wired: [],
      unconfirmed: [{file: 'app/providers.tsx'}],
    });
    expect(await themesCheck(dir)).toEqual({
      id: 'themes',
      label: 'Theme packages',
      status: 'info',
      message:
        'Theme package(s) installed (@astryxdesign/theme-matcha); app/providers.tsx passes a theme to Theme that doctor could not trace to a theme import, so it could not confirm which theme is wired.',
      fix: expect.stringContaining('theme add <slug>`.'),
    });
  });

  it('leaves package.json astryx.theme deciding the result, without scanning', async () => {
    const dir = appWithBuiltThemes('themes-astryx-theme', ['neutral']);
    write(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'app',
        private: true,
        astryx: {theme: '@astryxdesign/theme-neutral'},
      }),
    );
    write(
      path.join(dir, 'app/layout.tsx'),
      "import '@astryxdesign/theme-neutral/theme.css';\n",
    );
    expect(await themeImportWiring(dir)).toEqual({wired: [], unconfirmed: []});
    expect(await themesCheck(dir)).toMatchObject({
      status: 'pass',
      message:
        'Theme package(s) installed (@astryxdesign/theme-neutral); wired via package.json astryx.theme.',
    });
  });

  it('appears once in the doctor report, right after version alignment, with and without a module', async () => {
    const {dir} = await fixture();
    for (const cwd of [emptyApp('themes-report'), dir]) {
      const ids = (await runChecks({cwd})).checks.map(item => item.id);
      expect(ids.filter(id => id === 'themes')).toHaveLength(1);
      expect(ids.indexOf('themes')).toBe(ids.indexOf('version-alignment') + 1);
      expect(ids.indexOf('themes')).toBeLessThan(
        ids.findIndex(id => id === 'theme-management' || id === 'theme-owners'),
      );
    }
  }, 30_000);
});

describe('app-theme doctor checks', () => {
  it('returns eleven positive passes for a healthy package theme', async () => {
    const {dir} = await fixture();
    const checks = await checkAppThemes(dir);

    expect(checks.map(item => item.id)).toEqual([
      'theme-owners',
      'theme-module',
      'theme-module-import',
      'theme-stylesheet-imports',
      'theme-local-builds',
      'theme-setting-effects',
      'theme-private-variables',
      'theme-core-peers',
      'theme-default',
      'theme-fonts',
      'theme-global-rules',
    ]);
    expect(checks.map(item => item.status)).toEqual(Array(11).fill('pass'));
    expect(check(checks, 'theme-owners').message).toContain(
      'every built module loads',
    );
  });

  it('fails theme-owners when a recorded module has a missing dependency', async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/ocean.js'),
      `import '@acme/definitely-missing-dep';\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n`,
    );

    const result = check(await checkAppThemes(dir), 'theme-owners');

    expect(result).toMatchObject({id: 'theme-owners', status: 'fail'});
    expect(result.message).toContain('Theme "ocean"');
    expect(result.message).toContain('@acme/definitely-missing-dep');
    expect(result.message).not.toMatch(/\n\s+at /u);
    const cli = runDoctor(dir);
    expect(cli.status).toBe(1);
    expect(cli.stdout).not.toContain('No failures');
    expect(cli.stdout).toContain('Theme owners and built imports');
    expect(cli.stdout).toContain('@acme/definitely-missing-dep');
    expect(cli.stderr).not.toMatch(/\n\s+at /u);
  }, 30_000);

  it('fails theme-owners when a recorded module is malformed', async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/ocean.js'),
      'export const oceanTheme = ;\n',
    );

    const result = check(await checkAppThemes(dir), 'theme-owners');

    expect(result).toMatchObject({id: 'theme-owners', status: 'fail'});
    expect(result.message).toContain('Theme "ocean"');
    expect(result.message).toContain('does not export "oceanTheme"');
    expect(result.message).not.toMatch(/\n\s+at /u);
  });

  it('passes theme-owners when a built module imports its stylesheet', async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "import './ocean.css';\nimport '@acme/themes/themes/ocean.css';\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n",
    );

    const checks = await checkAppThemes(dir);

    expect(checks.map(item => item.status)).toEqual(Array(11).fill('pass'));
    expect(check(checks, 'theme-owners').message).toContain(
      'every built module loads',
    );
    const cli = runDoctor(dir);
    expect(cli.status).toBe(0);
    expect(cli.stdout).not.toContain('could not load its built module');
  }, 30_000);

  it('passes every check for an entry that loads its fonts and stylesheet and re-exports the built module', async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss:
          "@font-face { font-family: 'Ocean Sans'; src: local('Ocean Sans'); }\n",
      },
    ]);
    write(
      path.join(packageDir, 'dist/ocean.built.js'),
      "export const oceanTheme = {name: 'ocean', tokens: {}, fontFamily: 'Ocean Sans'};\n",
    );
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "import './ocean.fonts.css';\nimport '@acme/themes/themes/ocean.css';\nexport {oceanTheme} from './ocean.built.js';\n",
    );

    const checks = await checkAppThemes(dir);

    expect(checks.map(item => [item.id, item.status])).toEqual(
      checks.map(item => [item.id, 'pass']),
    );
    expect(checks).toHaveLength(11);
    const cli = runDoctor(dir);
    expect(cli.status).toBe(0);
    expect(cli.stdout).not.toContain('could not load its built module');
  }, 30_000);

  it('passes every check for an entry that re-exports a theme whose own name differs from its slug', async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        css: '[data-astryx-theme="deep-sea"] { --color-text: black; }\n',
        fontFamily: 'Ocean Sans',
        fontCss:
          "@font-face { font-family: 'Ocean Sans'; src: local('Ocean Sans'); }\n",
      },
    ]);
    write(
      path.join(packageDir, 'dist/deep-sea.js'),
      "export const deepSeaTheme = {name: 'deep-sea', tokens: {}, fontFamily: 'Ocean Sans'};\n",
    );
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "import './ocean.fonts.css';\nimport './ocean.css';\nexport {deepSeaTheme as oceanTheme} from './deep-sea.js';\n",
    );

    const checks = await checkAppThemes(dir);

    expect(checks.map(item => [item.id, item.status])).toEqual(
      checks.map(item => [item.id, 'pass']),
    );
    expect(checks).toHaveLength(11);
  }, 30_000);

  it.each([
    [
      'a missing dependency',
      "import '@acme/definitely-missing-dep';\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n",
      '@acme/definitely-missing-dep',
    ],
    [
      'a throwing module',
      "throw new Error('broken theme module');\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n",
      'broken theme module',
    ],
  ])(
    'still fails theme-owners when a built module imports its stylesheet and has %s',
    async (_label, rest, detail) => {
      const {dir, packageDir} = await fixture();
      write(
        path.join(packageDir, 'dist/ocean.js'),
        `import './ocean.css';\n${rest}`,
      );

      const result = check(await checkAppThemes(dir), 'theme-owners');

      expect(result).toMatchObject({id: 'theme-owners', status: 'fail'});
      expect(result.message).toContain(
        'Theme "ocean" from @acme/themes could not load its built module',
      );
      expect(result.message).toContain(detail);
    },
  );

  it("still fails theme-owners when the theme's stylesheet export is missing", async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "import './ocean.css';\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n",
    );
    fs.rmSync(path.join(packageDir, 'dist/ocean.css'));

    const result = check(await checkAppThemes(dir), 'theme-owners');

    expect(result).toMatchObject({id: 'theme-owners', status: 'fail'});
    expect(result.message).toContain(
      'Missing stylesheet export @acme/themes/themes/ocean.css',
    );
  });

  it('still fails theme-owners when another stylesheet the built module imports is missing', async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "import './ocean.css';\nimport './fonts.css';\nexport const oceanTheme = {name: 'ocean', tokens: {}};\n",
    );

    const result = check(await checkAppThemes(dir), 'theme-owners');

    expect(result).toMatchObject({id: 'theme-owners', status: 'fail'});
    expect(result.message).toContain(
      'Theme "ocean" from @acme/themes could not load its built module',
    );
    expect(result.message).toContain('fonts.css');
  });

  it("warns on theme-owners when the theme's stylesheet imports a file its package does not ship", async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        css: '@import \'./ocean-base.css\';\n[data-astryx-theme="ocean"] { --color-text: black; background: url(./waves.svg); }\n',
      },
    ]);

    const checks = await checkAppThemes(dir);
    const result = check(checks, 'theme-owners');

    // A warning: the module itself loads.
    expect(result).toMatchObject({id: 'theme-owners', status: 'warn'});
    expect(checks.some(item => item.status === 'fail')).toBe(false);
    expect(result.message).toContain(
      'Theme "ocean" from @acme/themes: its built module loads, but it or its stylesheet names a file the package does not ship',
    );
    expect(result.message).toContain(
      'dist/ocean.css:1: imports "./ocean-base.css", which is not a file in the package',
    );
    expect(result.message).toContain('imports "./waves.svg"');
    expect(result.message).not.toContain('every built module loads');

    write(path.join(packageDir, 'dist/ocean-base.css'), ':root {}\n');
    write(path.join(packageDir, 'dist/waves.svg'), '<svg/>\n');
    expect(check(await checkAppThemes(dir), 'theme-owners').status).toBe(
      'pass',
    );
  });

  it('names both causes on theme-owners when a built module imports TypeScript source and its stylesheet names a file the package does not ship', async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        css: '@import \'./ocean-base.css\';\n[data-astryx-theme="ocean"] { --color-text: black; }\n',
      },
    ]);
    write(
      path.join(packageDir, 'dist/icons.ts'),
      'export const icons: Record<string, string> = {};\n',
    );
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "/**\n * @generated by `astryx theme build` — do not edit manually.\n */\nimport {icons} from './icons';\nexport const oceanTheme = {name: 'ocean', tokens: {}, icons};\n",
    );

    const result = check(await checkAppThemes(dir), 'theme-owners');

    expect(result).toMatchObject({id: 'theme-owners', status: 'warn'});
    expect(result.message).toContain(
      'its built module loads, but it or its stylesheet names a file the package does not ship, and it imports TypeScript source, so an app',
    );
    expect(result.message).toContain('"./ocean-base.css"');
    expect(result.message).toContain('"./icons"');
  });

  it('passes theme-owners when a built module imports a folder by its index file', async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'dist/icons/index.js'),
      'export const icons = {};\n',
    );
    write(
      path.join(packageDir, 'dist/ocean.js'),
      "import {icons} from './icons';\nexport const oceanTheme = {name: 'ocean', tokens: {}, icons};\n",
    );

    expect(check(await checkAppThemes(dir), 'theme-owners').status).toBe(
      'pass',
    );
  });

  it('fails theme-owners for an ambiguous multi-theme record', async () => {
    const {dir, packageDir} = await fixture([{slug: 'ocean'}, {slug: 'reef'}]);
    const packageFile = path.join(packageDir, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(packageFile, 'utf-8'));
    delete pkg.exports['./themes/ocean'];
    write(packageFile, JSON.stringify(pkg));

    const result = check(await checkAppThemes(dir), 'theme-owners');

    expect(result).toMatchObject({id: 'theme-owners', status: 'fail'});
    expect(result.message).toContain('ocean');
    expect(result.message).not.toMatch(/\n\s+at /u);
  });

  it.each([
    'theme-local-builds',
    'theme-setting-effects',
    'theme-private-variables',
    'theme-core-peers',
    'theme-fonts',
    'theme-global-rules',
  ])('%s cannot pass when theme discovery throws', async id => {
    const {dir} = await fixture();
    write(
      path.join(dir, 'astryx.config.mjs'),
      "throw new Error('fixture discovery failure');\n",
    );

    expect(check(await checkAppThemes(dir), id)).toMatchObject({
      status: 'info',
    });
  });

  it('lets the static default check pass when discovery throws', async () => {
    const {dir} = await fixture();
    write(
      path.join(dir, 'astryx.config.mjs'),
      "throw new Error('fixture discovery failure');\n",
    );

    expect(check(await checkAppThemes(dir), 'theme-default')).toMatchObject({
      status: 'pass',
    });
  });

  it('check 1 fails when a recorded built stylesheet no longer resolves', async () => {
    const {dir, packageDir} = await fixture();
    fs.rmSync(path.join(packageDir, 'dist/ocean.css'));

    expect(check(await checkAppThemes(dir), 'theme-owners')).toMatchObject({
      status: 'fail',
      fix: expect.stringContaining('theme add ocean'),
    });
  });

  /**
   * A fresh clone of an app that added the neutral and stone themes: its
   * `node_modules` holds Core but neither theme package.
   * @param {string[]} listed the theme packages the app's package.json lists
   */
  async function freshCloneWithThemes(listed) {
    const dir = fs.mkdtempSync(
      path.join(REPO_ROOT, '.astryx-doctor-fresh-clone-'),
    );
    dirs.push(dir);
    write(path.join(dir, 'tsconfig.json'), '{}\n');
    write(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'doctor-app',
        private: true,
        dependencies: {
          '@astryxdesign/core': CLI_VERSION,
          ...Object.fromEntries(listed.map(name => [name, CLI_VERSION])),
        },
      }),
    );
    write(path.join(dir, 'pnpm-lock.yaml'), "lockfileVersion: '9.0'\n");
    write(
      path.join(dir, 'node_modules/@astryxdesign/core/package.json'),
      JSON.stringify({name: '@astryxdesign/core', version: CLI_VERSION}),
    );
    const packageDirs = [];
    for (const slug of ['neutral', 'stone']) {
      const packageDir = path.join(
        dir,
        `node_modules/@astryxdesign/theme-${slug}`,
      );
      packageDirs.push(packageDir);
      write(
        path.join(packageDir, 'package.json'),
        JSON.stringify({
          name: `@astryxdesign/theme-${slug}`,
          version: CLI_VERSION,
          type: 'module',
          exports: {
            './built': `./dist/${slug}.js`,
            './theme.css': './dist/theme.css',
          },
        }),
      );
      write(
        path.join(packageDir, `dist/${slug}.js`),
        `export const ${slug}Theme = {name: '${slug}', tokens: {}};\n`,
      );
      write(
        path.join(packageDir, 'dist/theme.css'),
        `[data-astryx-theme="${slug}"] { --color-text: black; }\n`,
      );
      await themeAdd(slug, {cwd: dir, import: true});
    }
    // The project's dependencies are not installed yet.
    for (const packageDir of packageDirs)
      fs.rmSync(packageDir, {recursive: true});
    return dir;
  }

  it("check 1, in a fresh clone that lists the theme packages, says to install the project's dependencies once", async () => {
    const dir = await freshCloneWithThemes([
      '@astryxdesign/theme-neutral',
      '@astryxdesign/theme-stone',
    ]);

    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners).toMatchObject({
      status: 'fail',
      message: [
        'Theme package "@astryxdesign/theme-neutral" is not installed, though this project lists it: install the project\'s dependencies with `pnpm install`.',
        'Theme package "@astryxdesign/theme-stone" is not installed, though this project lists it: install the project\'s dependencies with `pnpm install`.',
      ].join(' '),
      fix: 'pnpm install',
    });
  });

  it('check 1, in a fresh clone that lists only one of two theme packages, names each fix as its own command', async () => {
    const dir = await freshCloneWithThemes(['@astryxdesign/theme-neutral']);

    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.status).toBe('fail');
    // The listed theme's install stays a command of its own, before the
    // steps that add the other theme: with the project's package manager, at
    // the Core release its exact Core peer needs, then the theme again.
    const steps = owners.fix.split('; ');
    expect(steps[0]).toBe('pnpm install');
    expect(steps[1]).toBe(
      `pnpm add -E @astryxdesign/theme-stone@${CLI_VERSION}`,
    );
    expect(steps[2]).toMatch(/ theme add stone$/);
    expect(steps).toHaveLength(3);
  });

  it('check 1 names the package to add a theme from when a local fork shares its slug', async () => {
    const dir = await freshCloneWithThemes(['@astryxdesign/theme-neutral']);
    await themeEject('stone', {cwd: dir});

    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.status).toBe('fail');
    expect(owners.message).toMatch(
      / theme add stone --package @astryxdesign\/theme-stone`\.$/,
    );
  });

  it('check 1 names the package to add a theme from when a bundled theme shares its slug', async () => {
    // The app adds stone from @acme/themes, which it no longer lists or
    // installs. The CLI carries a stone theme of its own.
    const {dir, packageDir} = await fixture([{slug: 'stone'}]);
    const pkg = JSON.parse(
      fs.readFileSync(path.join(dir, 'package.json'), 'utf8'),
    );
    delete pkg.dependencies['@acme/themes'];
    write(path.join(dir, 'package.json'), JSON.stringify(pkg));
    write(path.join(dir, 'package-lock.json'), '{}\n');
    fs.rmSync(packageDir, {recursive: true});

    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.status).toBe('fail');
    expect(owners.fix).toMatch(
      /^npm install @acme\/themes; .* theme add stone --package @acme\/themes$/,
    );
  });

  it('check 2 fails when the generated module is hand-edited', async () => {
    const {dir, moduleFile} = await fixture();
    fs.appendFileSync(moduleFile, '// hand edit\n');

    expect(check(await checkAppThemes(dir), 'theme-module')).toMatchObject({
      status: 'fail',
      fix: expect.stringContaining('theme use ocean'),
    });
  });

  it('check 3 warns when no project source imports the generated module', async () => {
    const {dir} = await fixture([{slug: 'ocean'}], {importModule: false});

    expect(
      check(await checkAppThemes(dir), 'theme-module-import'),
    ).toMatchObject({
      status: 'warn',
      fix: expect.stringContaining('themes[defaultThemeSlug]'),
    });
  });

  it('check 4 fails when a built module import loses its stylesheet pair', async () => {
    const {dir, moduleFile} = await fixture();
    const source = fs
      .readFileSync(moduleFile, 'utf-8')
      .replace('import "@acme/themes/themes/ocean.css";\n', '');
    fs.writeFileSync(moduleFile, source);

    expect(
      check(await checkAppThemes(dir), 'theme-stylesheet-imports'),
    ).toMatchObject({
      status: 'fail',
      fix: expect.stringContaining('theme use ocean'),
    });
  });

  it('check 4 leaves files that only extend a theme: theme sources and generated files', async () => {
    const {dir, moduleFile} = await fixture();
    const specifier = /from ["']([^"']*ocean[^"']*)["']/.exec(
      fs.readFileSync(moduleFile, 'utf-8'),
    )?.[1];
    expect(specifier).toBeTruthy();
    const brand = path.join(dir, 'themes/brand');
    fs.mkdirSync(brand, {recursive: true});
    // A theme source that extends the added theme.
    fs.writeFileSync(
      path.join(brand, 'brand.theme.ts'),
      `import {defineTheme} from '@astryxdesign/core/theme';\nimport {oceanTheme} from '${specifier}';\nexport const brandTheme = defineTheme({extends: oceanTheme, name: 'brand'});\n`,
    );
    // Its build and the editor's settings module, with their headers.
    fs.writeFileSync(
      path.join(brand, 'brand.js'),
      `/**\n * @generated by \`astryx theme build\` — do not edit manually.\n * Source: themes/brand/brand.theme.ts\n */\n\nimport {oceanTheme} from '${specifier}';\nexport const brandTheme = {...oceanTheme};\n`,
    );
    fs.writeFileSync(
      path.join(brand, 'brand.settings.ts'),
      `// Generated by \`astryx experimental theme editor\` from brand.settings.json on every change: do not edit.\nimport {oceanTheme} from '${specifier}';\nexport const brandSettings = oceanTheme;\n`,
    );
    expect(
      check(await checkAppThemes(dir), 'theme-stylesheet-imports'),
    ).toMatchObject({status: 'pass'});

    // An app file that renders the theme without its stylesheet still
    // fails, even beside an inline extends or a comment naming one.
    for (const body of [
      `export const page = oceanTheme;\n`,
      `import {defineTheme} from '@astryxdesign/core/theme';\nexport const themes = [oceanTheme, defineTheme({extends: oceanTheme, name: 'x'})];\n`,
      `// defineTheme({extends: oceanTheme})\nexport const page = oceanTheme;\n`,
      // An extend-only import beside another way of loading the module.
      `import {defineTheme} from '@astryxdesign/core/theme';\nexport const t = defineTheme({extends: oceanTheme, name: 'x'});\nexport * from '${specifier}';\n`,
      `import {defineTheme} from '@astryxdesign/core/theme';\nexport const t = defineTheme({extends: oceanTheme, name: 'x'});\nexport const later = () => import('${specifier}');\n`,
      `import {defineTheme} from '@astryxdesign/core/theme';\nexport const t = defineTheme({extends: oceanTheme, name: 'x'});\nexport const later = () => require('${specifier}');\n`,
    ]) {
      fs.writeFileSync(
        path.join(dir, 'src/Page.tsx'),
        `import {oceanTheme} from '${specifier}';\n${body}`,
      );
      expect(
        check(await checkAppThemes(dir), 'theme-stylesheet-imports'),
      ).toMatchObject({status: 'fail'});
    }
  });

  it('warns, with the theme, the setting and the fix, about a local theme setting that never shows', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}, components: {tab: {selected: {borderTopColor: '#dddddd', border: '1px solid transparent'}}}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    const result = check(await checkAppThemes(dir), 'theme-setting-effects');
    expect(result).toMatchObject({status: 'warn'});
    expect(result.message).toContain(
      '1 setting does not show as written: ocean: components.tab.selected.borderTopColor (#dddddd) never shows',
    );
    expect(result.fix).toBe(
      'ocean: write borderTopColor after border in components.tab.selected, or give its value in border.',
    );
    // Its outputs are current: the freshness check still passes.
    expect(
      check(await checkAppThemes(dir), 'theme-local-builds'),
    ).toMatchObject({status: 'pass'});
  });

  it("says a generated local theme's settings that never show as one note, as the build does", async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const sourceFile = path.join(dir, 'src/themes/ocean/oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "// @generated by scripts/make-ocean.mjs\nconst oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}, components: {tab: {selected: {borderTopColor: '#dddddd', border: '1px solid transparent'}}}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    expect(check(await checkAppThemes(dir), 'theme-setting-effects')).toEqual({
      id: 'theme-setting-effects',
      label: 'Theme settings that show',
      status: 'info',
      message: expect.stringMatching(
        /^ocean: 1 setting that src\/themes\/ocean\/oceanTheme\.ts writes does not show as written; that file is generated, so fix it in its generator, scripts\/make-ocean\.mjs \(\S.* theme build src\/themes\/ocean\/oceanTheme\.ts --check --json lists it\)\.$/,
      ),
    });
  });

  it('never passes theme-setting-effects for a local theme whose build check did not run', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    // The source now sets a private variable: the build refuses it, so its
    // check never returns.
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}, components: {card: {base: {'--_card-radius': '4px'}}}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    expect(check(await checkAppThemes(dir), 'theme-setting-effects')).toEqual({
      id: 'theme-setting-effects',
      label: 'Theme settings that show',
      status: 'info',
      message:
        'Not checked, because its build check did not run: ocean (it sets a private variable).',
    });
  });

  it('names what the build said for a local theme whose source loads but is refused', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const sourceFile = path.join(dir, 'src/themes/ocean/oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}, motion: {fast: 100}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    const found = check(await checkAppThemes(dir), 'theme-setting-effects');
    expect(found.status).toBe('info');
    expect(found.message).toMatch(
      /^Not checked, because its build check did not run: ocean \(the build refused it: .+\)\.$/,
    );
    expect(found.message).not.toContain('did not load');
  });

  it('check 5 fails when an added local theme cannot reproduce its outputs', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    expect(
      parseThemeModuleRecord(
        fs.readFileSync(path.join(dir, 'src/astryx-themes.ts'), 'utf-8'),
      ),
    ).toMatchObject({themes: {ocean: './src/themes'}});
    fs.appendFileSync(path.join(localDir, 'ocean.css'), '\n.injected {}\n');

    expect(
      check(await checkAppThemes(dir), 'theme-local-builds'),
    ).toMatchObject({
      status: 'fail',
      fix: expect.stringContaining('theme build'),
    });
  });

  it('check 5 compares a local theme whose source an earlier theme editor wrote, and its fix builds that source', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    // The source now carries the mark an earlier CLI's theme editor wrote.
    fs.writeFileSync(
      sourceFile,
      `// Written by \`astryx experimental theme editor show ocean\` after every build; do not edit it here.\n${fs.readFileSync(sourceFile, 'utf8')}`,
    );
    expect(
      check(await checkAppThemes(dir), 'theme-local-builds'),
    ).toMatchObject({status: 'pass'});

    // A hand-edited output is still found stale; the fix builds the source.
    const css = path.join(localDir, 'ocean.css');
    fs.writeFileSync(
      css,
      `${fs.readFileSync(css, 'utf8')}\n.mine { color: red; }\n`,
    );
    const fresh = check(await checkAppThemes(dir), 'theme-local-builds');
    expect(fresh.status).toBe('fail');
    expect(fresh.message).toContain('ocean');
    expect(fresh.fix).toMatch(
      / theme build src\/themes\/ocean\/oceanTheme\.ts; .* theme add ocean$/,
    );
    expect(fresh.fix).not.toMatch(/experimental/);

    // Its built module gone: the owners fix builds the source too.
    fs.rmSync(path.join(localDir, 'ocean.js'));
    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.status).toBe('fail');
    expect(owners.fix).toMatch(/ theme build .*; .* theme add ocean$/);
    expect(owners.fix).not.toMatch(/experimental/);

    // A themes folder discovery refuses: the fix names the theme only when
    // the message does.
    write(path.join(dir, 'src/themes/manifest.json'), '{}\n');
    const broken = check(await checkAppThemes(dir), 'theme-owners');
    expect(broken.fix).not.toContain('<slug>');
    expect(broken.fix).not.toMatch(/theme add (?!ocean\b)/);
  });

  /**
   * A local copy as an earlier CLI's theme editor wrote it: outputs built
   * from the copy's entry, an entry that re-exports the built module, and
   * the editor's working theme in themes/ocean/.
   */
  const editorCopy = async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    fs.writeFileSync(
      sourceFile,
      "// Written by `astryx experimental theme editor show ocean` after every build of themes/ocean/; do not edit it here.\nexport {oceanTheme, default} from './ocean.js';\n",
    );
    write(
      path.join(dir, 'themes/ocean/ocean.theme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport default oceanTheme;\n",
    );
    return {dir, localDir, sourceFile};
  };

  it('check 5 rebuilds a copy an earlier theme editor wrote when its module is gone, with a fix that clears both checks', async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    fs.rmSync(path.join(localDir, 'ocean.js'));
    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.status).toBe('fail');
    expect(owners.fix).toMatch(
      / theme build themes\/ocean\/ocean\.theme\.ts --out src\/themes\/ocean\/ocean\.css; .* theme build src\/themes\/ocean\/oceanTheme\.ts; .* theme add ocean$/,
    );
    expect(owners.fix).not.toMatch(/experimental/);
    // The fix works: the working theme writes the module the copy re-exports,
    // and the copy's own build makes its outputs name the copy again.
    await themeBuild(
      'themes/ocean/ocean.theme.ts',
      {out: 'src/themes/ocean/ocean.css'},
      {cwd: dir},
    );
    expect(fs.existsSync(path.join(localDir, 'ocean.js'))).toBe(true);
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    const after = await checkAppThemes(dir);
    expect(check(after, 'theme-owners').status).toBe('pass');
    expect(check(after, 'theme-local-builds').status).toBe('pass');
  });

  it('check 5 rebuilds a stale copy an earlier theme editor wrote from its working theme, with a fix that clears the check', async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    const css = path.join(localDir, 'ocean.css');
    fs.writeFileSync(
      css,
      `${fs.readFileSync(css, 'utf8')}\n.mine { color: red; }\n`,
    );
    const stale = check(await checkAppThemes(dir), 'theme-local-builds');
    expect(stale.status).toBe('fail');
    expect(stale.fix).toMatch(
      / theme build themes\/ocean\/ocean\.theme\.ts --out src\/themes\/ocean\/ocean\.css; .* theme build src\/themes\/ocean\/oceanTheme\.ts; .* theme add ocean$/,
    );
    await themeBuild(
      'themes/ocean/ocean.theme.ts',
      {out: 'src/themes/ocean/ocean.css'},
      {cwd: dir},
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    const after = await checkAppThemes(dir);
    expect(check(after, 'theme-local-builds').status).toBe('pass');
    expect(check(after, 'theme-owners').status).toBe('pass');
  });

  it('check 5 rebuilds a one-mode copy an earlier theme editor wrote, with a fix that clears both checks once its working theme declares the mode', async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    write(
      path.join(dir, 'themes/ocean/ocean.theme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport const colorModes = ['dark'];\nexport default oceanTheme;\n",
    );
    fs.writeFileSync(
      sourceFile,
      "// Written by `astryx experimental theme editor show ocean` after every build of themes/ocean/; do not edit it here.\nexport {oceanTheme, default, colorModes} from './ocean.js';\n",
    );
    fs.rmSync(path.join(localDir, 'ocean.js'));
    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.fix).toMatch(
      / theme build themes\/ocean\/ocean\.theme\.ts --out src\/themes\/ocean\/ocean\.css; .* theme build src\/themes\/ocean\/oceanTheme\.ts; .* theme add ocean$/,
    );
    await themeBuild(
      'themes/ocean/ocean.theme.ts',
      {out: 'src/themes/ocean/ocean.css'},
      {cwd: dir},
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    const after = await checkAppThemes(dir);
    expect(check(after, 'theme-owners').status).toBe('pass');
    expect(check(after, 'theme-local-builds').status).toBe('pass');
  });

  it("check 5 asks for a one-mode copy's mode in its working theme before the rebuild", async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    fs.writeFileSync(
      sourceFile,
      "// Written by `astryx experimental theme editor show ocean` after every build of themes/ocean/; do not edit it here.\nexport {oceanTheme, default, colorModes} from './ocean.js';\n",
    );
    fs.rmSync(path.join(localDir, 'ocean.js'));
    // No file says the copy's mode: the fix names both choices.
    const unknown = check(await checkAppThemes(dir), 'theme-owners');
    expect(unknown.fix).toMatch(
      /^Make sure themes\/ocean\/ocean\.theme\.ts declares export const colorModes = \['light'\] or \['dark'\], the copy's one mode, then run .* theme build themes\/ocean\/ocean\.theme\.ts --out /,
    );
    // The module the editor built beside the working theme says it.
    write(
      path.join(dir, 'themes/ocean/ocean.js'),
      'export const colorModes = ["dark"];\n',
    );
    const named = check(await checkAppThemes(dir), 'theme-owners');
    expect(named.fix).toMatch(
      /^Make sure themes\/ocean\/ocean\.theme\.ts declares export const colorModes = \['dark'\], then run /,
    );
    // A working theme that declares another mode is asked for the copy's.
    write(
      path.join(dir, 'themes/ocean/ocean.theme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport const colorModes = ['light'];\nexport default oceanTheme;\n",
    );
    const other = check(await checkAppThemes(dir), 'theme-owners');
    expect(other.fix).toMatch(
      /declares export const colorModes = \['dark'\], then run /,
    );
  });

  it("check 5 reads a one-mode copy's mode from its declaration file", async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    fs.writeFileSync(
      sourceFile,
      "// Written by `astryx experimental theme editor show ocean` after every build of themes/ocean/; do not edit it here.\nexport {oceanTheme, default, colorModes} from './ocean.js';\n",
    );
    const types = path.join(localDir, 'ocean.d.ts');
    fs.writeFileSync(
      types,
      `${fs.readFileSync(types, 'utf8')}export declare const colorModes: readonly ["dark"];\n`,
    );
    fs.rmSync(path.join(localDir, 'ocean.js'));
    const named = check(await checkAppThemes(dir), 'theme-owners');
    expect(named.fix).toMatch(
      /^Make sure themes\/ocean\/ocean\.theme\.ts declares export const colorModes = \['dark'\], then run /,
    );
    // The fix names the mode whatever the working theme declares; following
    // it clears both checks.
    write(
      path.join(dir, 'themes/ocean/ocean.theme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport const colorModes = ['dark'] as const;\nexport default oceanTheme;\n",
    );
    await themeBuild(
      'themes/ocean/ocean.theme.ts',
      {out: 'src/themes/ocean/ocean.css'},
      {cwd: dir},
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    const after = await checkAppThemes(dir);
    expect(check(after, 'theme-owners').status).toBe('pass');
    expect(check(after, 'theme-local-builds').status).toBe('pass');
  });

  it("check 5 asks for a one-mode copy's mode when no file states it, even beside a two-mode working theme", async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    fs.writeFileSync(
      sourceFile,
      "// Written by `astryx experimental theme editor show ocean` after every build of themes/ocean/; do not edit it here.\nexport {oceanTheme, default, colorModes} from './ocean.js';\n",
    );
    write(
      path.join(dir, 'themes/ocean/ocean.theme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport const colorModes = ['light', 'dark'];\nexport default oceanTheme;\n",
    );
    fs.rmSync(path.join(localDir, 'ocean.js'));
    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.fix).toMatch(
      /^Make sure themes\/ocean\/ocean\.theme\.ts declares export const colorModes = \['light'\] or \['dark'\], the copy's one mode, then run /,
    );
  });

  it('check 5 names no plain build in the message of an editor copy whose outputs are half gone', async () => {
    const {dir, localDir, sourceFile} = await editorCopy();
    fs.rmSync(path.join(localDir, 'ocean.css'));
    const owners = check(await checkAppThemes(dir), 'theme-owners');
    expect(owners.status).toBe('fail');
    expect(owners.message).not.toMatch(/and try again/);
    expect(owners.fix).toMatch(
      / theme build themes\/ocean\/ocean\.theme\.ts --out src\/themes\/ocean\/ocean\.css; .* theme build src\/themes\/ocean\/oceanTheme\.ts; .* theme add ocean$/,
    );
    await themeBuild(
      'themes/ocean/ocean.theme.ts',
      {out: 'src/themes/ocean/ocean.css'},
      {cwd: dir},
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    const after = await checkAppThemes(dir);
    expect(check(after, 'theme-owners').status).toBe('pass');
    expect(check(after, 'theme-local-builds').status).toBe('pass');
  });

  it('check 5 leaves a local theme that sets a private var to the private-variables check', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    // A hand edit sets a private var after the theme was built and added.
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}, components: {button: {base: {'--_button-radius': '2px'}}}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );

    const checks = await checkAppThemes(dir);
    // Not a stale output, and never a pass: the build refuses the theme, so
    // its outputs were not compared.
    expect(check(checks, 'theme-local-builds')).toMatchObject({
      status: 'info',
      message: expect.stringContaining('Not checked: ocean'),
      fix: expect.stringContaining('theme-private-variables'),
    });
    const priv = check(checks, 'theme-private-variables');
    expect(priv).toMatchObject({status: 'fail'});
    expect(priv.message).toContain('--_button-radius');
  });

  it('check 5 names a package a local theme imports and the app lacks, with the install command', async () => {
    const {dir} = await fixture();
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const localDir = path.join(dir, 'src/themes/ocean');
    const sourceFile = path.join(localDir, 'oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    fs.writeFileSync(
      sourceFile,
      "import 'not-installed-icons';\nconst oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );

    expect(
      check(await checkAppThemes(dir), 'theme-local-builds'),
    ).toMatchObject({
      status: 'fail',
      message: expect.stringContaining('not-installed-icons (ocean)'),
      fix: expect.stringMatching(
        /^(npm install|pnpm add|yarn add|bun add) not-installed-icons$/,
      ),
    });
  });

  it('check 5 names the install command and then the rebuild of another stale local theme', async () => {
    const {dir} = await fixture([{slug: 'ocean'}, {slug: 'reef'}]);
    for (const slug of ['ocean', 'reef']) {
      await themeEject(slug, {cwd: dir, package: '@acme/themes'});
      const sourceFile = path.join(dir, `src/themes/${slug}/${slug}Theme.ts`);
      fs.writeFileSync(
        sourceFile,
        `const ${slug}Theme = {name: '${slug}', tokens: {'--color-bg': '#000'}};\nexport {${slug}Theme};\nexport default ${slug}Theme;\n`,
      );
      await themeBuild(sourceFile, {}, {cwd: dir});
      await themeAdd(slug, {cwd: dir, import: true});
    }
    fs.writeFileSync(
      path.join(dir, 'src/themes/ocean/oceanTheme.ts'),
      "import 'not-installed-icons';\nconst oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    fs.appendFileSync(
      path.join(dir, 'src/themes/reef/reef.css'),
      '\n.injected {}\n',
    );

    const result = check(await checkAppThemes(dir), 'theme-local-builds');
    expect(result).toMatchObject({
      status: 'fail',
      message: expect.stringContaining(
        'Local theme outputs are also missing or stale: reef.',
      ),
    });
    expect(result.fix).toMatch(
      /^(npm install|pnpm add|yarn add|bun add) not-installed-icons .*theme build .*reef/,
    );
  });

  it("check 5 is info, and builds nothing, when the project's Core is not installed (spec AST-081 FR3)", async () => {
    // Outside this repository, whose own installed Core would be found above.
    const {dir} = await fixture(undefined, {root: os.tmpdir()});
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const sourceFile = path.join(dir, 'src/themes/ocean/oceanTheme.ts');
    fs.writeFileSync(
      sourceFile,
      "const oceanTheme = {name: 'ocean', tokens: {'--color-bg': '#000'}};\nexport {oceanTheme};\nexport default oceanTheme;\n",
    );
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});
    // A fresh clone: the project declares Core but has not installed it.
    fs.rmSync(path.join(dir, 'node_modules/@astryxdesign/core'), {
      recursive: true,
      force: true,
    });

    expect(check(await checkAppThemes(dir), 'theme-local-builds')).toEqual({
      id: 'theme-local-builds',
      label: 'Local theme build freshness',
      status: 'info',
      message:
        "The project's Core isn't installed, so local theme builds were not checked. Install the project's dependencies, then run doctor again.",
    });
    // A build that may read only the project's Core refuses instead of
    // reading another one.
    await expect(
      themeBuild(sourceFile, {check: true}, {cwd: dir, projectCore: true}),
    ).rejects.toMatchObject({code: 'ERR_CORE_NOT_FOUND'});
  });

  it.skipIf(process.platform === 'win32')(
    'check 5 through a CLI installed for the computer, in a fresh clone: info, and no carried Core is read or fetched',
    async () => {
      const home = fs.mkdtempSync(
        path.join(os.tmpdir(), 'astryx-doctor-home-'),
      );
      dirs.push(home);
      const g = globalCli('npm', CLI_VERSION, {root: home});
      const {dir} = await fixture(undefined, {root: os.tmpdir()});
      await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
      const sourceFile = path.join(dir, 'src/themes/ocean/oceanTheme.ts');
      await themeBuild(sourceFile, {}, {cwd: dir});
      await themeAdd('ocean', {cwd: dir, import: true});
      fs.rmSync(path.join(dir, 'node_modules/@astryxdesign/core'), {
        recursive: true,
        force: true,
      });
      const cache = path.join(home, '.cache');
      const result = spawnSync(process.execPath, [g.bin, 'doctor', '--json'], {
        cwd: dir,
        encoding: 'utf8',
        timeout: 120_000,
        env: {
          PATH: path.dirname(process.execPath),
          HOME: home,
          USERPROFILE: home,
          XDG_CACHE_HOME: cache,
          XDG_CONFIG_HOME: path.join(home, '.config'),
          // Nothing can be fetched: a fetch of the carried Core would fail.
          npm_config_registry: 'http://127.0.0.1:9/',
          npm_config_update_notifier: 'false',
          NO_COLOR: '1',
        },
      });
      const checks = JSON.parse(result.stdout).data.checks;
      expect(checks.find(c => c.id === 'theme-local-builds')).toMatchObject({
        status: 'info',
      });
      expect(
        fs.existsSync(path.join(cache, 'astryx', 'releases', CLI_VERSION)),
      ).toBe(false);
    },
    180_000,
  );

  it.skipIf(process.platform === 'win32')(
    "check 6 through a CLI installed for the computer, which has no Core: reads the input with the project's Core",
    async () => {
      const home = fs.mkdtempSync(
        path.join(os.tmpdir(), 'astryx-doctor-home-'),
      );
      dirs.push(home);
      const g = globalCli('npm', CLI_VERSION, {root: home, withoutCore: true});
      const {dir, packageDir} = await fixture(undefined, {root: os.tmpdir()});
      const projectCore = path.join(dir, 'node_modules/@astryxdesign/core');
      fs.rmSync(projectCore, {recursive: true, force: true});
      fs.symlinkSync(path.join(REPO_ROOT, 'packages/core'), projectCore, 'dir');
      write(
        path.join(packageDir, 'themes/ocean/oceanTheme.ts'),
        "import {defineTheme} from '@astryxdesign/core/theme';\nexport const oceanTheme = defineTheme({name: 'ocean', tokens: {}});\n",
      );
      const privateCheck = () => {
        const result = spawnSync(
          process.execPath,
          [g.bin, 'doctor', '--json'],
          {
            cwd: dir,
            encoding: 'utf8',
            timeout: 120_000,
            env: {
              PATH: path.dirname(process.execPath),
              HOME: home,
              USERPROFILE: home,
              XDG_CACHE_HOME: path.join(home, '.cache'),
              XDG_CONFIG_HOME: path.join(home, '.config'),
              npm_config_registry: 'http://127.0.0.1:9/',
              npm_config_update_notifier: 'false',
              NO_COLOR: '1',
            },
          },
        );
        return JSON.parse(result.stdout).data.checks.find(
          c => c.id === 'theme-private-variables',
        );
      };

      expect(privateCheck()).toMatchObject({status: 'pass'});

      // A fresh clone: no Core to load the input with.
      fs.rmSync(projectCore, {recursive: true, force: true});
      expect(privateCheck()).toEqual({
        id: 'theme-private-variables',
        label: 'Private theme variables',
        status: 'info',
        message:
          "The project's Core isn't installed, so theme inputs were not checked for private variables. Install the project's dependencies, then run doctor again.",
      });
    },
    180_000,
  );

  it('check 6 ignores private variables generated from guaranteed component properties', async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        css: '[data-astryx-theme="ocean"] { --_button-radius: var(--radius-full); }\n',
      },
    ]);
    write(
      path.join(packageDir, 'themes/ocean/oceanTheme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {}, components: {button: {base: {borderRadius: 'var(--radius-full)'}}}};\n",
    );

    expect(
      check(await checkAppThemes(dir), 'theme-private-variables'),
    ).toMatchObject({status: 'pass'});
  });

  it('check 6 fails on a private --_* key in theme input', async () => {
    const {dir, packageDir} = await fixture();
    write(
      path.join(packageDir, 'themes/ocean/oceanTheme.ts'),
      "export const oceanTheme = {name: 'ocean', tokens: {}, components: {button: {base: {'--_button-radius': '2px'}}}};\n",
    );

    const result = check(await checkAppThemes(dir), 'theme-private-variables');
    expect(result).toMatchObject({status: 'fail'});
    expect(result.message).toContain('--_button-radius');
  });

  it("check 6 reads a bundled theme's input from the package the project installs", async () => {
    const dir = fs.mkdtempSync(
      path.join(REPO_ROOT, '.astryx-doctor-bundled-input-'),
    );
    dirs.push(dir);
    write(path.join(dir, 'tsconfig.json'), '{}\n');
    write(
      path.join(dir, 'package.json'),
      JSON.stringify({
        name: 'doctor-app',
        private: true,
        dependencies: {
          '@astryxdesign/core': CLI_VERSION,
          '@astryxdesign/theme-neutral': CLI_VERSION,
        },
      }),
    );
    write(
      path.join(dir, 'node_modules/@astryxdesign/core/package.json'),
      JSON.stringify({name: '@astryxdesign/core', version: CLI_VERSION}),
    );
    const packageDir = path.join(
      dir,
      'node_modules/@astryxdesign/theme-neutral',
    );
    write(
      path.join(packageDir, 'package.json'),
      JSON.stringify({
        name: '@astryxdesign/theme-neutral',
        version: CLI_VERSION,
        type: 'module',
        exports: {
          './built': './dist/neutral.js',
          './theme.css': './dist/theme.css',
          './fonts.css': './fonts.css',
        },
      }),
    );
    write(
      path.join(packageDir, 'dist/neutral.js'),
      "export const neutralTheme = {name: 'neutral', tokens: {}};\n",
    );
    write(
      path.join(packageDir, 'dist/theme.css'),
      '[data-astryx-theme="neutral"] { --color-text: black; }\n',
    );
    write(path.join(packageDir, 'fonts.css'), '');
    await themeAdd('neutral', {cwd: dir, import: true});
    write(
      path.join(dir, 'src/index.tsx'),
      "import {themes, defaultThemeSlug} from './astryx-themes';\nvoid themes[defaultThemeSlug];\n",
    );

    // A package that ships no source of its own: the CLI's copy is read.
    expect(
      check(await checkAppThemes(dir), 'theme-private-variables'),
    ).toMatchObject({status: 'pass'});

    // The package's own copy is the one the app uses.
    write(
      path.join(packageDir, 'src/neutralTheme.ts'),
      "export const neutralTheme = {name: 'neutral', tokens: {}, components: {button: {base: {'--_button-radius': '2px'}}}};\n",
    );
    const result = check(await checkAppThemes(dir), 'theme-private-variables');
    expect(result).toMatchObject({status: 'fail'});
    expect(result.message).toContain('--_button-radius');
  });

  it('check 7 fails when a theme peer range rejects installed Core', async () => {
    const {dir} = await fixture([{slug: 'ocean'}], {peerRange: '^9.0.0'});

    const result = check(await checkAppThemes(dir), 'theme-core-peers');
    // With the package manager of the project's folder.
    expect(result).toMatchObject({
      status: 'fail',
      fix: expect.stringMatching(
        /^(?:npm install|pnpm add) '@astryxdesign\/core@\^9\.0\.0'; /u,
      ),
    });
    expect(result.message).toContain('^9.0.0');
  });

  it("check 7's fix saves the one Core version a theme accepts exactly, in a project that pins its Core", async () => {
    const {dir} = await fixture([{slug: 'ocean'}], {peerRange: '9.0.0'});

    expect(check(await checkAppThemes(dir), 'theme-core-peers').fix).toMatch(
      /^(?:npm install|pnpm add) -E @astryxdesign\/core@9\.0\.0; .*doctor$/u,
    );
  });

  it('check 7 passes a theme package whose Core range is empty, which accepts every Core', async () => {
    const {dir} = await fixture([{slug: 'ocean'}], {peerRange: ''});

    expect(check(await checkAppThemes(dir), 'theme-core-peers')).toMatchObject({
      status: 'pass',
    });
  });

  it('reports an added theme package outside the Core range once, as theme-core-peers', async () => {
    const {dir} = await fixture([{slug: 'ocean'}], {peerRange: '^9.0.0'});

    const {checks} = await runChecks({cwd: dir});
    expect(check(checks, 'theme-core-peers')).toMatchObject({status: 'fail'});
    expect(
      checks.find(item => item.id === 'integration-core-range'),
    ).toBeUndefined();
  }, 30_000);

  it('check 8 fails when the static default is not an added slug', async () => {
    const {dir, moduleFile} = await fixture();
    const source = fs
      .readFileSync(moduleFile, 'utf-8')
      .replace('"defaultThemeSlug":"ocean"', '"defaultThemeSlug":"ghost"');
    fs.writeFileSync(moduleFile, source);

    expect(check(await checkAppThemes(dir), 'theme-default')).toMatchObject({
      status: 'fail',
      fix: expect.stringContaining('theme use ocean'),
    });
  });

  it('check 9 warns when a named font has no stylesheet loader', async () => {
    const {dir} = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);

    const checks = await checkAppThemes(dir);
    const result = check(checks, 'theme-fonts');
    expect(result).toMatchObject({
      status: 'warn',
      fix: expect.stringContaining('fonts.css'),
    });
    expect(result.message).toContain('Ocean Sans');
    expect(checks.some(item => item.status === 'fail')).toBe(false);
  });

  it('check 9 fails a recorded fallback whose module came to import its own fonts, naming the package and the way out', async () => {
    const {dir} = await fixture(
      [
        {
          slug: 'neutral',
          fontFamily: 'Figtree',
          fontCss:
            '@import url("https://fonts.googleapis.com/css2?family=Figtree");\n',
        },
      ],
      {noFonts: true},
    );
    // An upgrade of the package makes its module import the font stylesheet.
    const built = path.join(dir, 'node_modules/@acme/themes/dist/neutral.js');
    fs.writeFileSync(
      built,
      `import './neutral.fonts.css';\n${fs.readFileSync(built, 'utf-8')}`,
    );

    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result.status).toBe('fail');
    expect(result.message).toContain('neutral from @acme/themes');
    expect(result.fix).toContain('theme remove neutral');
    expect(result.fix).toContain('theme add neutral');
  });

  it('check 9 also lists other themes whose font families have no loader beside a self-loading fallback', async () => {
    const {dir} = await fixture([
      {
        slug: 'neutral',
        fontFamily: 'Figtree',
        fontCss:
          '@font-face { font-family: "Figtree"; src: url("./figtree.woff2"); }\n',
        noFonts: true,
      },
      {slug: 'ocean', fontFamily: 'Ocean Sans', fontCss: '/* No loader */\n'},
    ]);
    const built = path.join(dir, 'node_modules/@acme/themes/dist/neutral.js');
    fs.writeFileSync(
      built,
      `import './neutral.fonts.css';\n${fs.readFileSync(built, 'utf-8')}`,
    );

    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result.status).toBe('fail');
    expect(result.message).toContain('neutral from @acme/themes');
    expect(result.message).toContain('ocean: Ocean Sans');
  });

  it('check 9 names the way out for a default theme beside another: another default first, then back', async () => {
    const {dir} = await fixture(
      [
        {
          slug: 'neutral',
          fontFamily: 'Figtree',
          fontCss:
            '@font-face { font-family: "Figtree"; src: url("./figtree.woff2"); }\n',
        },
        {slug: 'ocean'},
      ],
      {noFonts: true},
    );
    const built = path.join(dir, 'node_modules/@acme/themes/dist/neutral.js');
    fs.writeFileSync(
      built,
      `import './neutral.fonts.css';\n${fs.readFileSync(built, 'utf-8')}`,
    );

    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result.status).toBe('fail');
    expect(result.fix).toMatch(
      /theme use ocean.*theme remove neutral.*theme add neutral.*theme use neutral/s,
    );
  });

  it('check 9 reports an intentional system-font fallback as passing', async () => {
    const {dir} = await fixture(
      [
        {
          slug: 'neutral',
          fontFamily: 'Figtree',
          fontCss:
            '@import url("https://fonts.googleapis.com/css2?family=Figtree");\n',
        },
      ],
      {noFonts: true},
    );

    const checks = await checkAppThemes(dir);
    expect(check(checks, 'theme-module')).toMatchObject({status: 'pass'});
    expect(check(checks, 'theme-fonts')).toMatchObject({
      status: 'pass',
      message: expect.stringContaining('Intentional system-font fallback'),
    });
    expect(
      fs.readFileSync(path.join(dir, 'src/astryx-themes.ts'), 'utf-8'),
    ).not.toContain('fonts.css');
  });

  it('check 9 passes when the page head links a font service stylesheet for the family, as a theme README gives it', async () => {
    const {dir} = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(dir, 'index.html'),
      '<!doctype html><html><head><link rel="preconnect" href="https://fonts.googleapis.com" /><link\n  rel="stylesheet"\n  href="https://fonts.googleapis.com/css2?family=Ocean+Sans:wght@400;700&display=swap" /></head><body><div id="root"></div></body></html>\n',
    );
    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'pass',
    });
  });

  it("check 9 names the next/font fix for a local theme in a next/font app, and keeps a package theme's <link> fix", async () => {
    const nextFontLayout = from =>
      `import {Geist} from '${from}';\nconst geist = Geist({subsets: ['latin'], variable: '--font-geist-sans'});\nexport default function RootLayout({children}) {\n  return <html className={geist.variable}><body>{children}</body></html>;\n}\n`;

    // A package theme's family is not the app's to change, so its fix stays.
    const pkg = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(pkg.dir, 'app/layout.tsx'),
      nextFontLayout('next/font/google'),
    );
    const pkgCheck = check(await checkAppThemes(pkg.dir), 'theme-fonts');
    expect(pkgCheck.status).toBe('warn');
    expect(pkgCheck.fix).toContain('fonts.googleapis.com');
    expect(pkgCheck.fix).not.toContain('next/font');

    // The app owns a local theme's family: the next/font fix replaces the
    // font stylesheet step.
    const local = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(local.dir, 'src/app/layout.tsx'),
      nextFontLayout('next/font/local'),
    );
    await themeEject('ocean', {cwd: local.dir, package: '@acme/themes'});
    await themeBuild(
      path.join(local.dir, 'src/themes/ocean/oceanTheme.ts'),
      {},
      {cwd: local.dir},
    );
    await themeAdd('ocean', {cwd: local.dir, import: true});
    const localCheck = check(await checkAppThemes(local.dir), 'theme-fonts');
    expect(localCheck.status).toBe('warn');
    expect(localCheck.fix).toContain('This app loads fonts with next/font');
    expect(localCheck.fix).toContain('docs font-setup');
    expect(localCheck.fix).not.toContain('.fonts.css');

    // A commented import is no next/font app: the stylesheet step comes back.
    write(
      path.join(local.dir, 'src/app/layout.tsx'),
      "// import {Geist} from 'next/font/local';\nexport default function RootLayout({children}) {\n  return <html><body>{children}</body></html>;\n}\n",
    );
    const plain = check(await checkAppThemes(local.dir), 'theme-fonts');
    expect(plain.fix).toContain('.fonts.css');
    expect(plain.fix).not.toContain('next/font');
  });

  it('check 9 reads a Next.js root layout, and never a commented link or a preload', async () => {
    const layout = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(layout.dir, 'app/layout.js'),
      'export default function RootLayout({children}) {\n  return (<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Ocean+Sans&display=swap" /></head><body>{children}</body></html>);\n}\n',
    );
    expect(
      check(await checkAppThemes(layout.dir), 'theme-fonts'),
    ).toMatchObject({
      status: 'pass',
    });

    const lineComment = await fixture([
      {slug: 'ocean', fontFamily: 'Ocean Sans'},
    ]);
    write(
      path.join(lineComment.dir, 'app/layout.tsx'),
      'export default function RootLayout({children}) {\n  // <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Ocean+Sans" />\n  return <html><head /><body>{children}</body></html>;\n}\n',
    );
    expect(
      check(await checkAppThemes(lineComment.dir), 'theme-fonts'),
    ).toMatchObject({status: 'warn'});

    const commented = await fixture([
      {slug: 'ocean', fontFamily: 'Ocean Sans'},
    ]);
    write(
      path.join(commented.dir, 'index.html'),
      '<!doctype html><html><head><!-- <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Ocean+Sans" /> --><link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Ocean+Sans&stylesheet" /></head></html>\n',
    );
    expect(
      check(await checkAppThemes(commented.dir), 'theme-fonts'),
    ).toMatchObject({status: 'warn'});
  });

  it('check 9 counts only a known font service, and only the families it names', async () => {
    const other = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(other.dir, 'index.html'),
      '<!doctype html><html><head><link rel="stylesheet" href="https://example.com/css2?family=Ocean+Sans" /></head></html>\n',
    );
    expect(check(await checkAppThemes(other.dir), 'theme-fonts')).toMatchObject(
      {
        status: 'warn',
      },
    );

    const wrong = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(wrong.dir, 'index.html'),
      '<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter&display=swap" /></head></html>\n',
    );
    expect(check(await checkAppThemes(wrong.dir), 'theme-fonts')).toMatchObject(
      {
        status: 'warn',
      },
    );
  });

  it('check 9 names the page file its font link goes in', async () => {
    const {dir} = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    write(
      path.join(dir, 'index.html'),
      '<!doctype html><html><head></head></html>\n',
    );
    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result).toMatchObject({status: 'warn'});
    expect(result.fix).toContain('to the <head> of index.html');
  });

  it('check 9 warns when a local theme has no font stylesheet', async () => {
    const {dir} = await fixture([{slug: 'ocean', fontFamily: 'Ocean Sans'}]);
    await themeEject('ocean', {cwd: dir, package: '@acme/themes'});
    const sourceFile = path.join(dir, 'src/themes/ocean/oceanTheme.ts');
    await themeBuild(sourceFile, {}, {cwd: dir});
    await themeAdd('ocean', {cwd: dir, import: true});

    const checks = await checkAppThemes(dir);
    expect(check(checks, 'theme-fonts')).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('Ocean Sans'),
      fix: expect.stringContaining('<slug>.fonts.css'),
    });
    expect(checks.some(item => item.status === 'fail')).toBe(false);
  });

  it('check 9 passes when a local @font-face proves the named family', async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss:
          '@font-face { font-family: "Ocean Sans"; src: url("./ocean.woff2"); }\n',
      },
    ]);
    write(path.join(packageDir, 'dist/ocean.woff2'), 'font');

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'pass',
    });
  });

  it('check 9 names the package that loads a family the font stylesheet lacks', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Inter',
        fontCss:
          '/* No font stylesheets: no installed package loads them. */\n',
      },
    ]);

    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result).toMatchObject({status: 'fail'});
    expect(result.fix).toMatch(
      /^Install the packages that load them \((npm install|pnpm add|yarn add|bun add) @fontsource\/inter\), then /,
    );
  });

  it('check 9 keeps the stylesheet step for a self-hosted family, naming no package it would guess', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Acme Sans',
        fontCss:
          '/* No font stylesheets: no installed package loads them. */\n',
      },
    ]);

    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result).toMatchObject({status: 'fail'});
    expect(result.fix).toMatch(
      /^Add the missing font stylesheet export or local <slug>\.fonts\.css, then /,
    );
    expect(result.fix).not.toContain('@fontsource/acme-sans');
  });

  it("check 9 counts a family that another added theme's font stylesheet loads, as for a theme that extends it", async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss:
          '@font-face { font-family: "Ocean Sans"; src: url("./ocean.woff2"); }\n',
      },
      {slug: 'sunset', fontFamily: 'Ocean Sans'},
    ]);

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'pass',
    });
  });

  it("check 9 reports an imported font stylesheet it cannot parse, even when another theme's stylesheet loads the family", async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss:
          '@font-face { font-family: "Ocean Sans"; src: url("./ocean.woff2"); }\n',
      },
      {
        slug: 'sunset',
        fontFamily: 'Ocean Sans',
        fontCss: '@font-face { font-family: "Ocean Sans"; src: url(\n',
      },
    ]);

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'fail',
      message: expect.stringContaining(
        'sunset: font stylesheet could not be parsed',
      ),
    });
  });

  it('check 9 still warns for a family that no font stylesheet the module imports loads, naming only that one', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss:
          '@font-face { font-family: "Ocean Sans"; src: url("./ocean.woff2"); }\n',
      },
      {slug: 'sunset', fontFamily: '"Ocean Sans", "Sunset Serif"'},
    ]);

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'warn',
      message:
        'Added themes name font families but import no font stylesheet (sunset: Sunset Serif (font stylesheet is not imported)).',
    });
  });

  it('check 9 warns when an external import cannot prove the named family', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss: '@import url("https://fonts.example/ocean.css");\n',
      },
    ]);

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('Ocean Sans'),
    });
  });

  it('check 9 passes when a font service URL names the family, as Google Fonts imports do', async () => {
    for (const fontCss of [
      "@import url('https://fonts.googleapis.com/css2?family=Ocean+Sans:wght@400;500;600;700&display=swap');\n",
      '@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400&family=Ocean+Sans&display=swap");\n',
      '@import "//fonts.googleapis.com/css?family=Roboto:400,700|Ocean+Sans:400";\n',
    ]) {
      const {dir} = await fixture([
        {slug: 'ocean', fontFamily: 'Ocean Sans', fontCss},
      ]);
      expect(
        check(await checkAppThemes(dir), 'theme-fonts'),
        fontCss,
      ).toMatchObject({
        status: 'pass',
        message:
          'Every named non-system font is loaded by an @font-face rule or a font service URL that names it.',
      });
    }
  });

  it('check 9 warns, naming it, for a family the font service URL does not name', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss:
          "@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&display=swap');\n",
      },
    ]);

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'warn',
      message:
        'The font service stylesheet each theme imports does not name ocean: Ocean Sans.',
    });
  });

  it('check 9 names the package that loads an open font the font service URL does not name', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'JetBrains Mono',
        fontCss:
          "@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&display=swap');\n",
      },
    ]);

    const result = check(await checkAppThemes(dir), 'theme-fonts');
    expect(result).toMatchObject({
      status: 'warn',
      message:
        'The font service stylesheet each theme imports does not name ocean: JetBrains Mono.',
    });
    expect(result.fix).toMatch(
      /install the packages that load them \(.*@fontsource\/jetbrains-mono\)/,
    );
  });

  it('check 9 follows a local font import, a relative file or a package stylesheet, and proves its families', async () => {
    for (const spec of [
      './ocean-faces.css',
      'ocean-faces.css',
      'url(ocean-faces.css)',
      '@fontsource/ocean-sans/index.css',
    ]) {
      const {dir, packageDir} = await fixture([
        {
          slug: 'ocean',
          fontFamily: 'Ocean Sans',
          fontCss: spec.startsWith('url(')
            ? `@import ${spec};\n`
            : `@import "${spec}";\n`,
        },
      ]);
      const faces =
        '@font-face { font-family: "Ocean Sans"; src: url("./ocean.woff2"); }\n';
      if (!spec.startsWith('@')) {
        write(path.join(packageDir, 'dist/ocean-faces.css'), faces);
        write(path.join(packageDir, 'dist/ocean.woff2'), 'font');
      } else {
        write(
          path.join(dir, 'node_modules/@fontsource/ocean-sans/package.json'),
          JSON.stringify({name: '@fontsource/ocean-sans', version: '1.0.0'}),
        );
        write(
          path.join(dir, 'node_modules/@fontsource/ocean-sans/index.css'),
          faces,
        );
      }
      expect(
        check(await checkAppThemes(dir), 'theme-fonts'),
        spec,
      ).toMatchObject({status: 'pass'});
    }
  });

  it('check 9 warns, never fails, on a local font import it cannot follow', async () => {
    const {dir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss: '@import "@fontsource/not-installed/index.css";\n',
      },
    ]);
    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('could not follow'),
    });
  });

  it('check 9 warns, never fails, when a chain of local imports runs past the files it follows', async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss: '@import "./f1.css";\n',
      },
    ]);
    for (let i = 1; i <= 22; i++)
      write(
        path.join(packageDir, `dist/f${i}.css`),
        i < 22
          ? `@import "./f${i + 1}.css";\n`
          : '@font-face { font-family: "Ocean Sans"; src: url("./o.woff2"); }\n',
      );
    write(path.join(packageDir, 'dist/o.woff2'), 'font');
    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('could not follow'),
    });
  });

  it("check 9 follows a package import from the stylesheet's real folder, as a linked install keeps it", async () => {
    const {dir, packageDir} = await fixture([
      {
        slug: 'ocean',
        fontFamily: 'Ocean Sans',
        fontCss: '@import "@fontsource/ocean-sans/index.css";\n',
      },
    ]);
    // The theme package really lives in a store folder beside its own
    // font package, and the app reaches it through a link.
    const store = path.join(dir, '.store/themes/node_modules');
    fs.mkdirSync(path.join(store, '@acme'), {recursive: true});
    fs.renameSync(packageDir, path.join(store, '@acme/themes'));
    fs.symlinkSync(path.join(store, '@acme/themes'), packageDir, 'dir');
    write(
      path.join(store, '@fontsource/ocean-sans/package.json'),
      JSON.stringify({name: '@fontsource/ocean-sans', version: '1.0.0'}),
    );
    write(
      path.join(store, '@fontsource/ocean-sans/index.css'),
      '@font-face { font-family: "Ocean Sans"; src: url("./o.woff2"); }\n',
    );
    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'pass',
    });
  });

  it('check 9 ignores __localTokenOwners metadata for custom --font-family-* localTokens', async () => {
    const {dir} = await fixture([{slug: 'ocean'}]);
    const projectCore = path.join(dir, 'node_modules/@astryxdesign/core');
    fs.rmSync(projectCore, {recursive: true, force: true});
    fs.symlinkSync(
      path.join(REPO_ROOT, 'packages/core'),
      projectCore,
      process.platform === 'win32' ? 'junction' : 'dir',
    );
    const localDir = path.join(dir, 'src/themes/xyz');
    const sourceFile = path.join(localDir, 'xyzTheme.ts');
    write(
      path.join(localDir, 'xyzTheme.doc.mjs'),
      "/** @type {import('@astryxdesign/cli/authoring').ThemeDoc} */\nexport default {type: 'theme', name: 'xyz', displayName: 'xyz', description: 'xyz theme.', maintained: true};\n",
    );
    write(
      sourceFile,
      "import {defineTheme} from '@astryxdesign/core';\nexport const xyzTheme = defineTheme({\n  name: 'xyz',\n  localTokens: {\n    '--font-family-editorial': '\"Instrument Serif\", Georgia, serif',\n  },\n});\nexport default xyzTheme;\n",
    );
    const fontFile = path.join(localDir, 'xyz.fonts.css');
    write(
      fontFile,
      '@font-face { font-family: "Instrument Serif"; src: url("./instrument-serif.woff2"); }\n',
    );
    write(path.join(localDir, 'instrument-serif.woff2'), 'font');
    await themeBuild(sourceFile, {}, {cwd: dir});
    expect(fs.readFileSync(path.join(localDir, 'xyz.js'), 'utf-8')).toContain(
      '__localTokenOwners',
    );
    await themeAdd('xyz', {cwd: dir, import: true});

    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'pass',
    });

    // The custom local token's actual font family still requires a loader.
    write(fontFile, '/* No loader */\n');
    expect(check(await checkAppThemes(dir), 'theme-fonts')).toMatchObject({
      status: 'fail',
      message:
        'Named font families have no proven loader (xyz: Instrument Serif).',
    });
  });

  it('check 10 fails on conflicting unscoped rules across added themes', async () => {
    const {dir} = await fixture([
      {slug: 'ocean', css: 'body { color: blue; }\n'},
      {slug: 'sunset', css: 'body { color: red; }\n'},
    ]);

    const result = check(await checkAppThemes(dir), 'theme-global-rules');
    expect(result).toMatchObject({status: 'fail'});
    expect(result.message).toContain('body');
  });

  it('reports one information check when the CLI manages no themes', async () => {
    const dir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-empty-'));
    dirs.push(dir);
    write(path.join(dir, 'package.json'), '{"name":"empty"}\n');

    const checks = await checkAppThemes(dir);
    expect(checks).toEqual([
      expect.objectContaining({
        id: 'theme-management',
        status: 'info',
        message: expect.stringContaining('manages no themes'),
        fix: expect.stringContaining('theme add <slug>'),
      }),
    ]);
    expect(checks[0]?.fix).not.toContain('--import');
  });

  it('reads astryx.theme from the app package when node_modules is hoisted to a workspace root', async () => {
    const root = fs.mkdtempSync(
      path.join(REPO_ROOT, '.astryx-doctor-monorepo-'),
    );
    dirs.push(root);
    write(
      path.join(root, 'package.json'),
      JSON.stringify({name: 'mono', private: true, workspaces: ['packages/*']}),
    );
    for (const name of ['@astryxdesign/core', '@astryxdesign/theme-neutral']) {
      write(
        path.join(root, 'node_modules', name, 'package.json'),
        JSON.stringify({name, version: CLI_VERSION}),
      );
    }
    const app = path.join(root, 'packages/app');
    write(
      path.join(app, 'package.json'),
      JSON.stringify({
        name: 'app',
        private: true,
        dependencies: {
          '@astryxdesign/core': CLI_VERSION,
          '@astryxdesign/theme-neutral': CLI_VERSION,
        },
        astryx: {theme: '@astryxdesign/theme-neutral'},
      }),
    );

    expect(await checkAppThemes(app)).toEqual([
      expect.objectContaining({
        id: 'theme-management',
        status: 'info',
        message: expect.stringContaining(
          'astryx.theme value "@astryxdesign/theme-neutral" remains active',
        ),
      }),
    ]);
    const doctor = runDoctor(app);
    expect(doctor.stdout).toContain('remains active');
    expect(doctor.stdout).not.toContain('no theme appears wired');
  });

  it('names an unmigrated copy without failing a project that has no module', async () => {
    const dir = fs.mkdtempSync(
      path.join(REPO_ROOT, '.astryx-doctor-unmigrated-'),
    );
    dirs.push(dir);
    write(path.join(dir, 'package.json'), '{"name":"empty"}\n');
    write(
      path.join(dir, 'src/themes/ocean/oceanTheme.ts'),
      'export const oceanTheme = {};\n',
    );

    const checks = await checkAppThemes(dir);

    expect(checks).toHaveLength(2);
    expect(checks.some(item => item.status === 'fail')).toBe(false);
    expect(checks).toContainEqual(
      expect.objectContaining({
        id: 'theme-unmigrated-copies',
        status: 'warn',
        message: expect.stringContaining('src/themes/ocean'),
        fix: expect.stringContaining('upgrade --from 0.6.4 --path . --apply'),
      }),
    );
  });
});

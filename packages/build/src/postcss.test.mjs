// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file postcss.test.mjs
 * @input The documented `postcss(rootDir)` config and its PostCSS plugin, run
 *   from an app directory that carries its own root `babel.config.js`
 * @output Proves the plugin compiles Astryx library source without the app's
 *   Babel config, while the app's own files still get it, and keeps concurrent
 *   projects' rules separate
 * @position Regression test for @astryxdesign/build's PostCSS plugin
 */

import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {postcss} = require('./config.js');

// The plugin scans installed Astryx packages through their manifests.
const libraryPackageFiles = {
  'node_modules/@astryxdesign/core/package.json': JSON.stringify({
    name: '@astryxdesign/core',
  }),
};
const LIBRARY_FILE = 'node_modules/@astryxdesign/core/src/Box/Box.tsx';
const PRODUCT_FILE = 'src/page.tsx';
/** A copy `astryx swizzle` wrote: its output folder holds the marker. */
const SWIZZLED_FILE = 'src/components/astryx/Badge/Badge.tsx';

let appDir;

function writeFixtureFiles(root, files) {
  for (const [file, contents] of Object.entries(files)) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, contents);
  }
}

/**
 * An app laid out like the documented Next.js setup: a root Babel config (here
 * one that records every file it is applied to), StyleX's Babel plugin
 * installed, one Astryx library module and one app module.
 */
beforeAll(() => {
  appDir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-postcss-')),
  );
  writeFixtureFiles(appDir, {
    'babel.config.js': [
      'module.exports = {',
      '  plugins: [',
      '    () => ({',
      '      visitor: {',
      '        Program(_, state) {',
      '          globalThis.appBabelConfigFiles?.push(state.filename);',
      '        },',
      '      },',
      '    }),',
      '  ],',
      '};',
      '',
    ].join('\n'),
    ...libraryPackageFiles,
    [LIBRARY_FILE]: [
      "import * as stylex from '@stylexjs/stylex';",
      "export const styles = stylex.create({box: {color: 'red'}, label: {color: {default: null, [stylex.when.ancestor(':hover')]: 'orange'}}});",
      '',
    ].join('\n'),
    [PRODUCT_FILE]: [
      "import * as stylex from '@stylexjs/stylex';",
      "export const styles = stylex.create({page: {color: 'blue'}, label: {color: {default: null, [stylex.when.ancestor(':focus-within')]: 'purple'}}});",
      '',
    ].join('\n'),
    'src/components/astryx/astryx-swizzle.json': JSON.stringify({
      packages: {'@astryxdesign/core': '0.0.0'},
    }),
    [SWIZZLED_FILE]: [
      "import * as stylex from '@stylexjs/stylex';",
      "export const styles = stylex.create({badge: {color: 'green'}});",
      '',
    ].join('\n'),
  });
  // The documented config names `@stylexjs/babel-plugin`, which Babel resolves
  // from the app, so install it there the way an app's devDependency would be.
  const stylexPluginDir = path.dirname(
    require.resolve('@stylexjs/babel-plugin/package.json'),
  );
  const installed = path.join(appDir, 'node_modules/@stylexjs/babel-plugin');
  fs.mkdirSync(path.dirname(installed), {recursive: true});
  fs.symlinkSync(fs.realpathSync(stylexPluginDir), installed, 'junction');
});

afterAll(() => {
  fs.rmSync(appDir, {recursive: true, force: true});
});

/** One instance of the documented config's StyleX plugin, as a dev server keeps. */
function createCompile() {
  const config = postcss(appDir);
  const options = config.plugins[require.resolve('./index.js')];
  const [compile] = require('./index.js')(options).plugins;
  return compile;
}

/** Return the CSS that replaces the stylesheet's `@stylex;` at-rule. */
async function compileStylesheet(compile, from) {
  let css = null;
  const atRule = {
    name: 'stylex',
    params: '',
    replaceWith: replacement => {
      css = replacement;
    },
  };
  const root = {walkAtRules: visit => visit(atRule)};
  await compile(root, {opts: {from}, messages: []});
  return css;
}

/** Run the configured plugin from the app directory, as `next build` does. */
async function compileApp(compile = createCompile()) {
  const cwd = process.cwd();
  process.chdir(appDir);
  try {
    return await compileStylesheet(
      compile,
      path.join(appDir, 'src/globals.css'),
    );
  } finally {
    process.chdir(cwd);
  }
}

describe('the PostCSS plugin and the app Babel config', () => {
  it("compiles Astryx source without the app's Babel config", async () => {
    globalThis.appBabelConfigFiles = [];
    try {
      const css = await compileApp();

      expect(globalThis.appBabelConfigFiles).not.toContain(
        path.join(appDir, LIBRARY_FILE),
      );
      // The app's own files still get the app's config.
      expect(globalThis.appBabelConfigFiles).toContain(
        path.join(appDir, PRODUCT_FILE),
      );
      expect(css).toMatch(/@layer astryx-base \{[^]*color:\s*red/);
      expect(css).toMatch(/@layer product \{[^]*color:\s*blue/);
    } finally {
      delete globalThis.appBabelConfigFiles;
    }
  });
});

describe('the PostCSS plugin and relations', () => {
  // `stylex.when.ancestor` prints a relation onto a bare `*`. Chromium then
  // restyles the whole subtree of an element whose hover or focus changes, for
  // every such rule in the document. Both passes key it to the rule's class.
  it("keys each relation to its rule's own class in both layers", async () => {
    const css = await compileApp();
    const layer = name => css.slice(css.indexOf(`@layer ${name} {`));
    expect(layer('astryx-base')).toMatch(
      /:hover :where\(\.astryx[a-z0-9]{5,}\)\)/,
    );
    expect(layer('product')).toMatch(
      /:focus-within :where\(\.x[a-z0-9]{5,}\)\)/,
    );
    expect(css).not.toMatch(/[\s>+~]\*\s*\)/);
  });
});

it('keeps concurrent PostCSS builds isolated by project', async () => {
  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), 'astryx-postcss-projects-'),
  );
  const plugin = require('./index.js');
  const babelPlugins = [
    [require.resolve('@stylexjs/babel-plugin'), {dev: false}],
  ];
  const styleSource = color => `import * as stylex from '@stylexjs/stylex';
export const styles = stylex.create({body: {color: '${color}'}});`;
  const compile = (productColor, libraryColor) => {
    const cwd = path.join(root, productColor);
    writeFixtureFiles(cwd, {
      ...libraryPackageFiles,
      [LIBRARY_FILE]: styleSource(libraryColor),
      [PRODUCT_FILE]: styleSource(productColor),
    });
    const [compile] = plugin({cwd, babelPlugins}).plugins;
    return compileStylesheet(compile, path.join(cwd, 'src/globals.css'));
  };
  try {
    const [orange, blue] = await Promise.all([
      compile('orange', 'red'),
      compile('blue', 'green'),
    ]);

    expect(layer(orange, 'product')).toMatch(/color:\s*orange/);
    expect(layer(orange, 'astryx-base')).toMatch(/color:\s*red/);
    expect(orange).not.toMatch(/color:\s*blue/);
    expect(orange).not.toMatch(/color:\s*green/);
    expect(layer(blue, 'product')).toMatch(/color:\s*blue/);
    expect(layer(blue, 'astryx-base')).toMatch(/color:\s*green/);
    expect(blue).not.toMatch(/color:\s*orange/);
    expect(blue).not.toMatch(/color:\s*red/);
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

describe('the PostCSS plugin and a swizzled copy', () => {
  it('compiles a module under a swizzle marker into the library layer', async () => {
    globalThis.appBabelConfigFiles = [];
    try {
      const css = await compileApp();
      const library = css.match(/@layer astryx-base \{[^]*?\n\}/)?.[0] ?? '';
      const product = css.match(/@layer product \{[^]*?\n\}/)?.[0] ?? '';
      expect(library).toMatch(/color:\s*green/);
      expect(product).not.toMatch(/color:\s*green/);
      // The library pass compiles it, with the library class prefix.
      expect(library).toMatch(/\.astryx[a-z0-9]{5,}[^{]*\{[^}]*color:\s*green/);
      expect(globalThis.appBabelConfigFiles).not.toContain(
        path.join(appDir, SWIZZLED_FILE),
      );
    } finally {
      delete globalThis.appBabelConfigFiles;
    }
  });

  it('moves an unchanged copy between layers when its marker appears or goes during a dev session', async () => {
    const marker = path.join(
      appDir,
      'src/components/astryx/astryx-swizzle.json',
    );
    const saved = fs.readFileSync(marker, 'utf-8');
    globalThis.appBabelConfigFiles = [];
    try {
      const compile = createCompile();
      const marked = await compileApp(compile);
      expect(layer(marked, 'astryx-base')).toMatch(/color:\s*green/);

      fs.rmSync(marker);
      const unmarked = await compileApp(compile);
      expect(layer(unmarked, 'product')).toMatch(/color:\s*green/);
      expect(layer(unmarked, 'astryx-base')).not.toMatch(/color:\s*green/);

      fs.writeFileSync(marker, saved);
      const remarked = await compileApp(compile);
      expect(layer(remarked, 'astryx-base')).toMatch(/color:\s*green/);
      expect(layer(remarked, 'product')).not.toMatch(/color:\s*green/);
    } finally {
      fs.writeFileSync(marker, saved);
      delete globalThis.appBabelConfigFiles;
    }
  });
});

/** The text of one `@layer` block in the emitted CSS. */
function layer(css, name) {
  return css.match(new RegExp(`@layer ${name} \\{[^]*?\\n\\}`))?.[0] ?? '';
}

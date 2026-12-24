// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file __tests__/bundle.ts
 * @input Page source that imports package modules, the directory its imports
 *   resolve from, and a NODE_ENV
 * @output The page's minified esbuild bundle and the package modules that
 *   put code in it
 * @position Test helper for the bundle tests that keep text or modules out of
 *   production pages; React, StyleX and Core stay external
 */

import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../../../..');
const srcRoot = path.resolve(__dirname, '..');

/** A bundled page: its minified text and its package source modules. */
export interface BundledPage {
  readonly text: string;
  /**
   * The package source modules with code in the bundle, as paths relative to
   * the package `src` directory, such as `marks/bar.tsx`. A module that the
   * bundler reads but tree-shakes away entirely is not listed.
   */
  readonly modules: readonly string[];
}

/**
 * Makes a bundler for one test file. The script lives inside the repo, so it
 * resolves `esbuild` by bare specifier, and under node_modules, so it is
 * ignored and swept with the install. Call `dispose` after the tests.
 */
export function createBundler(name: string): {
  bundle(
    contents: string,
    resolveDir: string,
    nodeEnv: 'development' | 'production',
  ): BundledPage;
  dispose(): void;
} {
  const workspace = mkdtempSync(
    path.join(repoRoot, 'node_modules', `.astryx-charts-${name}-`),
  );
  const script = path.join(workspace, 'bundle.mjs');
  writeFileSync(
    script,
    [
      "import {build} from 'esbuild';",
      'const [dir, contents, nodeEnv] = process.argv.slice(2);',
      'const out = await build({',
      "  stdin: {contents, resolveDir: dir, loader: 'tsx'},",
      "  bundle: true, minify: true, format: 'esm', write: false, logLevel: 'silent',",
      "  jsx: 'automatic', metafile: true,",
      "  define: {'process.env.NODE_ENV': JSON.stringify(nodeEnv)},",
      "  external: ['react', 'react-dom', 'react/jsx-runtime', '@stylexjs/stylex',",
      "    '@astryxdesign/core', '@astryxdesign/core/*'],",
      '});',
      'console.log(JSON.stringify({',
      '  text: out.outputFiles[0].text,',
      '  inputs: Object.values(out.metafile.outputs).flatMap(output =>',
      '    Object.entries(output.inputs)',
      '      .filter(([, input]) => input.bytesInOutput > 0)',
      '      .map(([file]) => file),',
      '  ),',
      '}));',
    ].join('\n'),
  );
  return {
    bundle(contents, resolveDir, nodeEnv) {
      const args = [script, resolveDir, contents, nodeEnv];
      const result = JSON.parse(
        execFileSync(process.execPath, args, {
          encoding: 'utf8',
          timeout: 120_000,
          cwd: repoRoot,
        })
          .trim()
          .split('\n')
          .pop() ?? '{}',
      ) as {text: string; inputs: string[]};
      const modules = result.inputs
        .map(input => path.relative(srcRoot, path.resolve(repoRoot, input)))
        .filter(file => !file.startsWith('..'))
        .map(file => file.split(path.sep).join('/'));
      return {text: result.text, modules};
    },
    dispose() {
      rmSync(workspace, {recursive: true, force: true});
    },
  };
}

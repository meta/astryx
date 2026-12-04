// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file marks/follow.bundle.test.ts
 * @input band(), errorBar(), line(), bar(), follow() and Chart, bundled and
 *   minified by esbuild
 *   with and without a production NODE_ENV
 * @output Fails when a production bundle carries the text of a link
 *   diagnostic, or when a development bundle loses it
 * @position Bundle evidence for the development-only link warnings
 */

import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterAll, describe, expect, it} from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../..');
// Inside the repo so the script resolves `esbuild` by bare specifier, and
// under node_modules so it is ignored and swept with the install.
const workspace = mkdtempSync(
  path.join(repoRoot, 'node_modules', '.astryx-charts-follow-bundle-'),
);
afterAll(() => {
  rmSync(workspace, {recursive: true, force: true});
});

const script = path.join(workspace, 'bundle.mjs');
writeFileSync(
  script,
  [
    "import {build} from 'esbuild';",
    'const [dir, contents, nodeEnv] = process.argv.slice(2);',
    'const out = await build({',
    "  stdin: {contents, resolveDir: dir, loader: 'tsx'},",
    "  bundle: true, minify: true, format: 'esm', write: false, logLevel: 'silent',",
    "  jsx: 'automatic',",
    "  define: {'process.env.NODE_ENV': JSON.stringify(nodeEnv)},",
    "  external: ['react', 'react-dom', 'react/jsx-runtime', '@stylexjs/stylex',",
    "    '@astryxdesign/core', '@astryxdesign/core/*'],",
    '});',
    'console.log(JSON.stringify(out.outputFiles[0].text));',
  ].join('\n'),
);

/**
 * The minified bundle of a page that renders a line, a bar, two bands and two
 * error bars. esbuild
 * sets NODE_ENV for a minified browser build unless told, so both builds name
 * it.
 */
function bundle(nodeEnv: 'development' | 'production'): string {
  const page = [
    "import {Chart} from '../Chart';",
    "import {band} from './band';",
    "import {follow} from './follow';",
    "import {line} from './line';",
    "import {bar} from './bar';",
    "import {errorBar} from './errorBar';",
    "const owner = line('v');",
    "const column = bar('w');",
    'console.log(Chart, owner, column,',
    "  band({series: follow(owner), upper: 'hi', lower: 'lo'}),",
    "  band({upper: 'hi', lower: 'lo'}),",
    "  errorBar({series: follow(column), high: 'hi', low: 'lo'}),",
    "  errorBar({high: 'hi', low: 'lo'}));",
  ].join('\n');
  const args = [script, here, page, nodeEnv];
  return JSON.parse(
    execFileSync(process.execPath, args, {encoding: 'utf8', timeout: 120_000})
      .trim()
      .split('\n')
      .pop() ?? '""',
  ) as string;
}

/** Text that only the link diagnostics use. */
const DIAGNOSTIC_TEXT = [
  'series takes follow(line).',
  'charts/band/series-not-follow-handle',
  'A band follows a series',
  'link has no resolver installed',
  'series takes follow(bar).',
  'charts/errorBar/series-not-follow-handle',
  'An error bar follows a series',
];

describe('the link diagnostics in a bundle', () => {
  it('ship in a development bundle', () => {
    const development = bundle('development');
    for (const text of DIAGNOSTIC_TEXT) {
      expect(development).toContain(text);
    }
  });

  it('leave no text in a production bundle', () => {
    const production = bundle('production');
    expect(production).toContain('link-hook');
    for (const text of DIAGNOSTIC_TEXT) {
      expect(production).not.toContain(text);
    }
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx theme build` of a theme's control edge
 * @input Theme files that set the border, the control edge, both or neither,
 *   built by the CLI against the compiled `@astryxdesign/core`
 * @output Assertions that the built stylesheet derives the control edge from
 *   the border only when the theme sets the border and not the control edge
 * @position Build evidence for `architecture:theme-compilation` INV22
 */

import {describe, it, expect, beforeAll, beforeEach, afterEach} from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import {ensureCoreBuilt} from './ensure-core-built.mjs';
import {runCli} from '../../../test-utils/run-cli.mjs';

beforeAll(() => {
  ensureCoreBuilt();
}, 200_000);

let tmpDir;
beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-build-theme-edge-'));
});
afterEach(() => {
  fs.rmSync(tmpDir, {recursive: true, force: true});
});

/** Build a theme file and read its stylesheet. */
async function build(name, tokens, extra = {}) {
  const file = path.join(tmpDir, `${name}.mjs`);
  fs.writeFileSync(
    file,
    `export default ${JSON.stringify({name, tokens, ...extra})};\n`,
  );
  const result = await runCli(
    ['theme', 'build', path.relative(tmpDir, file)],
    tmpDir,
  );
  expect(result.code, result.stderr).toBe(0);
  return fs.readFileSync(path.join(tmpDir, `${name}.css`), 'utf-8');
}

const DERIVED = '--color-border-control: var(--color-border);';

describe('theme build: the control edge follows the theme border', () => {
  it('derives the control edge from a border the theme sets', async () => {
    const css = await build('edge-border', {'--color-border': '#d0d4d9'});
    expect(css).toContain(DERIVED);
  });

  it('keeps a control edge the theme sets', async () => {
    const css = await build('edge-both', {
      '--color-border': '#d0d4d9',
      '--color-border-control': '#111111',
    });
    expect(css).not.toContain(DERIVED);
    expect(css).toContain('--color-border-control: #111111;');
  });

  it('writes no control edge for a theme that sets neither', async () => {
    const css = await build('edge-neither', {'--color-accent': '#0064e0'});
    expect(css).not.toContain('--color-border-control');
  });

  it('keeps a control edge the theme sets without a border', async () => {
    const css = await build('edge-control', {
      '--color-border-control': '#222222',
    });
    expect(css).not.toContain(DERIVED);
    expect(css).toContain('--color-border-control: #222222;');
  });

  it('derives the control edge for a seed theme whose author sets the border', async () => {
    const css = await build(
      'edge-seed',
      {'--color-border': '#d0d4d9'},
      {color: {accent: '#0064e0'}},
    );
    expect(css).toContain(DERIVED);
  });
});

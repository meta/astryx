// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx theme build` of themes and a surface marked `inverted`
 * @input Theme files built by the CLI against the compiled `@astryxdesign/core`:
 *   one whose inverted fill keeps its side, one whose fill flips with the
 *   page and has its own dark-side component rules, and one that colors the
 *   tooltip itself
 * @output Assertions that the built stylesheet matches the marked surface
 *   with the side its inverted fill takes, and leaves it out for a theme
 *   that colors the tooltip itself
 * @position Build evidence for `architecture:theme-compilation` INV23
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
  tmpDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'astryx-build-theme-inverted-'),
  );
});
afterEach(() => {
  fs.rmSync(tmpDir, {recursive: true, force: true});
});

/** Build a theme file and read its stylesheet. */
async function build(theme) {
  const file = path.join(tmpDir, `${theme.name}.mjs`);
  fs.writeFileSync(file, `export default ${JSON.stringify(theme)};\n`);
  const result = await runCli(
    ['theme', 'build', path.relative(tmpDir, file)],
    tmpDir,
  );
  expect(result.code, result.stderr).toBe(0);
  return fs.readFileSync(path.join(tmpDir, `${theme.name}.css`), 'utf-8');
}

const INVERTED = '[data-astryx-media="inverted"]';

describe('theme build with a surface marked inverted', () => {
  it('matches the marked surface with the side its dark fill keeps', async () => {
    const css = await build({
      name: 'inverted-keeps',
      tokens: {'--color-background-inverted': '#0a1317'},
    });
    expect(css).toContain(`:is([data-astryx-media="dark"], ${INVERTED})`);
  });

  it("writes a flipping theme's dark-side rules for the marked surface", async () => {
    const css = await build({
      name: 'inverted-flips',
      tokens: {
        '--color-background-inverted': ['#0a1317', '#f4f0e8'],
        '--color-on-dark': '#ffffff',
        '--color-on-light': '#111111',
      },
      onDark: {components: {button: {base: {backgroundColor: '#123456'}}}},
    });
    const darkRules = css
      .split('}')
      .filter(rule => rule.includes('background-color: #123456'));
    expect(darkRules.length).toBeGreaterThan(0);
    // Every form of the rule, the unflipped one included, names the marked
    // surface beside the dark one.
    expect(
      darkRules.every(rule =>
        rule.includes(`:is([data-astryx-media="dark"], ${INVERTED}`),
      ),
    ).toBe(true);
  });

  it('leaves the marked surface, and its color-mode blocks, to a theme that colors the tooltip itself', async () => {
    const css = await build({
      name: 'inverted-own-tooltip',
      tokens: {'--color-background-inverted': '#0a1317'},
      components: {
        tooltip: {base: {color: '#ffd166'}},
        text: {base: {'@dark': {fontSize: '22px'}}},
      },
    });
    expect(css).not.toContain(`, ${INVERTED}`);
    // Its color-mode blocks reach inside the marked surface.
    expect(css).toContain(
      `:where(:not(:scope [data-astryx-media]:not(${INVERTED}) *))`,
    );
  });
});

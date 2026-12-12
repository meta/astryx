// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file build-css.data-tokens.test.mjs
 * @input Built Core CSS and the generated compatibility view of dataVars
 * @output Proves the prebuilt stylesheet owns exactly one canonical data group,
 *   and that its lowered-scheme block repeats only `:root` values, unchanged
 * @position Distribution regression guard for spec:AST-066 FR3/FR12 and
 *   architecture:theme-compilation INV23
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {beforeAll, describe, expect, it} from 'vitest';
import {dataTokenDefaults} from '../packages/core/src/theme/domainTokens/dataTokens';
import {ensureCoreBuilt} from '../packages/cli/clients/cli/commands/ensure-core-built.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const normalize = value => value.replace(/\s+/g, '').toLowerCase();

/** The custom-property declarations of the `:root, .x` default blocks. */
function rootDeclarations(css) {
  return [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)]
    .filter(match => /^:root,\s*\.\w+$/.test(match[1].trim()))
    .flatMap(match => [...match[2].matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)]);
}

describe('prebuilt Core data variables (spec:AST-066)', () => {
  let css;
  beforeAll(async () => {
    ensureCoreBuilt();
    css = await fs.readFile(
      path.join(ROOT, 'packages/core/dist/astryx.css'),
      'utf8',
    );
  }, 180_000);

  it('defines all 56 defaults exactly once with canonical values', () => {
    expect(Object.keys(dataTokenDefaults)).toHaveLength(56);
    const declarations = rootDeclarations(css).filter(match =>
      match[1].startsWith('--color-data-'),
    );
    expect(declarations).toHaveLength(56);
    for (const [name, value] of Object.entries(dataTokenDefaults)) {
      const matches = declarations.filter(match => match[1] === name);
      expect(matches, name).toHaveLength(1);
      expect(normalize(matches[0][2]), name).toBe(normalize(value));
    }
  });

  it('re-declares, in its lowered-scheme block, only :root values, unchanged', () => {
    const root = new Map(
      rootDeclarations(css).map(match => [match[1], normalize(match[2])]),
    );
    const probe = css.indexOf('--_astryx-scheme-probe: #010203 #040506)');
    expect(probe).toBeGreaterThan(0);
    const repeated = [
      ...css
        .slice(probe)
        .matchAll(
          /(?:> body > \*|:where\(\[data-astryx-theme\]:not\(html\)\)) \{ (--[\w-]+)\s*:\s*([^;}]+);/g,
        ),
    ];
    expect(repeated.length).toBeGreaterThan(0);
    // The switches are not tokens; the switch rules set only them.
    for (const [, name, value] of repeated.filter(
      ([, name]) => !name.startsWith('--lightningcss-'),
    )) {
      expect(root.has(name), name).toBe(true);
      // Hex case is not a different value.
      expect(normalize(value).toLowerCase(), name).toBe(
        root.get(name).toLowerCase(),
      );
    }
  });

  it('uses the same layered root-plus-group-class shape as other defineVars defaults', () => {
    const layer = css.indexOf('@layer astryx-base {');
    expect(layer).toBeGreaterThan(0);
    const blocks = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
    const data = blocks.find(match =>
      match[2].includes('--color-data-categorical-blue:'),
    );
    const colors = blocks.find(match => match[2].includes('--color-accent:'));
    expect(data).toBeDefined();
    expect(colors).toBeDefined();
    expect(data.index).toBeGreaterThan(layer);
    expect(data[1].trim()).toMatch(/^:root,\s*\.\w+$/);
    expect(colors[1].trim()).toMatch(/^:root,\s*\.\w+$/);
    expect(
      css
        .slice(data.index + data[0].length)
        .trim()
        .endsWith('}'),
    ).toBe(true);
  });
});

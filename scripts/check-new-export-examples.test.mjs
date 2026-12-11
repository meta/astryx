// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import {
  findAllExportGaps,
  findNewExportGaps,
} from './check-new-export-examples.mjs';

/** @type {string[]} */
const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

/** @param {string} root @param {Record<string, string>} files */
function write(root, files) {
  for (const [file, text] of Object.entries(files)) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, text);
  }
}

/** A base that exports Button, which has no docsite example. */
const BASE = {
  'packages/core/package.json': JSON.stringify({
    name: '@astryxdesign/core',
    exports: {'.': {source: './src/index.ts'}},
  }),
  'packages/core/src/index.ts': "export * from './Button/Button';\n",
  'packages/core/src/Button/Button.tsx':
    'export function Button() { return null; }\n',
};

/** The head adds the Chip component, a constant, a type and a hook. */
const HEAD = {
  'packages/core/src/index.ts': [
    "export * from './Button/Button';",
    "export * from './Chip/Chip';",
    "export {useChip} from './Chip/useChip';",
  ].join('\n'),
  'packages/core/src/Chip/Chip.tsx': [
    'export const Chip = forwardRef(() => null);',
    "export const CHIP_SIZES = ['sm'];",
    'export type ChipProps = {};',
  ].join('\n'),
  'packages/core/src/Chip/useChip.ts': 'export function useChip() {}\n',
};

/** A base whose entry re-exports another package's Tile. */
const TILE_BASE = {
  ...BASE,
  'packages/core/src/index.ts': "export {Tile} from 'tile-kit';\n",
};

/** A base whose entry re-exports Tile from a JavaScript module. */
const JS_BASE = {
  ...BASE,
  'packages/core/src/index.ts': "export {Tile} from './legacy/a.js';\n",
  'packages/core/src/legacy/a.js': 'export function Tile() { return null; }\n',
};

/**
 * The docsite example index, as the generator writes it.
 * @param {Record<string, {isHook?: boolean, live?: number, setup?: number}>} pages
 */
const index = pages => ({
  '@astryxdesign/core': Object.fromEntries(
    Object.entries(pages).map(([name, page]) => [
      name,
      {isHook: false, live: 0, setup: 0, ...page},
    ]),
  ),
});

/**
 * Commits `base`, writes `head` over it in the working tree, and returns the
 * new exports that fail against `pages`.
 * @param {Record<string, string>} head
 * @param {Parameters<typeof index>[0]} pages
 * @param {Record<string, string>} [base]
 */
function gapsFor(head, pages, base = BASE) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-export-examples-'));
  roots.push(root);
  write(root, base);
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
  git('init', '-q');
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  write(root, head);
  return findNewExportGaps(root, git('rev-parse', 'HEAD'), index(pages)).map(
    gap => `${gap.kind} ${gap.name}: ${gap.problem.split(':')[0]}`,
  );
}

describe('new public components and hooks need a docsite example', () => {
  it('passes when each new page shows a live example', () => {
    expect(
      gapsFor(HEAD, {Chip: {live: 1}, useChip: {isHook: true, live: 2}}),
    ).toEqual([]);
  });

  it('fails a new export with no page, or a page with no example', () => {
    expect(gapsFor(HEAD, {Chip: {}})).toEqual([
      'component Chip: its docsite page has no example',
      'hook useChip: no docsite page',
    ]);
  });

  it('says when a docs file exists but gives the docsite no page', () => {
    expect(
      gapsFor(
        {
          ...HEAD,
          'packages/core/src/Chip/useChip.doc.mjs':
            "export default {name: 'useChip'};\n",
        },
        {Chip: {live: 1}},
      ),
    ).toEqual(['hook useChip: no docsite page']);
    const [gap] = (() => {
      const root = fs.mkdtempSync(
        path.join(os.tmpdir(), 'new-export-examples-'),
      );
      roots.push(root);
      write(root, {
        ...BASE,
        ...HEAD,
        'packages/core/src/Chip/useChip.doc.mjs': 'export default {};\n',
      });
      return findAllExportGaps(
        root,
        index({Chip: {live: 1}, Button: {live: 1}}),
      );
    })();
    expect(gap.problem).toContain(
      'packages/core/src/Chip/useChip.doc.mjs has none',
    );
  });

  it('exempts a new Lab export, and still fails a new Core one', () => {
    const lab = {
      'packages/lab/package.json': JSON.stringify({
        name: '@astryxdesign/lab',
        exports: {'.': {source: './src/index.ts'}},
      }),
      'packages/lab/src/index.ts': [
        "export * from './Orbit/Orbit';",
        "export {useOrbit} from './Orbit/useOrbit';",
      ].join('\n'),
      'packages/lab/src/Orbit/Orbit.tsx':
        'export function Orbit() { return null; }\n',
      'packages/lab/src/Orbit/useOrbit.ts': 'export function useOrbit() {}\n',
    };
    expect(gapsFor({...HEAD, ...lab}, {Chip: {live: 1}})).toEqual([
      'hook useChip: no docsite page',
    ]);
  });

  it('accepts a setup example for a component, never for a hook', () => {
    expect(
      gapsFor(HEAD, {Chip: {setup: 1}, useChip: {isHook: true, setup: 1}}),
    ).toEqual(['hook useChip: its docsite page has no example']);
  });

  it('ignores a new name for an existing export and an existing gap', () => {
    expect(
      gapsFor(
        {
          'packages/core/src/index.ts':
            "export * from './Button/Button';\nexport {Button as LegacyButton} from './Button/Button';\n",
        },
        {},
      ),
    ).toEqual([]);
  });

  it('fails a new name for a same-named export from a second package', () => {
    expect(
      gapsFor(
        {
          'packages/core/src/index.ts':
            "export {Tile} from 'tile-kit';\nexport {Tile as Card} from 'card-kit';\n",
        },
        {},
        TILE_BASE,
      ),
    ).toEqual(['component Card: no docsite page']);
  });

  it('ignores a new name for the same package export in another entry', () => {
    expect(
      gapsFor(
        {
          'packages/core/package.json': JSON.stringify({
            name: '@astryxdesign/core',
            exports: {
              '.': {source: './src/index.ts'},
              './Extra': {source: './src/Extra/index.ts'},
            },
          }),
          'packages/core/src/Extra/index.ts':
            "export {Tile as Tiles} from 'tile-kit';\n",
        },
        {},
        TILE_BASE,
      ),
    ).toEqual([]);
  });

  it('ignores the same package export imported, then exported in another entry', () => {
    expect(
      gapsFor(
        {
          'packages/core/package.json': JSON.stringify({
            name: '@astryxdesign/core',
            exports: {
              '.': {source: './src/index.ts'},
              './Extra': {source: './src/Extra/index.ts'},
            },
          }),
          'packages/core/src/Extra/index.ts':
            "import {Tile} from 'tile-kit';\nexport {Tile as Tiles};\n",
        },
        {},
        TILE_BASE,
      ),
    ).toEqual([]);
  });

  it('leaves a star re-export of a JavaScript module to review', () => {
    expect(
      gapsFor(
        {
          'packages/core/src/index.ts':
            "export * from './Button/Button';\nexport * from './legacy/widget.js';\n",
          'packages/core/src/legacy/widget.js':
            'export function Widget() { return null; }\n',
        },
        {},
      ),
    ).toEqual([]);
  });

  it('leaves a re-export from a JavaScript module to review', () => {
    expect(
      gapsFor(
        {
          'packages/core/src/index.ts':
            "export {Tile} from './legacy/a.js';\nexport {Tile as Card} from './legacy/b.js';\n",
          'packages/core/src/legacy/b.js':
            'export function Tile() { return null; }\n',
        },
        {},
        JS_BASE,
      ),
    ).toEqual([]);
  });

  it('leaves a new name for a base JavaScript export to review', () => {
    expect(
      gapsFor(
        {
          'packages/core/package.json': JSON.stringify({
            name: '@astryxdesign/core',
            exports: {
              '.': {source: './src/index.ts'},
              './Extra': {source: './src/Extra/index.ts'},
            },
          }),
          'packages/core/src/Extra/index.ts': [
            "export {Tile as Tiles} from '../legacy/a';",
            "export {Tile as Tile2} from '../Extra/../legacy/a.js';",
          ].join('\n'),
        },
        {},
        JS_BASE,
      ),
    ).toEqual([]);
  });

  it('reads only the package modules, at the base and the head alike', () => {
    expect(
      gapsFor(
        {
          'packages/core/src/index.ts':
            "export * from './Button/Button';\nexport {Ring} from '../../lab/src/Ring/Ring';\n",
          'packages/lab/src/Ring/Ring.tsx':
            'export function Ring() { return null; }\n',
        },
        {},
      ),
    ).toEqual([]);
  });

  it('reads every exports entry with a source except ./internal/*', () => {
    expect(
      gapsFor(
        {
          'packages/core/package.json': JSON.stringify({
            name: '@astryxdesign/core',
            exports: {
              '.': {source: './src/index.ts'},
              './Layer': {source: './src/Layer/index.ts'},
              './internal/touch': {source: './src/internal/touch.ts'},
            },
          }),
          'packages/core/src/Layer/index.ts':
            'export function useLayerDismissal() {}\n',
          'packages/core/src/internal/touch.ts':
            'export function useTouchInternal() {}\n',
        },
        {},
      ),
    ).toEqual(['hook useLayerDismissal: no docsite page']);
  });

  it('lists every public component and hook with no example', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'new-export-examples-'));
    roots.push(root);
    write(root, {...BASE, ...HEAD});
    expect(
      findAllExportGaps(root, index({Chip: {live: 1}})).map(
        gap => `${gap.kind} ${gap.name}`,
      ),
    ).toEqual(['component Button', 'hook useChip']);
  });
});

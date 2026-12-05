// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for strip-shipped-comments.mjs: the published CLI ships its code
 * without the maintainer comments outside functions and classes, runs the same
 * program, and the checkout gets every file back.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterEach, describe, expect, it} from 'vitest';
import {
  KEPT_ORIGINALS,
  ORIGINALS,
  restoreOriginals,
  sameTree,
  shippedCode,
  stripComments,
  stripPackage,
  stripThen,
} from './strip-shipped-comments.mjs';
import {parse} from '@babel/parser';

const CLI_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

/** @param {string} text */
const program = text =>
  parse(text, {sourceType: 'module', attachComment: false}).program;

const SOURCE = `#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A module.
 */

import x from './x.mjs'; // why x

/** The answer. */
export const answer = /** @type {number} */ (42);

/**
 * Adds.
 * @param {number} a
 */
export function add(a) {
  // inside a function: String(add) shows it
  return a + /* one */ 1;
}

export class Box {
  /** kept with the class */
  size = 1;
}
const y = 1;/* a */const z = 2; // trailing
`;

/** Comments a tool reads, or a license keeps, each outside any function. */
const KEPT = [
  '/**\n * Copyright (c) Someone.\n *\n * Licensed under MIT.\n */',
  '/* Copyright 2026 Someone */',
  '/// Copyright 2026 Someone',
  '/*-\n * Copyright (c) Someone.\n */',
  '/*! a bundle banner */',
  '//! a legal note',
  '/** Built from x. @copyright Someone */',
  '/* eslint-disable-next-line no-console */',
  '/* eslint-disable-line no-console */',
  '/** @license MIT */',
  '/** Built from x. @preserve */',
  '/*#__PURE__*/',
  '/* @__PURE__ */',
  '/* @__NO_SIDE_EFFECTS__ */',
  '/* #__NO_SIDE_EFFECTS__ */',
  '// #__PURE__',
  '// @__NO_SIDE_EFFECTS__',
  '/** @__PURE__ */',
  '/* #__PURE__ keeps the call */',
  '/* webpackIgnore: true */',
  '/* webpackChunkName: "x" */',
  '// webpackIgnore: true',
  '/** webpackIgnore: true */',
  '/* @vite-ignore */',
  '// @vite-ignore',
  '/// <reference types="node" />',
  '// eslint-disable-next-line no-console',
  '/* eslint-disable */',
  '/* eslint-enable */',
  '/* eslint-env node */',
  '// eslint-disable-line no-console',
  '/* global window */',
  '/* globals window, document */',
  '/* exported answer */',
  '/* eslint no-console: off */',
  '// @ts-check',
  '// @ts-expect-error',
  '// @ts-nocheck',
  '// @ts-ignore',
  '/// @ts-check',
  '/// @ts-expect-error',
  '// prettier-ignore',
  '/* istanbul ignore next */',
  '/* c8 ignore next */',
  '/** @jsxImportSource react */',
  '/** @jsx h */',
  '/** @jsxRuntime classic */',
  '/** @jsxFrag Fragment */',
  '/**\n * @jsxImportSource preact\n */',
  '/** @format */',
  '/**\n * @prettier\n */',
  '//# sourceMappingURL=x.js.map',
  '/*# sourceMappingURL=x.js.map */',
  '//# sourceURL=x.js',
  '/*# sourceURL=x.js */',
  '//@ sourceMappingURL=x.js.map',
];

/** Maintainer comments that name a directive later in their text, so they go. */
const NAMING = [
  '// Run eslint --fix after editing this list.',
  '/** Writes a copyright header into each file. */',
  '// Tests use @ts-expect-error to prove this type fails.',
  '/* A note on @__PURE__ markers in the bundle. */',
  '// eslint runs in CI on this file.',
  '// global state for the run',
  '/**\n * Uses @ts-expect-error to prove the type fails.\n */',
];

describe('stripComments', () => {
  const {text, removed} = stripComments(SOURCE);

  it('takes out the comments outside functions and classes', () => {
    expect(removed).toBe(7);
    for (const gone of [
      '@file A module',
      'why x',
      'The answer.',
      '@type {number}',
      'Adds.',
      '/* a */',
      'trailing',
    ]) {
      expect(text).not.toContain(gone);
    }
  });

  it('keeps the license line and everything inside functions and classes', () => {
    expect(text.startsWith('#!/usr/bin/env node\n// Copyright (c) Meta')).toBe(
      true,
    );
    expect(text).toContain('// inside a function: String(add) shows it');
    expect(text).toContain('a + /* one */ 1');
    expect(text).toContain('/** kept with the class */');
  });

  it('keeps each license note and comment a tool reads, at the top level', () => {
    for (const comment of KEPT) {
      const source = `${comment}\nexport const a = 1;\n`;
      expect(stripComments(source).text, comment).toBe(source);
    }
  });

  it('takes out these maintainer comments, which mention a directive but are not one', () => {
    for (const comment of NAMING) {
      const source = `${comment}\nexport const a = 1;\n`;
      // Only the comment's own line breaks stay.
      const breaks = comment.replace(/[^\n]/g, '');
      expect(stripComments(source).text, comment).toBe(
        `${breaks}\nexport const a = 1;\n`,
      );
    }
  });

  it('keeps every line number and the same program', () => {
    expect(text.split('\n').length).toBe(SOURCE.split('\n').length);
    expect(text.split('\n').indexOf('export function add(a) {')).toBe(
      SOURCE.split('\n').indexOf('export function add(a) {'),
    );
    expect(text).toContain('const y = 1; const z = 2;\n');
    expect(sameTree(program(SOURCE), program(text))).toBe(true);
    const separators = 'a = 1; /* x\u2028y */\nb = 2;\n';
    expect(stripComments(separators).text).toBe('a = 1;\u2028\nb = 2;\n');
  });

  it('tells programs apart, wherever each sits in its text', () => {
    expect(sameTree(program('a = 1;'), program('\n\n  a   =   1 ;'))).toBe(
      true,
    );
    expect(sameTree(program('a = 1;'), program('a = 2;'))).toBe(false);
    expect(sameTree(program('a = 1;'), program('a = (1);'))).toBe(false);
  });

  it('leaves a file with nothing to take out as it is', () => {
    const plain = 'export const a = () => {\n  // kept\n};\n';
    expect(stripComments(plain)).toEqual({text: plain, removed: 0});
  });

  it('leaves a typedef module, whose only statement is export {}, as it is', () => {
    const typedefs =
      '/** @typedef {{a: number}} A */\n\n/** @typedef {{b: string}} B */\nexport {};\n';
    expect(stripComments(typedefs)).toEqual({text: typedefs, removed: 0});
    expect(
      stripComments('/** @typedef {number} A */\nexport const a = 1;\n').text,
    ).toBe('\nexport const a = 1;\n');
  });
});

describe('stripPackage', () => {
  /** @type {string[]} */
  const made = [];
  afterEach(() => {
    for (const dir of made.splice(0)) {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  /** Files that ship whole, each with a maintainer comment. */
  const WHOLE = {
    'api/code.doc.mjs': '/** A doc note. */\nexport const docs = {};\n',
    'api/code.doc.zh.mjs':
      '/** A translation note. */\nexport const docs = {};\n',
    'api/code.type.mjs': '/** @typedef {{a: number}} Thing */\nexport {};\n',
    'api/types.ts': '/** A type note. */\nexport type Thing = {a: number};\n',
    'assets/template.mjs': '/** A template note. */\nexport const t = 1;\n',
  };

  /** A package with a code file and the files that ship whole. */
  function standIn() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-strip-'));
    made.push(dir);
    const write = (/** @type {string} */ rel, /** @type {string} */ text) => {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), {recursive: true});
      fs.writeFileSync(path.join(dir, rel), text);
    };
    write(
      'package.json',
      JSON.stringify({
        name: 'stand-in',
        version: '1.0.0',
        files: ['api', 'assets'],
      }),
    );
    write('api/code.mjs', '/** A note. */\nexport const a = 1;\n');
    for (const [rel, text] of Object.entries(WHOLE)) write(rel, text);
    const old = new Date('2026-01-02T03:04:05Z');
    fs.utimesSync(path.join(dir, 'api/code.mjs'), old, old);
    return dir;
  }

  it('strips only shipped code, then puts the originals back with their times', () => {
    const dir = standIn();
    const before = fs.statSync(path.join(dir, 'api/code.mjs')).mtimeMs;
    expect(stripPackage(dir).files).toBe(1);
    expect(fs.readFileSync(path.join(dir, 'api/code.mjs'), 'utf8')).toBe(
      '\nexport const a = 1;\n',
    );
    for (const [rel, text] of Object.entries(WHOLE)) {
      expect(fs.readFileSync(path.join(dir, rel), 'utf8'), rel).toBe(text);
    }
    expect(
      fs.existsSync(path.join(dir, ORIGINALS, 'files', 'api/code.mjs')),
    ).toBe(true);
    expect(restoreOriginals(dir)).toEqual({restored: 1, kept: []});
    expect(fs.readFileSync(path.join(dir, 'api/code.mjs'), 'utf8')).toBe(
      '/** A note. */\nexport const a = 1;\n',
    );
    expect(fs.statSync(path.join(dir, 'api/code.mjs')).mtimeMs).toBe(before);
    expect(fs.existsSync(path.join(dir, ORIGINALS))).toBe(false);
  });

  it.skipIf(process.platform === 'win32')(
    "keeps each file's mode when it strips and puts files back",
    () => {
      const dir = standIn();
      const file = path.join(dir, 'api/code.mjs');
      fs.chmodSync(file, 0o755);
      stripPackage(dir);
      expect(fs.statSync(file).mode & 0o777).toBe(0o755);
      restoreOriginals(dir);
      expect(fs.statSync(file).mode & 0o777).toBe(0o755);
      expect(fs.readFileSync(file, 'utf8')).toBe(
        '/** A note. */\nexport const a = 1;\n',
      );
    },
  );

  it('leaves a file changed after the strip as it is, and keeps its original aside', () => {
    const dir = standIn();
    stripPackage(dir);
    // An edit, or another branch's file, after a pack that stopped.
    fs.writeFileSync(path.join(dir, 'api/code.mjs'), 'export const a = 2;\n');
    expect(restoreOriginals(dir)).toEqual({
      restored: 0,
      kept: ['api/code.mjs'],
    });
    expect(fs.readFileSync(path.join(dir, 'api/code.mjs'), 'utf8')).toBe(
      'export const a = 2;\n',
    );
    const [stamp] = fs.readdirSync(path.join(dir, KEPT_ORIGINALS));
    expect(
      fs.readFileSync(
        path.join(dir, KEPT_ORIGINALS, stamp, 'api/code.mjs'),
        'utf8',
      ),
    ).toBe('/** A note. */\nexport const a = 1;\n');
    expect(fs.existsSync(path.join(dir, ORIGINALS))).toBe(false);
  });

  it('puts every original back when the step after the strip fails', () => {
    const dir = standIn();
    const failed = stripThen(dir, ({files}) => {
      expect(files).toBe(1);
      return 2;
    });
    expect(failed).toMatchObject({status: 2, restored: 1, kept: []});
    expect(fs.readFileSync(path.join(dir, 'api/code.mjs'), 'utf8')).toBe(
      '/** A note. */\nexport const a = 1;\n',
    );
    expect(fs.existsSync(path.join(dir, ORIGINALS))).toBe(false);
    // A step stopped by a signal (no status) puts them back too.
    expect(stripThen(dir, () => null)).toMatchObject({status: 1, restored: 1});
    // A step that passes leaves the stripped files for the tarball.
    expect(stripThen(dir, () => 0).status).toBe(0);
    expect(fs.readFileSync(path.join(dir, 'api/code.mjs'), 'utf8')).toBe(
      '\nexport const a = 1;\n',
    );
    restoreOriginals(dir);
  });

  it('puts nothing back from a record it cannot read, and keeps every original aside', () => {
    const dir = standIn();
    stripPackage(dir);
    fs.writeFileSync(path.join(dir, ORIGINALS, 'stripped.json'), '{"api/co');
    expect(restoreOriginals(dir)).toEqual({
      restored: 0,
      kept: ['api/code.mjs'],
    });
    const [stamp] = fs.readdirSync(path.join(dir, KEPT_ORIGINALS));
    expect(
      fs.readFileSync(
        path.join(dir, KEPT_ORIGINALS, stamp, 'api/code.mjs'),
        'utf8',
      ),
    ).toBe('/** A note. */\nexport const a = 1;\n');
  });

  it('gets the originals back first after a pack that stopped, so none is lost', () => {
    const dir = standIn();
    stripPackage(dir);
    // A second pack before postpack ran: the originals kept are the real ones.
    stripPackage(dir);
    restoreOriginals(dir);
    expect(fs.readFileSync(path.join(dir, 'api/code.mjs'), 'utf8')).toBe(
      '/** A note. */\nexport const a = 1;\n',
    );
  });
});

describe('the package scripts', () => {
  it('put back what a stopped pack left before the declarations read the comments', () => {
    const {scripts} = JSON.parse(
      fs.readFileSync(path.join(CLI_ROOT, 'package.json'), 'utf8'),
    );
    expect(scripts.prepack.split(' && ')).toEqual([
      'node scripts/strip-shipped-comments.mjs --clean',
      'pnpm sync:api-types',
      'node scripts/strip-shipped-comments.mjs --then prepack:stores',
    ]);
    // Every generator runs inside the strip's step, so a failure puts the
    // comments back.
    expect(scripts['prepack:stores']).toMatch(
      /^node scripts\/generate-official-packages\.mjs && .* && node scripts\/generate-build-id\.mjs$/,
    );
    // The stores are cleaned even when a file was set aside, which fails
    // the last step on purpose.
    expect(scripts.postpack.split(' && ').at(-1)).toBe(
      'node scripts/strip-shipped-comments.mjs --clean',
    );
    expect(scripts.postpack.match(/strip-shipped-comments/g)).toHaveLength(1);
  });
});

describe("this CLI's shipped code", () => {
  it('strips to the same program, keeping every function and class as written', () => {
    const files = shippedCode(CLI_ROOT);
    expect(files.length).toBeGreaterThan(400);
    let removed = 0;
    for (const rel of files) {
      // stripComments throws when the result is not the same program.
      removed += stripComments(
        fs.readFileSync(path.join(CLI_ROOT, rel), 'utf8'),
        rel,
      ).removed;
    }
    expect(removed).toBeGreaterThan(1000);
    expect(files.some(rel => rel.includes('__fixtures__'))).toBe(false);
    // Parsing every shipped file twice takes seconds on a busy machine.
  }, 120_000);
});

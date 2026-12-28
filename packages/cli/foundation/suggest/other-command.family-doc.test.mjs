// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The not-found hint names Core components whose own doc the component
 * lookup opens without a same-stem `.tsx` file (family docs and doc-only
 * subcomponents), while keeping hook docs under `astryx hook`.
 *
 * @input a made-up Core folder with family, doc-only and hook docs, plus the
 *   repository's real Core
 * @output assertions on findOtherCommand, template and docs not-found hints
 * @position foundation/suggest/ beside the module it tests
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {docs} from '../../api/docs/docs.mjs';
import {template} from '../../api/template/template.mjs';
import {REPO_ROOT} from '../../test-utils/repo-root.mjs';
import {findOtherCommand} from './other-command.mjs';

const SLOW = 30_000;

/** @type {string} */
let root;
/** @type {string} */
let coreDir;

/**
 * @param {string} rel
 * @param {string} text
 */
function write(rel, text) {
  const file = path.join(coreDir, 'src', rel);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, text);
}

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-family-doc-'));
  coreDir = path.join(root, 'core');
  fs.writeFileSync(path.join(root, 'package.json'), '{"name":"app"}');
  write('Zinnet/Zinnet.doc.mjs', "export const docs = {name: 'Zinnet'};\n");
  write('Zinnet/ZinnetPane.tsx', 'export function ZinnetPane() {}\n');
  write(
    'Zinnet/ZinnetPane.doc.mjs',
    "export const docs = {name: 'ZinnetPane'};\n",
  );
  write(
    'Zinnet/ZinnetItem.doc.mjs',
    "export const docs = {name: 'ZinnetItem'};\n",
  );
  write(
    'Zinnet/ZinnetSub/ZinnetSub.doc.mjs',
    "export const docs = {name: 'ZinnetSub'};\n",
  );
  write(
    'Zinnet/useZinnet.doc.mjs',
    "export const docs = {name: 'useZinnet', params: [], returns: []};\n",
  );
  write(
    'Zinnet/createZinnet.doc.mjs',
    "export const docs = {name: 'createZinnet', params: [], returns: []};\n",
  );
  write(
    'hooks/customHook.doc.mjs',
    "export const docs = {name: 'customHook', params: [], returns: []};\n",
  );
  // `astryx component XDSZinnetPart` strips the prefix and opens ZinnetPart.
  write(
    'Zinnet/XDSZinnetPart.doc.mjs',
    "export const docs = {name: 'XDSZinnetPart'};\n",
  );
  write(
    'Zinnet/ZinnetPart.doc.mjs',
    "export const docs = {name: 'ZinnetPart'};\n",
  );
  write(
    'Zinnet/use2DZinnet.doc.mjs',
    "export const docs = {name: 'use2DZinnet', params: [], returns: []};\n",
  );
  write('Quorl/QuorlBar.tsx', 'export function QuorlBar() {}\n');
});

afterAll(() => fs.rmSync(root, {recursive: true, force: true}));

describe('a family or doc-only component doc', () => {
  it('is named by a docs miss for the family', async () => {
    const found = await findOtherCommand('zinnet', {
      from: 'docs',
      cwd: root,
      coreDir,
    });
    expect(found?.hint.name).toBe('astryx component Zinnet');
  });

  it('names a doc-only component in a parent or nested folder', async () => {
    for (const [typed, expected] of [
      ['ZinnetItem', 'astryx component ZinnetItem'],
      ['zinnet-item', 'astryx component ZinnetItem'],
      ['ZinnetSub', 'astryx component ZinnetSub'],
    ]) {
      const found = await findOtherCommand(typed, {
        from: 'template',
        cwd: root,
        coreDir,
      });
      expect(found?.hint).toEqual({
        name: expected,
        reason: 'a component, not a template',
      });
    }
  });

  it('keeps hook docs under hook, not component', async () => {
    for (const [typed, expected] of [
      ['useZinnet', 'astryx hook useZinnet'],
      ['createZinnet', 'astryx hook createZinnet'],
      ['customHook', 'astryx hook customHook'],
    ]) {
      const found = await findOtherCommand(typed, {
        from: 'template',
        cwd: root,
        coreDir,
      });
      expect(found?.hint).toEqual({
        name: expected,
        reason: 'a hook, not a template',
      });
    }
  });

  it('skips a doc stem the component lookup would not open by that name', async () => {
    for (const typed of ['XDSZinnetPart', 'use2DZinnet']) {
      const found = await findOtherCommand(typed, {
        from: 'template',
        cwd: root,
        coreDir,
      });
      expect(found?.hint.name).not.toBe(`astryx component ${typed}`);
    }
  });

  it('needs the folder to have its own doc', async () => {
    const found = await findOtherCommand('Quorl', {
      from: 'docs',
      cwd: root,
      coreDir,
    });
    expect(found).toBeNull();
  });
});

describe('real Core doc-only components and hooks', () => {
  /** @param {Promise<unknown>} read */
  const failure = read =>
    read.then(
      () => {
        throw new Error('the lookup resolved');
      },
      error => error,
    );

  it(
    'suggests astryx component for doc-only Core components on template and docs misses',
    async () => {
      const tplItem = await failure(
        template('ContextMenuItem', {cwd: REPO_ROOT}),
      );
      expect(tplItem.code).toBe('ERR_UNKNOWN_TEMPLATE');
      expect(tplItem.suggestions).toContainEqual({
        name: 'astryx component ContextMenuItem',
        reason: 'a component, not a template',
      });

      const docItem = await failure(
        docs('ContextMenuItem', undefined, {cwd: REPO_ROOT}),
      );
      expect(docItem.code).toBe('ERR_UNKNOWN_TOPIC');
      expect(docItem.suggestions).toContainEqual({
        name: 'astryx component ContextMenuItem',
        reason: 'a component, not a docs topic',
      });

      const tplToken = await failure(
        template('ChatComposerTokenElement', {cwd: REPO_ROOT}),
      );
      expect(tplToken.code).toBe('ERR_UNKNOWN_TEMPLATE');
      expect(tplToken.suggestions).toContainEqual({
        name: 'astryx component ChatComposerTokenElement',
        reason: 'a component, not a template',
      });
    },
    SLOW,
  );

  it(
    'still suggests astryx hook for a hook doc in a component folder',
    async () => {
      const error = await failure(template('useToast', {cwd: REPO_ROOT}));
      expect(error.code).toBe('ERR_UNKNOWN_TEMPLATE');
      expect(error.suggestions[0]).toEqual({
        name: 'astryx hook useToast',
        reason: 'a hook, not a template',
      });
      expect(
        error.suggestions.some(
          (/** @type {{name: string}} */ s) =>
            s.name === 'astryx component useToast',
        ),
      ).toBe(false);
    },
    SLOW,
  );
});

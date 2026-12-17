// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The not-found hint points at `astryx hook` for a `create…` factory
 * the hook list shows beside its own `use…` hook (createAnimator beside
 * useAnimator), since `hook <name>` opens it.
 *
 * @input a made-up Core with a hook and its factory, plus the repository's
 *   real Core
 * @output assertions on findOtherCommand, on the template and docs
 *   not-found errors, and on the unknown-command entry
 * @position foundation/suggest/ beside the module it tests
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {docs} from '../../api/docs/docs.mjs';
import {findEntry} from '../../clients/cli/lib/unknown-command.mjs';
import {template} from '../../api/template/template.mjs';
import {REPO_ROOT} from '../../test-utils/repo-root.mjs';
import {findOtherCommand} from './other-command.mjs';

const SLOW = 30_000;

/** @type {string} */
let root;
/** @type {string} */
let coreDir;

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-factory-hook-'));
  coreDir = path.join(root, 'core');
  const dir = path.join(coreDir, 'src', 'zinnet');
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(
    path.join(dir, 'useZinnet.doc.mjs'),
    "export default {\n  name: 'useZinnet',\n  category: 'interaction',\n};\n",
  );
  fs.writeFileSync(
    path.join(dir, 'createZinnet.doc.mjs'),
    "export default {\n  name: 'createZinnet',\n  relatedHooks: ['useZinnet'],\n  category: 'interaction',\n};\n",
  );
});

afterAll(() => fs.rmSync(root, {recursive: true, force: true}));

describe('a factory beside its own hook', () => {
  it('is named by a template or docs miss, as its hook is', async () => {
    for (const [typed, from, reason] of [
      ['createZinnet', 'template', 'a hook, not a template'],
      ['createZinnet', 'docs', 'a hook, not a docs topic'],
      ['useZinnet', 'template', 'a hook, not a template'],
    ]) {
      const found = await findOtherCommand(typed, {from, cwd: root, coreDir});
      expect(found?.hint).toEqual({name: `astryx hook ${typed}`, reason});
    }
  });
});

describe('real Core factories', () => {
  /** @param {Promise<unknown>} read */
  const failure = read =>
    read.then(
      () => {
        throw new Error('the lookup resolved');
      },
      error => error,
    );

  it(
    'point template and docs misses at astryx hook',
    async () => {
      for (const name of [
        'createAnimator',
        'createDragToSnapPoints',
        'createPanGesture',
      ]) {
        const tpl = await failure(template(name, {cwd: REPO_ROOT}));
        expect(tpl.code).toBe('ERR_UNKNOWN_TEMPLATE');
        expect(tpl.suggestions[0]).toEqual({
          name: `astryx hook ${name}`,
          reason: 'a hook, not a template',
        });
      }
      const topic = await failure(
        docs('createPanGesture', undefined, {cwd: REPO_ROOT}),
      );
      expect(topic.code).toBe('ERR_UNKNOWN_TOPIC');
      expect(topic.suggestions[0]).toEqual({
        name: 'astryx hook createPanGesture',
        reason: 'a hook, not a docs topic',
      });
      // An unknown command that is a factory's name runs it with `hook`.
      expect(await findEntry('createAnimator')).toEqual({
        command: 'hook',
        name: 'createAnimator',
      });
    },
    SLOW,
  );
});

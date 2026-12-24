// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the integration docs spelling check: the name index's
 * words of each doc let a doc go unread only when it cannot spell the name,
 * so the answer, in order, is the docs a full read of every folder gives.
 *
 * @input two integration docs folders with docs that spell names with
 *   spaces, hyphens and mixed case, a subfolder listed between two docs
 * @output assertions on integrationsDocsSpelling against
 *   integrationDocsSpelling
 * @position foundation/discovery/ beside the module it tests
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {
  coreFilesNaming,
  coreNameLines,
  foldEntryName,
  integrationDocsSpelling,
  integrationsDocsSpelling,
} from './entry-name-files.mjs';
import {hintNameIndex} from '../suggest/name-index.mjs';

/** @type {string} */
let root;
/** @type {Array<string | undefined>} */
let dirs;
/** @type {import('../suggest/name-index.mjs').NameIndex['docs']} */
let indexes;

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-docs-spelling-'));
  const one = path.join(root, 'one');
  const two = path.join(root, 'two');
  fs.mkdirSync(path.join(one, 'nested'), {recursive: true});
  fs.mkdirSync(path.join(two, 'node_modules'), {recursive: true});
  fs.writeFileSync(
    path.join(one, 'guide.doc.mjs'),
    "export default {name: 'quoxle-guide', title: 'Quoxle Guide'};\n",
  );
  fs.writeFileSync(
    path.join(one, 'nested', 'setup.doc.mjs'),
    "export default {name: 'set up_now', text: 'see wobble$x and -zeta'};\n",
  );
  fs.writeFileSync(
    path.join(one, 'zz-more.doc.mjs'),
    "export default {name: 'quoxle-more', title: 'More quoxle'};\n",
  );
  fs.writeFileSync(path.join(one, 'notes.txt'), 'glimmer panel\n');
  fs.writeFileSync(
    path.join(two, 'panel.doc.ts'),
    "export default {name: 'Glimmer  Panel'};\n",
  );
  fs.writeFileSync(
    path.join(two, 'node_modules', 'hidden.doc.mjs'),
    "export default {name: 'hidden-topic'};\n",
  );
  dirs = [one, undefined, two, path.join(root, 'missing')];
  indexes = (
    await hintNameIndex(
      process.cwd(),
      null,
      dirs.map(docs => ({docs})),
    )
  ).docs;
});

afterAll(() => {
  fs.rmSync(root, {recursive: true, force: true});
});

describe('integrationsDocsSpelling', () => {
  it('lists the docs a full read of every folder lists', () => {
    for (const typed of [
      'quoxle-guide',
      'QuoxleGuide',
      'quoxle',
      'guide',
      'glimmer panel',
      'glimmerpanel',
      'set up_now',
      'setup_now',
      'up_now',
      'wobble',
      'zeta',
      'hidden-topic',
      'quoxleguides',
      'uoxleguide',
      'wobble$x',
      'zorblet',
    ]) {
      const wanted = foldEntryName(typed);
      expect(integrationsDocsSpelling(dirs, indexes, wanted), typed).toEqual(
        dirs.flatMap(dir => integrationDocsSpelling(dir, wanted)),
      );
    }
  });

  it('finds a name spelled across words, and none no doc spells', () => {
    expect(integrationsDocsSpelling(dirs, indexes, 'quoxleguide')).toEqual([
      path.join(root, 'one', 'guide.doc.mjs'),
    ]);
    expect(integrationsDocsSpelling(dirs, indexes, 'glimmerpanel')).toEqual([
      path.join(root, 'two', 'panel.doc.ts'),
    ]);
    expect(integrationsDocsSpelling(dirs, indexes, 'zorblet')).toEqual([]);
    expect(integrationsDocsSpelling(dirs, indexes, 'hiddentopic')).toEqual([]);
  });
});

describe('coreFilesNaming', () => {
  it('counts a doc-only component file toward component tops while keeping hook matching', () => {
    const index = coreNameLines([
      {
        rel: '',
        entries: [
          {name: 'ContextMenu', isDir: true},
          {name: 'Toast', isDir: true},
        ],
      },
      {
        rel: 'ContextMenu',
        entries: [
          {name: 'ContextMenu.tsx', isDir: false},
          {name: 'ContextMenu.doc.mjs', isDir: false},
          {name: 'ContextMenuItem.doc.mjs', isDir: false},
        ],
      },
      {
        rel: 'Toast',
        entries: [{name: 'useToast.doc.mjs', isDir: false}],
      },
    ]);

    expect(coreFilesNaming(index, 'contextmenuitem')).toEqual({
      component: true,
      hook: true,
      componentTops: new Set(['ContextMenu']),
      hookTops: new Set(['ContextMenu']),
    });
    expect(coreFilesNaming(index, 'toast')).toEqual({
      component: true,
      hook: true,
      componentTops: new Set(['Toast']),
      hookTops: new Set(['Toast']),
    });
    expect(coreFilesNaming(index, 'usetoast')).toEqual({
      component: true,
      hook: true,
      componentTops: new Set(['Toast']),
      hookTops: new Set(['Toast']),
    });
    expect(coreFilesNaming(index, 'zorblet')).toEqual({
      component: false,
      hook: false,
      componentTops: new Set(),
      hookTops: new Set(),
    });
  });
});

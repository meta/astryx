// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A page template's weak keywords are the components its parsed source
 * lists (componentsInSource), read once, when scoring first asks for them.
 *
 * @input the repository's page templates
 * @output weak keywords equal to the parsed list; one read per page
 * @position packages/cli/api/search — the template gatherer
 */

import {beforeAll, describe, expect, it} from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {componentsInSource} from '../../foundation/discovery/template-adapter.mjs';
import {derivedFromSource, gatherTemplates} from './_gather-templates.mjs';
import {scoreCandidate} from './_candidate-score.mjs';

const REPO = fs.realpathSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..'),
);

/** @type {any[]} */
let pages;

beforeAll(async () => {
  const templates = await gatherTemplates(REPO);
  pages = templates.filter(t => t._kind === 'page');
});

describe('the weak keywords of a page template', () => {
  it('are the components its parsed source lists', () => {
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages) {
      const source = derivedFromSource.get(page);
      if (!source) continue;
      expect(page.weakKeywords, page.name).toEqual(
        componentsInSource(fs.readFileSync(source.file, 'utf-8')),
      );
    }
  });

  it('are read once per page, however many terms score it', async () => {
    const gathered = await gatherTemplates(REPO);
    const page = gathered.find(
      t => t._kind === 'page' && derivedFromSource.get(t),
    );
    expect(page).toBeDefined();
    expect(derivedFromSource.get(page)?.derivedSoFar()).toBeUndefined();
    for (const term of ['card', 'chart', 'zzqqxx', 'table']) {
      scoreCandidate(term, page);
    }
    const first = derivedFromSource.get(page)?.derivedSoFar();
    expect(first).toBeDefined();
    expect(page.weakKeywords).toBe(first);
  });
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx hook <name>` text is a projection of `hook.detail`: it shows
 * nothing the JSON envelope does not carry, and it prints the import the
 * envelope names at every detail level.
 */

import {describe, it, expect} from 'vitest';
import {requireNatively} from '../../../test-utils/native-require.mjs';

const require = requireNatively(import.meta.url);
/** @type {typeof import('../../../test-utils/run-cli.mjs')} */
const {runCli} = require('../../../test-utils/run-cli.mjs');
/** @type {typeof import('../../../api/template/template.mjs')} */
const {findRelatedBlocks} = require('../../../api/template/template.mjs');

const HOOK = 'useAnnounce';

describe('hook detail text projection', () => {
  it('prints no block templates that the JSON envelope lacks', async () => {
    const json = await runCli(['--json', 'hook', HOOK]);
    expect(json.status).toBe(0);
    const envelope = JSON.parse(json.stdout);
    expect(envelope.type).toBe('hook.detail');
    const related = envelope.data.relatedComponents;
    expect(related.length).toBeGreaterThan(0);

    const blockNames = [];
    for (const component of related) {
      for (const block of await findRelatedBlocks(component)) {
        blockNames.push(block.dirName);
      }
    }
    expect(blockNames.length).toBeGreaterThan(0);

    const text = await runCli(['hook', HOOK]);
    expect(text.status).toBe(0);
    const shownButNotInJson = blockNames.filter(
      name => text.stdout.includes(name) && !json.stdout.includes(name),
    );
    expect(shownButNotInJson).toEqual([]);
  });

  it('points at the JSON-backed block lookup for each related component', async () => {
    const text = await runCli(['hook', HOOK]);
    expect(text.stdout).toMatch(/component <name> --blocks/);
    expect(text.stdout).toContain('VisuallyHidden');
    expect(text.stdout).toContain('Toast');
  });

  it.each(['full', 'compact', 'brief'])(
    'prints the import the JSON names at --detail %s',
    async detail => {
      const json = await runCli(['--json', 'hook', HOOK]);
      const {importPath} = JSON.parse(json.stdout).data;
      expect(importPath).toMatch(/^@astryxdesign\/core/);
      const text = await runCli(['hook', HOOK, '--detail', detail]);
      expect(text.status, text.stderr).toBe(0);
      expect(text.stdout).toContain(`from '${importPath}'`);
    },
  );
});

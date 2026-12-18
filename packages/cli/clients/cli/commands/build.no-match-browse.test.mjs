// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `build "<idea>" --type <kind>` with no match points at the listing of
 * that kind, as `search --type <kind>` does, in the JSON hint and in the text
 * that projects it.
 */

import {describe, it, expect} from 'vitest';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {requireNatively} from '../../../test-utils/native-require.mjs';
import {getCliInvocation} from '../../../foundation/env/package-manager.mjs';

const require = requireNatively(import.meta.url);
/** @type {typeof import('../../../test-utils/run-cli.mjs')} */
const {runCli} = require('../../../test-utils/run-cli.mjs');

// The monorepo root, so @astryxdesign/core is discoverable.
const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../..',
);

describe('build with no match', () => {
  it('points a --type miss at the listing of that kind', async () => {
    const run = getCliInvocation(REPO_ROOT);
    const cases = [
      ['component', ['component --list', 'template --list']],
      ['hook', ['hook --list']],
      ['doc', ['docs']],
      ['theme', ['theme list']],
    ];
    for (const [type, commands] of cases) {
      const args = ['build', 'zzqqxx_no_match', '--type', type];
      const json = await runCli([...args, '--json'], REPO_ROOT);
      expect(json.status, type).toBe(0);
      expect(JSON.parse(json.stdout).data.hint.commands, type).toEqual(
        commands,
      );

      const r = await runCli(args, REPO_ROOT);
      expect(r.status, type).toBe(0);
      expect(r.stdout, type).toContain('No matches for "zzqqxx_no_match".');
      expect(r.stdout, type).toContain(
        `Try a broader term, or browse: ${run} ${commands[0]}\n`,
      );
    }
  }, 180_000);
});

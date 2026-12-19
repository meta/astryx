// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-comment-provenance.baseline.mjs
 * @description Writes (or, with --check, verifies) the baseline that
 * `@astryx/no-comment-provenance` allows: each record id, claim id, pull
 * request or issue reference, date stamp, and quote block, per file, once per
 * site that predates the rule. --check fails on a site the baseline does not
 * list, and with --base <commit> on a site a changed file adds against that
 * commit; a listed site the source no longer has does not fail it.
 *
 *   node internal/eslint-plugin-astryx/no-comment-provenance.baseline.mjs [--check [--base <commit>]]
 */

import fs from 'node:fs';
import path from 'node:path';
import {scope} from './no-comment-provenance.js';
import {runRuleBaseline} from './rule-baseline.mjs';

const root = path.resolve(import.meta.dirname, '../..');

await runRuleBaseline({
  ruleId: '@astryx/no-comment-provenance',
  scope,
  targets: fs
    .readdirSync(path.join(root, 'packages'))
    .filter(name => fs.existsSync(path.join(root, 'packages', name, 'src')))
    .map(name => `packages/${name}/src`),
  baselineFile: path.join(
    import.meta.dirname,
    'no-comment-provenance.baseline.json',
  ),
  entryFromMessage: message => /^`([^`]*)`/.exec(message)?.[1] ?? null,
  unique: false,
  noun: 'comment provenance sites',
  allowStale: true,
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file no-raw-length.baseline.mjs
 * @description Writes (or, with --check, verifies) the baseline that
 * `@astryx/no-raw-length` allows: each raw length, per file, once per site
 * today. Run it after replacing literals with tokens, so the list only names
 * sites that still exist. It only shrinks.
 *
 *   node internal/eslint-plugin-astryx/no-raw-length.baseline.mjs [--check]
 */

import path from 'node:path';
import {scope} from './no-raw-length.js';
import {runRuleBaseline} from './rule-baseline.mjs';

await runRuleBaseline({
  ruleId: '@astryx/no-raw-length',
  scope,
  targets: ['packages/core/src', 'packages/lab/src'],
  baselineFile: path.join(import.meta.dirname, 'no-raw-length.baseline.json'),
  entryFromMessage: message => /^`([^`]*)`/.exec(message)?.[1] ?? null,
  unique: false,
  noun: 'raw lengths',
});

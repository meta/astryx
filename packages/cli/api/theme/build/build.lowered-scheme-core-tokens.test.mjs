// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Core's lowered-scheme list.
 * @input loweredSchemeCoreTokens.json, generate-lowered-scheme-tokens.mjs
 * @output The list is the one the generator computes from Core's tokens and
 *   the theme sources now
 * @position Guard for architecture:theme-compilation INV23; `pnpm
 *   check:lowered-scheme-tokens` checks the same in CI's repository checks
 */

import {createRequire} from 'node:module';
import * as path from 'node:path';
import {describe, expect, it} from 'vitest';
import {loweredSchemeCoreTokens} from '../../../../../scripts/generate-lowered-scheme-tokens.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../../..');
const {loweredSchemeCoreTokens: readList} = createRequire(import.meta.url)(
  '../../../../build/src/source-stylesheet.js',
);

describe('Core’s lowered-scheme list', () => {
  it('is the list the generator computes now', () => {
    expect(
      readList(path.join(REPO_ROOT, 'packages/core/src')).map(({name}) => name),
    ).toEqual(loweredSchemeCoreTokens().map(([name]) => name));
  });

  it('holds the inverted fills a Tooltip and an error Toast paint, and the Tooltip text colour', () => {
    const names = loweredSchemeCoreTokens().map(([name]) => name);
    expect(names).toContain('--color-background-inverted');
    expect(names).toContain('--color-background-error-inverted');
    expect(names).toContain('--color-background-surface');
  });
});

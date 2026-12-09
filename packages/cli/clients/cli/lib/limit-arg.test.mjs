// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A `--limit` that is not a number is refused with the value as given.
 */

import {describe, it, expect} from 'vitest';
import {limitArg} from './limit-arg.mjs';
import {runCli} from '../../../test-utils/run-cli.mjs';

describe('limitArg', () => {
  it('passes a number on as a number and other text as written', () => {
    expect(limitArg('5')).toBe(5);
    expect(limitArg('1.5')).toBe(1.5);
    expect(limitArg('abc')).toBe('abc');
    expect(limitArg('5abc')).toBe('5abc');
    expect(limitArg('')).toBe('');
    expect(limitArg('  ')).toBe('  ');
  });

  it.each([
    [['build', 'x']],
    [['search', 'x']],
    [['discover']],
    [['experimental', 'icon', 'x']],
  ])('%j --limit abc names "abc", not NaN', async args => {
    const run = await runCli([...args, '--limit', 'abc', '--json']);
    expect(run.status).toBe(1);
    const {error} = JSON.parse(run.stdout);
    expect(error).toContain('"abc"');
    expect(error).not.toContain('NaN');
  }, 60_000);
});

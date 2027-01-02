// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A `--limit` that is not a number is refused with the value as given.
 */

import {describe, it, expect} from 'vitest';
import {limitArg} from './limit-arg.mjs';
import {runCli} from '../../../test-utils/run-cli.mjs';

describe('limitArg', () => {
  it('passes a plain integer on as a number and other text as written', () => {
    expect(limitArg('5')).toBe(5);
    expect(limitArg('007')).toBe(7);
    expect(limitArg('1.5')).toBe('1.5');
    expect(limitArg('abc')).toBe('abc');
    expect(limitArg('5abc')).toBe('5abc');
  });

  it('does not read a limit in another notation as a decimal count', () => {
    // Number() would read each of these as an integer the API accepts:
    // 0x10 as 16, 0b101 as 5, 1e3 as 1000, 5.0 and +5 and ' 5 ' as 5,
    // and '' as 0. A limit is a count written in decimal, as --depth is.
    for (const raw of [
      '0x10',
      '0b101',
      '0o17',
      '1e3',
      '5.0',
      '+5',
      ' 5 ',
      '',
    ]) {
      expect(limitArg(raw)).toBe(raw);
    }
  });

  it.each([
    [['build', 'x']],
    [['search', 'x']],
    [['discover']],
    [['experimental', 'icon', 'x']],
  ])(
    '%j --limit abc names "abc", not NaN',
    async args => {
      const run = await runCli([...args, '--limit', 'abc', '--json']);
      expect(run.status).toBe(1);
      const {error} = JSON.parse(run.stdout);
      expect(error).toContain('"abc"');
      expect(error).not.toContain('NaN');
    },
    60_000,
  );

  it.each([
    [['build', 'x']],
    [['search', 'x']],
    [['discover']],
    [['experimental', 'icon', 'x']],
  ])(
    '%j --limit 0x10 is refused, not read as 16',
    async args => {
      const run = await runCli([...args, '--limit', '0x10', '--json']);
      expect(run.status).toBe(1);
      const {error} = JSON.parse(run.stdout);
      expect(error).toContain('"0x10"');
    },
    60_000,
  );
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Every refusal of the theme commands names a command that works: the
 * first suggestion, run as it is printed, exits 0.
 */

import {describe, it, expect, beforeEach, afterEach} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {runCli} from '../../../test-utils/run-cli.mjs';

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-theme-refusals-'));
  fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"app"}\n');
  fs.writeFileSync(
    path.join(dir, 'ocean.mjs'),
    "export default {name: 'ocean', tokens: {'--color-bg': '#000'}};\n",
  );
});
afterEach(() => {
  fs.rmSync(dir, {recursive: true, force: true});
});

/**
 * The arguments of a printed command, from `theme` on.
 * @param {string} printed
 * @returns {string[]}
 */
function themeArgs(printed) {
  const words = printed.split(' ');
  return words
    .slice(words.indexOf('theme'))
    .map(word => word.replace(/^'|'$/g, ''));
}

describe('theme refusals name a command that works', () => {
  it.each([
    [['theme', 'use', 'nope']],
    [['theme', 'remove', 'nope']],
    [['theme', 'eject', 'buter']],
    [['theme', 'template', '../outside.ts']],
    [['theme', 'build', 'missing.theme.ts']],
    [['theme', 'build', 'ocean.mjs', '--out', '/tmp/outside.css']],
    [['theme', 'build', 'ocean.mjs', '--check', '--watch']],
    [['theme', 'build', 'ocean.mjs', 'ocean.mjs']],
    [['theme', 'build', 'ocean.mjs', '--family-key', 'fam']],
  ])(
    '%j',
    async args => {
      if (args.includes('--check')) {
        expect(
          (await runCli(['theme', 'build', 'ocean.mjs'], dir)).status,
        ).toBe(0);
      }
      const refused = await runCli(['--json', ...args], dir);
      expect(refused.status).toBe(1);
      const {suggestions} = JSON.parse(refused.stdout);
      expect(suggestions?.length, refused.stdout).toBeGreaterThan(0);

      const next = await runCli(
        ['--json', ...themeArgs(suggestions[0].name)],
        dir,
      );
      expect(next.status, `${suggestions[0].name}\n${next.stdout}`).toBe(0);
    },
    120_000,
  );

  it('suggests whole commands for an unknown slug in theme add', async () => {
    const refused = await runCli(['--json', 'theme', 'add', 'nuetral'], dir);
    const {suggestions} = JSON.parse(refused.stdout);
    expect(suggestions[0].name).toMatch(/ theme add neutral( --package \S+)?$/);
  }, 120_000);

  it('leaves --out out of the suggestion for several files without --family', async () => {
    fs.copyFileSync(path.join(dir, 'ocean.mjs'), path.join(dir, 'reef.mjs'));
    const refused = await runCli(
      [
        '--json',
        'theme',
        'build',
        'ocean.mjs',
        'reef.mjs',
        '--family-key',
        'k',
        '--out',
        'x.css',
      ],
      dir,
    );
    const {suggestions} = JSON.parse(refused.stdout);
    expect(suggestions[0].name).toMatch(/ theme build ocean\.mjs reef\.mjs$/);
  }, 120_000);

  it.each([
    [['theme', 'editor', 'new', 'x']],
    [['experimental', 'theme', 'editor', 'new', 'x']],
    [['experimental', 'themes', 'list']],
  ])(
    'refuses the removed theme editor words %j and suggests no experimental theme command',
    async args => {
      const json = await runCli(['--json', ...args], dir);
      expect(json.status).toBe(1);
      const envelope = JSON.parse(json.stdout);
      expect(envelope.code).toBe('ERR_UNKNOWN_SUBCOMMAND');
      for (const {name} of envelope.suggestions)
        expect(name).not.toMatch(/experimental theme/);
      const text = await runCli(args, dir);
      expect(text.status).toBe(1);
      // The first line echoes the words typed; the suggestions follow it.
      for (const line of text.stderr.split('\n').slice(1))
        expect(line).not.toMatch(/experimental theme/);
    },
    120_000,
  );

  it.each([[['theme', 'bild'], / theme build$/]])(
    'ranks whole commands for the unknown subcommand %j',
    async (args, first) => {
      for (const json of [true, false]) {
        const r = await runCli([...(json ? ['--json'] : []), ...args], dir);
        expect(r.status).toBe(1);
        if (json) {
          expect(JSON.parse(r.stdout).suggestions[0].name).toMatch(first);
        } else {
          const line = r.stderr
            .split('\n')
            .find(l => /^\s+\S/.test(l) && l.includes('('));
          expect(line?.replace(/\s+\(.*$/, '')).toMatch(first);
        }
      }
    },
    120_000,
  );
});

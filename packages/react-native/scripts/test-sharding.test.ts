// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The sharding of scripts/test-sharded.mjs (scripts/test-sharding.mjs): longest-first packing from recorded per-suite
 * durations, the round-robin fallback, and reading timings from Jest `--json` results recorded in another checkout.
 * The module is ESM, so each case runs it in a child Node process and reads JSON back.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import {execFileSync} from 'child_process';

const packageRoot = path.resolve(__dirname, '..');

function node(code: string): unknown {
  const out = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import * as s from './scripts/test-sharding.mjs';\n${code}`,
    ],
    {cwd: packageRoot, encoding: 'utf8'},
  );
  return JSON.parse(out);
}

describe('test sharding', () => {
  it('packs longest first into the lightest shard, unknown suites after the known ones at the median weight, ties to the lower shard', () => {
    const result = node(`
      const files = ['/r/apps/app/__tests__/a.test.ts', '/r/apps/app/__tests__/b.test.ts', '/r/packages/react-native/src/c.test.tsx', '/r/packages/react-native/src/d.test.tsx', '/r/packages/react-native/src/e.test.tsx', '/r/packages/react-native/src/f.test.tsx', '/r/packages/react-native/src/new.test.tsx'];
      const timings = new Map([['apps/app/__tests__/a.test.ts', 100], ['apps/app/__tests__/b.test.ts', 90], ['packages/react-native/src/c.test.tsx', 50], ['packages/react-native/src/d.test.tsx', 40], ['packages/react-native/src/e.test.tsx', 30], ['packages/react-native/src/f.test.tsx', 10]]);
      const packed = s.pack(files, 2, timings);
      const again = s.pack([...files].reverse(), 2, timings);
      console.log(JSON.stringify({groups: packed.groups.map(g => g.map(f => f.split('/').pop())), loads: packed.loads, known: packed.known, same: JSON.stringify(again.groups) === JSON.stringify(packed.groups), dealt: s.deal(files, 2).map(g => g.map(f => f.split('/').pop()))}));
    `) as {
      groups: string[][];
      loads: number[];
      known: number;
      same: boolean;
      dealt: string[][];
    };
    // a → 0 (100); b → 1 (90); c → 1 (140); d → 0 (140); e: tie → 0 (170); f → 1 (150); new (the median of the six known
    // durations, the upper one: 50) → 1 (200).
    expect(result.groups).toEqual([
      ['a.test.ts', 'd.test.tsx', 'e.test.tsx'],
      ['b.test.ts', 'c.test.tsx', 'f.test.tsx', 'new.test.tsx'],
    ]);
    expect(result.loads).toEqual([170, 200]);
    expect(result.known).toBe(6);
    expect(result.same).toBe(true);
    // The round-robin deal of the same sorted files: a, c, e, new / b, d, f (180 ms against 140 ms by these timings).
    expect(result.dealt).toEqual([
      ['a.test.ts', 'c.test.tsx', 'e.test.tsx', 'new.test.tsx'],
      ['b.test.ts', 'd.test.tsx', 'f.test.tsx'],
    ]);
  });

  it('gives every shard a file even when most recorded durations are 0 ms (skipped suites), and still balances the rest', () => {
    const result = node(`
      const files = ['/r/apps/x/a.test.ts', '/r/apps/x/b.test.ts', '/r/apps/x/c.test.ts', '/r/apps/x/d.test.ts', '/r/apps/x/e.test.ts'];
      const timings = new Map([['apps/x/a.test.ts', 300], ['apps/x/b.test.ts', 200], ['apps/x/c.test.ts', 0], ['apps/x/d.test.ts', 0]]);
      const four = s.pack(files, 4, timings);
      const two = s.pack(files, 2, timings);
      console.log(JSON.stringify({four: four.groups.map(g => g.map(f => f.split('/').pop())), fourLoads: four.loads, two: two.groups.map(g => g.map(f => f.split('/').pop())), twoLoads: two.loads}));
    `) as {
      four: string[][];
      fourLoads: number[];
      two: string[][];
      twoLoads: number[];
    };
    // a (300) and b (200) open two shards; c and d (0 ms) fill the two empty ones; e (no timing: the median of 0, 0, 200, 300 is 200) goes to the lightest, c's.
    expect(result.four).toEqual([
      ['a.test.ts'],
      ['b.test.ts'],
      ['c.test.ts', 'e.test.ts'],
      ['d.test.ts'],
    ]);
    expect(result.four.every(group => group.length > 0)).toBe(true);
    expect(result.fourLoads).toEqual([300, 200, 200, 0]);
    expect(result.two).toEqual([
      ['a.test.ts'],
      ['b.test.ts', 'c.test.ts', 'd.test.ts', 'e.test.ts'],
    ]);
    expect(result.twoLoads).toEqual([300, 400]);
  });

  it('falls back to the round-robin deal when no file has a recorded duration, and never makes more shards than files', () => {
    const result = node(`
      const files = ['/r/apps/x/a.test.ts', '/r/apps/x/b.test.ts', '/r/apps/x/c.test.ts'];
      const none = s.pack(files, 2, new Map());
      const foreign = s.pack(files, 2, new Map([['apps/x/z.test.ts', 500]]));
      console.log(JSON.stringify({none: {groups: none.groups, loads: none.loads, known: none.known}, foreign: foreign.groups, deal: s.deal(files, 2), few: s.pack(files, 8, new Map([['apps/x/a.test.ts', 5]])).groups.length, loadsAreSums: s.describeLoads([1499, 500])}));
    `) as {
      none: {groups: string[][]; loads: number[]; known: number};
      foreign: string[][];
      deal: string[][];
      few: number;
      loadsAreSums: string;
    };
    expect(result.none).toEqual({groups: result.deal, loads: [], known: 0});
    expect(result.foreign).toEqual(result.deal);
    expect(result.few).toBe(3);
    expect(result.loadsAreSums).toBe('1 s / 1 s');
  });

  it('reads per-suite durations from Jest --json results written in another checkout, by repository-relative path; unreadable input is no timing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-sharding-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'shard_1_2.json'),
        JSON.stringify({
          testResults: [
            {
              name: '/srv/checkout/apps/app/__tests__/a.test.ts',
              perfStats: {runtime: 1234, start: 0, end: 9},
            },
            {
              name: '/srv/checkout/packages/react-native/src/b.test.tsx',
              startTime: 1000,
              endTime: 1500,
            },
            {name: 42, perfStats: {runtime: 1}},
          ],
        }),
      );
      fs.writeFileSync(
        path.join(dir, 'shard_2_2.json'),
        JSON.stringify({
          testResults: [
            {
              name: 'C:\\work\\repo\\packages\\react-native\\scripts\\c.test.ts',
              perfStats: {runtime: 7},
            },
          ],
        }),
      );
      fs.writeFileSync(path.join(dir, 'notes.txt'), 'not json');
      fs.writeFileSync(path.join(dir, 'broken.json'), '{');
      const result = node(`
        const dir = ${JSON.stringify(dir)};
        const timings = s.readTimings(dir);
        console.log(JSON.stringify({entries: [...timings.entries()].sort(), one: [...s.readTimings(dir + '/shard_2_2.json').entries()], missing: s.readTimings(dir + '/nope').size, unset: s.readTimings(undefined).size, key: s.suiteKey('/opt/other-checkout/packages/react-native/src/x.test.tsx')}));
      `) as {
        entries: [string, number][];
        one: [string, number][];
        missing: number;
        unset: number;
        key: string;
      };
      expect(result.entries).toEqual([
        ['apps/app/__tests__/a.test.ts', 1234],
        ['packages/react-native/scripts/c.test.ts', 7],
        ['packages/react-native/src/b.test.tsx', 500],
      ]);
      expect(result.one).toEqual([
        ['packages/react-native/scripts/c.test.ts', 7],
      ]);
      expect(result.missing).toBe(0);
      expect(result.unset).toBe(0);
      expect(result.key).toBe('packages/react-native/src/x.test.tsx');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
});

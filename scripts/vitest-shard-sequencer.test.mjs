// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import DurationShardSequencer, {
  DURATIONS,
  mergeRecord,
  partitionByDuration,
  readDurations,
  countedTestFiles,
  nodeLegLogs,
  recordDurations,
  idleSwizzleSlices,
  durationsFile,
} from './vitest-shard-sequencer.mjs';
import {splitByDuration} from './lib/duration-split.mjs';
import {
  PER_FILE_SECONDS,
  drawsInRealChrome,
  nodeFileCost,
  takesOwnNodeLeg,
} from './vitest-node-legs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const recorded = readDurations();
const files = Object.keys(recorded).sort();
const total = leg => leg.reduce((sum, file) => sum + recorded[file], 0);
const slowest = [...files].sort((a, b) => recorded[b] - recorded[a]);

describe('duration-balanced Node legs', () => {
  // Main's release re-check sets SWIZZLE_PROOF_ALL for its own run; these
  // tests set it themselves, so they read the same there as anywhere else.
  beforeEach(() => vi.stubEnv('SWIZZLE_PROOF_ALL', ''));
  afterEach(() => vi.unstubAllEnvs());

  it('balances a slow changed test with the guards when one run lists both', () => {
    // A scoped run whose one changed test is the slowest recorded file, with
    // a set of slow guards. Split as two runs, leg 1 takes the changed test
    // on top of a full share of the guards; split as one run, it does not.
    const changed = [slowest[0]];
    const guards = Object.entries(recorded)
      .filter(([file]) => file !== changed[0])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40)
      .map(([file]) => file);
    const load = leg => leg.reduce((sum, file) => sum + recorded[file], 0);
    const twoRuns = partitionByDuration(changed, 4, recorded).map(
      (leg, index) =>
        load(leg) + load(partitionByDuration(guards, 4, recorded)[index]),
    );
    const oneRun = partitionByDuration(
      [...changed, ...guards],
      4,
      recorded,
    ).map(load);
    expect(Math.max(...oneRun)).toBeLessThan(Math.max(...twoRuns));
    expect(Math.max(...twoRuns)).toBeGreaterThan(
      recorded[changed[0]] + load(guards) / 4 - 60,
    );
  });

  it('records a time for the whole Node suite', () => {
    expect(files.length).toBeGreaterThan(500);
    for (const file of files) {
      // A file faster than 50 ms is recorded as 0.
      expect(recorded[file], file).toBeGreaterThanOrEqual(0);
      expect(path.isAbsolute(file), file).toBe(false);
    }
    // The slowest files still exist, so the split they steer is real.
    for (const file of slowest.slice(0, 6))
      expect(fs.existsSync(path.join(ROOT, file)), file).toBe(true);
  });

  it.each([4, 6])(
    'runs every file in exactly one of %i legs, the same split in any order',
    count => {
      const legs = partitionByDuration(files, count, recorded);
      expect(legs.flat().sort()).toEqual(files);
      expect(new Set(legs.flat()).size).toBe(files.length);
      const shuffled = [...files].reverse();
      expect(partitionByDuration(shuffled, count, recorded)).toEqual(legs);
    },
  );

  it.each([4, 6])(
    'never puts two of the slowest files in one leg, and keeps legs within a slow file of each other (%i legs)',
    count => {
      const legs = partitionByDuration(files, count, recorded);
      const legOf = file => legs.findIndex(leg => leg.includes(file));
      // The last leg holds the real-Chrome files and light files only, and
      // a marked real-Chrome file takes a leg of its own the same way
      // (nodeLegsApart), so the heavy files spread over the other legs.
      const apartLegs = new Set([
        count - 1,
        ...files.filter(file => takesOwnNodeLeg(file)).map(legOf),
      ]);
      const open = count - apartLegs.size;
      const top = slowest
        .filter(file => !drawsInRealChrome(file))
        .slice(0, open)
        .map(legOf);
      expect(new Set(top).size).toBe(open);
      for (const leg of apartLegs) expect(top).not.toContain(leg);
      // Greedy slowest-first: the other legs differ by at most the slowest
      // file's time. The real-Chrome legs take light files only; with few
      // legs those run out, so those legs may end shorter, never longer.
      const totals = legs.map(total);
      const openTotals = totals.filter((_, i) => !apartLegs.has(i));
      expect(
        Math.max(...openTotals) - Math.min(...openTotals),
      ).toBeLessThanOrEqual(recorded[slowest[0]]);
      for (const leg of apartLegs)
        expect(totals[leg]).toBeLessThanOrEqual(
          Math.max(...openTotals) + recorded[slowest[0]],
        );
    },
  );

  it.each([4, 6])(
    'spreads the files recorded at 0 s over all %i legs, not into one',
    count => {
      const legs = partitionByDuration(files, count, recorded);
      const zero = file => recorded[file] === 0;
      const zeros = files.filter(zero).length;
      expect(zeros).toBeGreaterThan(100);
      const mean = files.length / count;
      for (const [index, leg] of legs.entries()) {
        // The real-Chrome files' legs top up with light files only, so they
        // hold more of them.
        if (index === count - 1 || leg.some(file => takesOwnNodeLeg(file)))
          continue;
        expect(leg.length).toBeLessThanOrEqual(mean * 1.15);
        expect(leg.filter(zero).length).toBeLessThanOrEqual(
          (zeros / count) * 1.5,
        );
      }
    },
  );

  it('counts a file with no recorded time as the ninetieth percentile, as the leg planner does', () => {
    const seconds = {'a.test.mjs': 10, 'b.test.mjs': 6, 'c.test.mjs': 1};
    const files = ['a.test.mjs', 'b.test.mjs', 'c.test.mjs', 'new.test.mjs'];
    const legs = partitionByDuration(files, 2, seconds);
    // new counts as 10, the ninetieth percentile: a and new (10 each) take a
    // leg each, b (6) joins a, c (1) joins new. At the median, 6, it would
    // share a leg with a instead.
    expect(legs).toEqual([
      ['a.test.mjs', 'b.test.mjs'],
      ['c.test.mjs', 'new.test.mjs'],
    ]);
    // The planner books the same cost per file.
    const cost = nodeFileCost(files, seconds);
    expect(cost('new.test.mjs')).toBe(10 + PER_FILE_SECONDS);
    expect(splitByDuration(files, 2, cost)).toEqual(legs);
  });

  it('splits only the node project; other projects keep Vitest’s split', async () => {
    const spec = (project, file) => ({
      project: {name: project},
      moduleId: path.join(ROOT, file),
    });
    const node = slowest.slice(0, 12).map(file => spec('node', file));
    const ui = Array.from({length: 9}, (_, i) =>
      spec('ui', `packages/core/src/X${i}/X${i}.test.tsx`),
    );
    const count = 3;
    const legs = [];
    for (let index = 1; index <= count; index += 1) {
      const sequencer = new DurationShardSequencer({
        config: {root: ROOT, shard: {index, count}},
      });
      legs.push(await sequencer.shard([...ui, ...node]));
    }
    const ids = legs.flat().map(item => item.moduleId);
    expect(ids.sort()).toEqual(
      [...ui, ...node].map(item => item.moduleId).sort(),
    );
    const files = node.map(item => path.relative(ROOT, item.moduleId));
    const expected = partitionByDuration(files, count, recorded, {
      idle: await idleSwizzleSlices(files),
    });
    for (const [index, leg] of legs.entries()) {
      expect(
        leg
          .filter(item => item.project.name === 'node')
          .map(item => path.relative(ROOT, item.moduleId))
          .sort(),
      ).toEqual(expected[index]);
      expect(leg.filter(item => item.project.name === 'ui')).toHaveLength(3);
    }
  });

  it('runs a new test file that has no recorded time in exactly one leg', async () => {
    const added = 'packages/cli/a-brand-new.test.mjs';
    expect(recorded[added]).toBeUndefined();
    const node = [...slowest.slice(0, 20), added].map(file => ({
      project: {name: 'node'},
      moduleId: path.join(ROOT, file),
    }));
    const legs = [];
    for (let index = 1; index <= 6; index += 1) {
      const sequencer = new DurationShardSequencer({
        config: {root: ROOT, shard: {index, count: 6}},
      });
      legs.push((await sequencer.shard(node)).map(item => item.moduleId));
    }
    expect(
      legs.filter(leg => leg.includes(path.join(ROOT, added))),
    ).toHaveLength(1);
    expect(legs.flat().sort()).toEqual(node.map(item => item.moduleId).sort());
  });

  it('documents how to regenerate the recorded times', () => {
    const {$comment} = JSON.parse(fs.readFileSync(DURATIONS, 'utf8'));
    expect($comment).toContain(
      'node scripts/vitest-shard-sequencer.mjs record',
    );
    expect(
      fs.readFileSync(
        path.join(ROOT, 'scripts/vitest-shard-sequencer.mjs'),
        'utf8',
      ),
    ).toContain("command !== 'record'");
  });

  it("starts each leg's slowest recorded Node file first, keeping other projects' order", async () => {
    // The project fields Vitest's own sort reads.
    const spec = (project, file) => ({
      project: {
        name: project,
        config: {sequence: {groupOrder: 0}, isolate: true},
      },
      moduleId: path.join(ROOT, file),
    });
    const fast = slowest.slice(-3).map(file => spec('node', file));
    const slow = slowest.slice(0, 3).map(file => spec('node', file));
    const ui = [spec('ui', 'packages/core/src/A/A.test.tsx')];
    const sequencer = new DurationShardSequencer({
      config: {root: ROOT, shard: {index: 1, count: 1}},
      cache: {
        getFileTestResults: () => undefined,
        getFileStats: () => undefined,
      },
    });
    const order = (await sequencer.sort([...fast, ...ui, ...slow])).map(item =>
      path.relative(ROOT, item.moduleId),
    );
    const nodeOrder = order.filter(file => !file.startsWith('packages/core/'));
    expect(nodeOrder.slice(0, 3)).toEqual(slowest.slice(0, 3));
    expect(order).toContain('packages/core/src/A/A.test.tsx');
    expect(order).toHaveLength(7);
  });

  it('starts a file with a leg of its own last in its leg, after the light files', async () => {
    // The sequencer reads a file's mark from the repository root, so the
    // fixture files sit in a folder there that git ignores.
    const scratch = path.join(ROOT, 'node_modules', '.cache');
    fs.mkdirSync(scratch, {recursive: true});
    const dir = fs.mkdtempSync(path.join(scratch, 'sequencer-own-leg-'));
    // Built in two pieces, so this file's own source does not read as one
    // that draws in a real Chrome.
    const draws = 'realRenders' + '(true);\n';
    const at = name => path.relative(ROOT, path.join(dir, name));
    const own = at('own.test.mjs');
    const light = ['a', 'b', 'c', 'd'].map(name => at(`${name}.test.mjs`));
    try {
      fs.writeFileSync(path.join(ROOT, own), `// node-leg: own\n${draws}`);
      for (const file of light)
        fs.writeFileSync(path.join(ROOT, file), 'it();\n');
      expect(takesOwnNodeLeg(own)).toBe(true);
      const spec = file => ({
        project: {
          name: 'node',
          config: {sequence: {groupOrder: 0}, isolate: true},
        },
        moduleId: path.join(ROOT, file),
      });
      const sequencer = new DurationShardSequencer({
        config: {root: ROOT, shard: {index: 1, count: 1}},
        cache: {
          getFileTestResults: () => undefined,
          getFileStats: () => undefined,
        },
      });
      for (const first of [
        [own, ...light],
        [...light, own],
      ]) {
        const order = (await sequencer.sort(first.map(spec))).map(item =>
          path.relative(ROOT, item.moduleId),
        );
        expect(order).toHaveLength(5);
        expect(order[order.length - 1]).toBe(own);
      }
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it('is the sequencer every Vitest run uses', () => {
    const config = fs.readFileSync(path.join(ROOT, 'vitest.config.ts'), 'utf8');
    expect(config).toContain(
      "import DurationShardSequencer from './scripts/vitest-shard-sequencer.mjs';",
    );
    expect(config).toContain('sequence: {sequencer: DurationShardSequencer},');
  });

  it('records seconds per file from Node leg log lines, failed files included, wholly skipped files at 0', () => {
    const log = [
      '2026-11-01T07:54:35.11Z  ✓  node  packages/cli/a.test.mjs (124 tests) 2733ms',
      'test-node (2/5)\tstep\t2026-11-01T07:57:41.61Z  ❯  node  packages/cli/b.test.mjs (40 tests | 1 failed) 192231ms',
      ' ✓ |node| scripts/c.test.mjs (3 tests) 1.5s',
      ' ↓  node  internal/d.test.ts (31 tests | 31 skipped)',
      ' ✓  ui  packages/core/src/E/E.test.tsx (5 tests) 900ms',
      'unrelated',
    ].join('\n');
    expect(recordDurations(log)).toEqual({
      'packages/cli/a.test.mjs': 2.7,
      'packages/cli/b.test.mjs': 192.2,
      'scripts/c.test.mjs': 1.5,
      'internal/d.test.ts': 0,
    });
    expect(path.relative(ROOT, DURATIONS)).toBe(
      'scripts/vitest-node-durations.json',
    );
  });

  it('merges a run into the record: unreached files keep their times, swizzle-proof slices keep the largest, gone files leave', () => {
    const slice = 'packages/cli/test/swizzle-proof/swizzle-proof.1.test.mjs';
    expect(
      mergeRecord(
        {
          'a.test.mjs': 10,
          'unreached.test.mjs': 50,
          [slice]: 300,
          'gone.test.mjs': 5,
        },
        {'a.test.mjs': 20, [slice]: 200, 'new.test.mjs': 3},
        file => file !== 'gone.test.mjs',
      ),
    ).toEqual({
      'a.test.mjs': 20,
      'new.test.mjs': 3,
      [slice]: 300,
      'unreached.test.mjs': 50,
    });
  });

  it('books a file that runs no test this run at its import alone, so the heavy files spread across the legs', () => {
    const slices = Array.from(
      {length: 4},
      (_, i) =>
        `packages/cli/test/swizzle-proof/swizzle-proof.${i + 1}.test.mjs`,
    );
    const heavy = Array.from({length: 8}, (_, i) => `heavy-${i}.test.mjs`);
    const light = Array.from({length: 200}, (_, i) => `light-${i}.test.mjs`);
    const seconds = {
      ...Object.fromEntries(slices.map(f => [f, 340])),
      ...Object.fromEntries(heavy.map(f => [f, 150])),
      ...Object.fromEntries(light.map(f => [f, 1])),
    };
    const files = [...slices, ...heavy, ...light];
    const heavyPerLeg = legs =>
      legs.map(leg => leg.filter(f => heavy.includes(f)).length);
    // Booked as if they ran, the slices take four legs and the heavy files
    // pile into the fifth.
    expect(
      Math.max(...heavyPerLeg(partitionByDuration(files, 5, seconds))),
    ).toBeGreaterThan(2);
    // Booked as idle, the heavy files spread: no leg takes more than two.
    const legs = partitionByDuration(files, 5, seconds, {
      idle: new Set(slices),
    });
    expect(Math.max(...heavyPerLeg(legs))).toBeLessThanOrEqual(2);
    expect(legs.flat().sort()).toEqual([...files].sort());
  });

  it('books the swizzle-proof slices idle exactly when the change reaches no component', async () => {
    const slices = slowest.filter(file =>
      /swizzle-proof\.\d+\.test\.mjs$/.test(file),
    );
    expect(slices.length).toBeGreaterThan(0);
    const files = ['a.test.mjs', ...slices];
    vi.stubEnv('SWIZZLE_PROOF_CHANGED', 'docs/README.md');
    expect([...(await idleSwizzleSlices(files))].sort()).toEqual(
      [...slices].sort(),
    );
    vi.stubEnv('SWIZZLE_PROOF_CHANGED', 'packages/core/src/Button/Button.tsx');
    expect([...(await idleSwizzleSlices(files))]).toEqual([]);
    vi.stubEnv('SWIZZLE_PROOF_CHANGED', 'docs/README.md');
    vi.stubEnv('SWIZZLE_PROOF_ALL', '1');
    expect([...(await idleSwizzleSlices(files))]).toEqual([]);
  });

  it('reads the record a workflow names in VITEST_DURATIONS_FILE, and the main record otherwise', () => {
    expect(durationsFile()).toBe(DURATIONS);
    vi.stubEnv(
      'VITEST_DURATIONS_FILE',
      'scripts/vitest-node-durations.min-node.json',
    );
    expect(durationsFile()).toBe(
      path.join(path.dirname(DURATIONS), 'vitest-node-durations.min-node.json'),
    );
    const other = readDurations();
    expect(Object.keys(other).length).toBeGreaterThan(100);
    expect(other).not.toEqual(readDurations(DURATIONS));
    vi.unstubAllEnvs();
    expect(durationsFile()).toBe(DURATIONS);
  });

  it('reads no swizzle-proof scope when no slice is in the run', async () => {
    expect([...(await idleSwizzleSlices(['a.test.mjs']))]).toEqual([]);
  });

  it("reads a whole run's log by its Node legs alone", () => {
    // The build job runs `--project node` tests the Node legs skip; its
    // times are no leg's.
    const log = [
      'test-node (1/5)\tRun tests\t2026-11-13T22:53:30.36Z  ✓  node  packages/cli/a.test.mjs (4 tests) 1200ms',
      // A Main run's Node legs carry no total.
      'test-node (2)\tRun tests\t2026-11-13T22:53:30.36Z  ✓  node  packages/cli/b.test.mjs (2 tests) 800ms',
      'test-build\tRun tests\t2026-11-13T22:53:30.36Z  ✓  node  packages/build/src/next.turbopack.test.mjs (10 tests) 109318ms',
      'build-storybook\tRun tests\t2026-11-13T22:53:30.36Z  ✓  node  packages/x/y.browser.test.mjs (1 test) 300ms',
    ].join('\n');
    expect(recordDurations(log)).toEqual({
      'packages/cli/a.test.mjs': 1.2,
      'packages/cli/b.test.mjs': 0.8,
    });
  });

  it('books the slice files from the swizzle-proof legs, where they run, and nothing else there', () => {
    const log = [
      'swizzle-proof (3/8)\tRun this slice of the swizzle proof\t2026-11-14T11:04:57.18Z  ✓  node  packages/cli/test/swizzle-proof/swizzle-proof.3.test.mjs (1 test) 338400ms',
      'swizzle-proof (5/8)\tRun this slice of the swizzle proof\t2026-11-14T11:04:57.18Z ^[[32m✓^[[39m ^[[30m^[[46m node ^[[49m^[[39m packages/cli/test/swizzle-proof/swizzle-proof.5.test.mjs ^[[2m(1 test)^[[22m^[[33m 122349^[[2mms^[[22m^[[39m',
      // Any other file in that job is no Node leg's time.
      'swizzle-proof (5/8)\tBuild core package\t2026-11-14T11:01:57.18Z  ✓  node  packages/cli/other.test.mjs (2 tests) 5000ms',
      'test-node (1/5)\tRun tests\t2026-11-14T11:04:57.18Z  ✓  node  packages/cli/a.test.mjs (4 tests) 1200ms',
    ].join('\n');
    expect(recordDurations(log)).toEqual({
      'packages/cli/test/swizzle-proof/swizzle-proof.3.test.mjs': 338.4,
      'packages/cli/test/swizzle-proof/swizzle-proof.5.test.mjs': 122.3,
      'packages/cli/a.test.mjs': 1.2,
    });
  });

  it('records a file none of whose tests run, each skipped or todo, at 0, and one with a test that ran by its time', () => {
    const log = [
      ' ↓  node  packages/cli/todo.test.mjs (1 test | 1 todo)',
      ' ↓  node  packages/cli/mixed.test.mjs (5 tests | 3 skipped | 2 todo)',
      ' ✓  node  packages/cli/some.test.mjs (4 tests | 2 skipped) 300ms',
    ].join('\n');
    expect(recordDurations(log)).toEqual({
      'packages/cli/todo.test.mjs': 0,
      'packages/cli/mixed.test.mjs': 0,
      'packages/cli/some.test.mjs': 0.3,
    });
  });

  it("groups a whole run's log by Node leg, and reads each leg's file count from its summary", () => {
    const log = [
      'test-node (1)\tlog\t2026-11-18T13:32:30.59Z  ✓  node  packages/cli/a.test.mjs (4 tests) 1200ms',
      'test-build\tlog\t2026-11-18T13:32:30.59Z  ✓  node  packages/cli/b.test.mjs (4 tests) 1200ms',
      'test-node (2)\tlog\t2026-11-18T13:32:30.59Z ^[[2m Test Files ^[[22m ^[[1m^[[32m139 passed^[[39m^[[22m^[[2m | ^[[22m^[[33m2 skipped^[[39m^[[90m (141)^[[39m',
      'test-node (1)\tlog\t2026-11-18T13:32:31.00Z  Test Files  1 passed (1)',
    ].join('\n');
    const legs = nodeLegLogs(log);
    expect([...legs.keys()]).toEqual(['test-node (1)', 'test-node (2)']);
    expect(countedTestFiles(legs.get('test-node (1)'))).toBe(1);
    expect(countedTestFiles(legs.get('test-node (2)'))).toBe(141);
    expect(countedTestFiles('no summary')).toBe(null);
  });

  it('reads colour codes spelled out, as `gh run view --log` prints them', () => {
    const log =
      'test-node (1/5)\tstep\t2026-11-11T07:54:35.11Z ^[[32m✓^[[39m ^[[30m^[[46m node ^[[49m^[[39m packages/cli/a.test.mjs ^[[2m(12 tests)^[[22m^[[33m 542123^[[2mms^[[22m^[[39m';
    expect(recordDurations(log)).toEqual({'packages/cli/a.test.mjs': 542.1});
  });
});

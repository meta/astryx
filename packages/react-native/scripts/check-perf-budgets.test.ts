// Copyright (c) Meta Platforms, Inc. and affiliates.

/** `scripts/check-perf-budgets.mjs` over temporary budget and dump files: pass, regression, no data, malformed input. */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = path.resolve(__dirname, 'check-perf-budgets.mjs');
const SAMPLE_DUMP = path.resolve(__dirname, 'fixtures/perf-dump.sample.json');
const PACKAGE_BUDGETS = path.resolve(__dirname, '../perf-budgets.json');

type Result = {code: number; stdout: string; stderr: string};

function runChecker(args: string[]): Result {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return {code: 0, stdout, stderr: ''};
  } catch (error) {
    const failed = error as {
      status: number | null;
      stdout?: string;
      stderr?: string;
    };
    return {
      code: failed.status ?? -1,
      stdout: failed.stdout ?? '',
      stderr: failed.stderr ?? '',
    };
  }
}

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-budgets-'));
});
afterEach(() => {
  fs.rmSync(dir, {recursive: true, force: true});
});

function write(name: string, value: unknown): string {
  const file = path.join(dir, name);
  fs.writeFileSync(
    file,
    typeof value === 'string' ? value : JSON.stringify(value),
  );
  return file;
}

const measure = (
  name: string,
  duration: number,
  detail: Record<string, unknown> = {},
) => ({name, entryType: 'measure', startTime: 100, duration, detail});
const dumpOf = (
  platform: string,
  entries: unknown[],
  extra: Record<string, unknown> = {},
) => ({
  format: 'astryx-performance-marks/1',
  createdAt: '2026-01-01T00:00:00.000Z',
  platform,
  clock: 'performance.now',
  timeOriginMs: null,
  scenario: 'test',
  runtime: {
    engine: 'other',
    build: null,
    version: null,
    bytecodeVersion: null,
    startup: null,
  },
  entries,
  ...extra,
});
const budgetsOf = (metrics: Record<string, unknown>, minSamples = 3) => ({
  format: 'astryx-perf-budgets/1',
  minSamples,
  metrics,
});

describe('check-perf-budgets', () => {
  it('the package budgets pass the sample dump; the sample dump is the documented format', () => {
    const sample = JSON.parse(fs.readFileSync(SAMPLE_DUMP, 'utf8'));
    expect(sample.format).toBe('astryx-performance-marks/1');
    expect(
      sample.entries.every((entry: {name: string}) =>
        entry.name.startsWith('astryx.'),
      ),
    ).toBe(true);
    const result = runChecker([
      '--dump',
      SAMPLE_DUMP,
      '--budgets',
      PACKAGE_BUDGETS,
    ]);
    expect(result.stderr).toBe('');
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('platform ios: PASS');
    expect(result.stdout).toMatch(/astryx\.navigation\.push\s+ok\s+3/);
  });

  it('fails on a p95 over budget and names the regression; marks and foreign entries are ignored', () => {
    const budgets = write(
      'budgets.json',
      budgetsOf({'astryx.navigation.push': {ios: {p50Ms: 400, p95Ms: 500}}}),
    );
    const dump = write(
      'dump.json',
      dumpOf('ios', [
        {
          name: 'astryx.navigation.push',
          entryType: 'mark',
          startTime: 1,
          duration: 0,
          detail: {phase: 'start'},
        },
        measure('astryx.navigation.push', 380),
        measure('astryx.navigation.push', 390),
        measure('astryx.navigation.push', 640),
        measure('some.other.measure', 9000),
        {name: 'touchend', entryType: 'event', startTime: 1, duration: 9000},
      ]),
    );
    const result = runChecker(['--dump', dump, '--budgets', budgets]);
    expect(result.code).toBe(1);
    expect(result.stdout).toContain('platform ios: FAIL');
    expect(result.stdout).toMatch(
      /astryx\.navigation\.push\s+over\s+3\s+390\s+640.*p95 640 ms > 500 ms/,
    );
    expect(result.stdout).not.toContain('some.other.measure');
  });

  it('pools several dumps of one platform, checks platforms apart and reports as JSON', () => {
    const budgets = write(
      'budgets.json',
      budgetsOf({
        'astryx.list.first-rows': {
          ios: {p50Ms: 50, p95Ms: 80},
          android: {p50Ms: 50, p95Ms: 80},
        },
      }),
    );
    const a = write(
      'a.json',
      dumpOf('ios', [
        measure('astryx.list.first-rows', 20),
        measure('astryx.list.first-rows', 30),
      ]),
    );
    const b = write(
      'b.json',
      dumpOf('ios', [measure('astryx.list.first-rows', 40)]),
    );
    const c = write(
      'c.json',
      dumpOf('android', [
        measure('astryx.list.first-rows', 90),
        measure('astryx.list.first-rows', 91),
        measure('astryx.list.first-rows', 92),
      ]),
    );
    const result = runChecker([
      '--dump',
      a,
      '--dump',
      b,
      '--dump',
      c,
      '--budgets',
      budgets,
      '--json',
    ]);
    expect(result.code).toBe(1);
    const report = JSON.parse(result.stdout);
    expect(report.ok).toBe(false);
    expect(
      report.reports.map((r: {platform: string; ok: boolean}) => [
        r.platform,
        r.ok,
      ]),
    ).toEqual([
      ['ios', true],
      ['android', false],
    ]);
    expect(report.reports[0].rows[0]).toEqual(
      expect.objectContaining({
        name: 'astryx.list.first-rows',
        status: 'ok',
        samples: 3,
        p50Ms: 30,
        p95Ms: 40,
      }),
    );
    expect(report.reports[1].rows[0].failures).toEqual([
      'p50 91 ms > 50 ms',
      'p95 92 ms > 80 ms',
    ]);
  });

  it('too few samples is no data unless required; maxCount counts every sample; unbudgeted metrics are listed', () => {
    const budgets = write(
      'budgets.json',
      budgetsOf({
        'astryx.sheet.open': {ios: {p50Ms: 500, p95Ms: 700}},
        'astryx.menu.open': {ios: {p50Ms: 100, p95Ms: 200, required: true}},
        'astryx.runtime.long-task': {ios: {maxCount: 0}},
      }),
    );
    const dump = write(
      'dump.json',
      dumpOf('ios', [
        measure('astryx.sheet.open', 400),
        measure('astryx.runtime.long-task', 80),
        measure('astryx.popover.open', 33),
        measure('astryx.popover.open', 35),
      ]),
    );
    const result = runChecker(['--dump', dump, '--budgets', budgets]);
    expect(result.code).toBe(1);
    expect(result.stdout).toMatch(/astryx\.sheet\.open\s+no-data\s+1/);
    expect(result.stdout).toMatch(
      /astryx\.menu\.open\s+missing\s+0.*required: 0 of 3 samples/,
    );
    expect(result.stdout).toMatch(
      /astryx\.runtime\.long-task\s+over\s+1.*1 measures > 0/,
    );
    expect(result.stdout).toMatch(/astryx\.popover\.open\s+unbudgeted\s+2/);
  });

  it('--platform overrides the dump platform; --suggest prints rows the run would pass', () => {
    const budgets = write(
      'budgets.json',
      budgetsOf({'astryx.menu.open': {android: {p50Ms: 100, p95Ms: 200}}}, 2),
    );
    const dump = write(
      'dump.json',
      dumpOf('ios', [
        measure('astryx.menu.open', 88),
        measure('astryx.menu.open', 101),
      ]),
    );
    const overridden = runChecker([
      '--dump',
      dump,
      '--budgets',
      budgets,
      '--platform',
      'android',
      '--suggest',
    ]);
    expect(overridden.code).toBe(0);
    const report = JSON.parse(overridden.stdout);
    expect(report.reports[0].platform).toBe('android');
    expect(report.suggest.android['astryx.menu.open']).toEqual({
      p50Ms: 110,
      p95Ms: 130,
    });
    const unbudgeted = runChecker(['--dump', dump, '--budgets', budgets]);
    expect(unbudgeted.code).toBe(0);
    expect(unbudgeted.stdout).toMatch(/astryx\.menu\.open\s+unbudgeted/);
  });

  it('a dump without any astryx.* measure fails outright: empty entries, marks only, foreign measures only', () => {
    const budgets = write(
      'budgets.json',
      budgetsOf({'astryx.menu.open': {ios: {p50Ms: 100, p95Ms: 200}}}),
    );
    const empty = runChecker([
      '--dump',
      write('empty.json', dumpOf('ios', [])),
      '--budgets',
      budgets,
    ]);
    expect(empty.code).toBe(1);
    expect(empty.stdout).toContain(
      'platform ios: FAIL (no measures: did the recorder run and the dump include its entries?)',
    );
    const marksOnly = runChecker([
      '--dump',
      write(
        'marks.json',
        dumpOf('ios', [
          {
            name: 'astryx.menu.open',
            entryType: 'mark',
            startTime: 1,
            duration: 0,
            detail: {phase: 'start'},
          },
        ]),
      ),
      '--budgets',
      budgets,
    ]);
    expect(marksOnly.code).toBe(1);
    expect(marksOnly.stdout).toContain('FAIL (no measures');
    const foreign = runChecker([
      '--dump',
      write('foreign.json', dumpOf('ios', [measure('other.menu.open', 50)])),
      '--budgets',
      budgets,
      '--json',
    ]);
    expect(foreign.code).toBe(1);
    expect(JSON.parse(foreign.stdout).reports[0]).toEqual(
      expect.objectContaining({
        platform: 'ios',
        ok: false,
        reason: expect.stringContaining('no measures'),
      }),
    );
    // The package budgets require the Labs scenario's metrics on ios and android: a dump missing one fails.
    const partial = runChecker([
      '--dump',
      write(
        'partial.json',
        dumpOf('ios', [
          measure('astryx.sheet.open', 400),
          measure('astryx.sheet.open', 410),
          measure('astryx.sheet.open', 420),
        ]),
      ),
      '--budgets',
      PACKAGE_BUDGETS,
    ]);
    expect(partial.code).toBe(1);
    expect(partial.stdout).toMatch(/astryx\.screen\.first-content\s+missing/);
    expect(partial.stdout).toMatch(/astryx\.sheet\.open\s+ok/);
  });

  it('clocks: a dump on another clock than the platform budgets fails as not comparable; the right clock passes', () => {
    const budgets = write('budgets.json', {
      ...budgetsOf(
        {'astryx.navigation.push': {android: {p50Ms: 500, p95Ms: 700}}},
        1,
      ),
      clocks: {android: 'frame-clock'},
    });
    const step = runChecker([
      '--dump',
      write(
        'step.json',
        dumpOf('android', [measure('astryx.navigation.push', 70)], {
          clock: 'wall-clock',
        }),
      ),
      '--budgets',
      budgets,
    ]);
    expect(step.code).toBe(1);
    expect(step.stdout).toContain(
      'platform android: FAIL (clock: dump on wall-clock, budgets sized on frame-clock (not comparable))',
    );
    const frame = runChecker([
      '--dump',
      write(
        'frame.json',
        dumpOf('android', [measure('astryx.navigation.push', 414)], {
          clock: 'frame-clock',
        }),
      ),
      '--budgets',
      budgets,
    ]);
    expect(frame.code).toBe(0);
    expect(frame.stdout).toContain('platform android: PASS');
    // The package budgets: ios dumps are on performance.now.
    const sample = runChecker([
      '--dump',
      SAMPLE_DUMP,
      '--budgets',
      PACKAGE_BUDGETS,
    ]);
    expect(sample.code).toBe(0);
    const badClocks = runChecker([
      '--dump',
      SAMPLE_DUMP,
      '--budgets',
      write('c.json', {
        ...budgetsOf({'astryx.menu.open': {ios: {p50Ms: 1}}}),
        clocks: {ios: 3},
      }),
    ]);
    expect(badClocks.code).toBe(2);
    expect(badClocks.stderr).toContain('"clocks" / ios must be a clock name');
  });

  it('malformed inputs exit 2 with the reason', () => {
    const budgets = write(
      'budgets.json',
      budgetsOf({'astryx.menu.open': {ios: {p50Ms: 100}}}),
    );
    expect(runChecker([])).toEqual(expect.objectContaining({code: 2}));
    const wrongFormat = runChecker([
      '--dump',
      write('d.json', {format: 'nope', platform: 'ios', entries: []}),
      '--budgets',
      budgets,
    ]);
    expect(wrongFormat.code).toBe(2);
    expect(wrongFormat.stderr).toContain(
      'expected "format": "astryx-performance-marks/1"',
    );
    const badEntry = runChecker([
      '--dump',
      write(
        'e.json',
        dumpOf('ios', [
          {name: 'astryx.menu.open', entryType: 'measure', startTime: 1},
        ]),
      ),
      '--budgets',
      budgets,
    ]);
    expect(badEntry.code).toBe(2);
    expect(badEntry.stderr).toContain('numeric "startTime" and "duration"');
    const badBudget = runChecker([
      '--dump',
      write('f.json', dumpOf('ios', [])),
      '--budgets',
      write('b.json', budgetsOf({'astryx.menu.open': {ios: {p50: 100}}})),
    ]);
    expect(badBudget.code).toBe(2);
    expect(badBudget.stderr).toContain('unknown key "p50"');
    const badName = runChecker([
      '--dump',
      write('g.json', dumpOf('ios', [])),
      '--budgets',
      write('c.json', budgetsOf({'menu.open': {ios: {p50Ms: 100}}})),
    ]);
    expect(badName.code).toBe(2);
    expect(badName.stderr).toContain('not an astryx.<area>.<metric> name');
    const notJson = runChecker([
      '--dump',
      write('h.json', '{nope'),
      '--budgets',
      budgets,
    ]);
    expect(notJson.code).toBe(2);
    expect(notJson.stderr).toContain('is not JSON');
  });
});

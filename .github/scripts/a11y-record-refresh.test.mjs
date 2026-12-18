/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * @file The accessibility contract record refresh: its workflow shape, the
 *   coverage warning and drift rule, and the regenerated record.
 * @input .github/workflows/a11y-record-refresh.yml and fixture leg logs.
 * @output Vitest cases.
 * @position .github/scripts — tests a11y-record-refresh.mjs
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  BRANCH,
  MIN_RECORDED_SHARE,
  earlyWarning,
  prBody,
  legLogs,
  main,
  refreshReasons,
  regenerate,
} from './a11y-record-refresh.mjs';
import {legFactor} from './node-time-drift.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const workflowText = fs.readFileSync(
  path.join(ROOT, '.github/workflows/a11y-record-refresh.yml'),
  'utf8',
);
const workflow = yaml.parse(workflowText);
const job = workflow.jobs.refresh;
const D = ' \u203A ';

/** One Playwright list-reporter line, as a contract leg prints it. */
const line = (leg, file, title, seconds) =>
  `Accessibility spec-test contracts (${leg}/7)\tRun\t  \u2713  1 [chromium] \u203A ${file}:10:3 \u203A ${title} (${seconds}s)`;
const spec = name =>
  `packages/core/src/${name}/__tests__/${name}.a11y.chromium.spec.ts`;

/** A run where leg 1 ran `count` files of one 10 s test each. */
function run(names, {leg = 1, seconds = 10} = {}) {
  return names
    .map(name => line(leg, spec(name), 'renders', seconds))
    .join('\n');
}

describe('the accessibility contract record refresh workflow', () => {
  it('follows main release checks, with a weekly backstop and a dispatch', () => {
    expect(Object.keys(workflow.on).sort()).toEqual([
      'schedule',
      'workflow_dispatch',
      'workflow_run',
    ]);
    expect(workflow.on.workflow_run).toMatchObject({
      workflows: ['CI'],
      types: ['completed'],
      branches: ['main'],
    });
    expect(job.if).toContain(
      "github.event.workflow_run.event == 'workflow_dispatch'",
    );
    expect(job.if).toContain("github.event.workflow_run.head_branch == 'main'");
  });

  it('grants write access to its one job only, and only for contents and pull requests', () => {
    expect(Object.keys(workflow.jobs)).toEqual(['refresh']);
    expect(job.permissions).toEqual({
      actions: 'read',
      contents: 'write',
      'pull-requests': 'write',
    });
  });

  it('runs one refresh at a time and never cancels one', () => {
    expect(workflow.concurrency).toEqual({
      group: 'a11y-record-refresh',
      'cancel-in-progress': false,
    });
    expect(workflow.permissions).toEqual({});
  });

  it('reads only the contract legs that succeeded', () => {
    const legs = job.steps.find(step => step.id === 'legs').run;
    expect(legs).toContain('Accessibility spec-test contracts');
    expect(legs).toContain('.conclusion == "success"');
    expect(legs).toContain('filter=latest');
  });

  it('checks out and installs only for a run with contract legs', () => {
    const found = job.steps.findIndex(step => step.id === 'legs');
    expect(found).toBe(0);
    for (const step of job.steps.slice(1))
      expect(step.if, step.name ?? step.uses).toBeTruthy();
    for (const id of ['run', 'check'])
      expect(job.steps.find(step => step.id === id).if).toBe(
        "steps.legs.outputs.count != '0'",
      );
    const setup = job.steps.filter(step =>
      /actions\/checkout|\.\/\.github\/actions\/setup/.test(step.uses ?? ''),
    );
    expect(setup).toHaveLength(2);
    for (const step of setup)
      expect(step.if).toBe("steps.legs.outputs.count != '0'");
  });

  it('appends every leg to one run log', () => {
    const read = job.steps.find(step => step.id === 'run').run;
    expect(read).toMatch(/^\s*: > "\$RUNNER_TEMP\/release-run\.log"$/m);
    expect(read).toContain('>> "$RUNNER_TEMP/release-run.log"');
    // Only the reset line writes the run log with a single `>`.
    const writes = read
      .split('\n')
      .filter(line => line.includes('"$RUNNER_TEMP/release-run.log"'))
      .map(line => line.trim());
    expect(
      writes.filter(
        line => !line.includes('>> "$RUNNER_TEMP/release-run.log"'),
      ),
    ).toEqual([': > "$RUNNER_TEMP/release-run.log"']);
  });

  it('prefixes each log line with a leg name that holds a slash', () => {
    const read = job.steps.find(step => step.id === 'run').run;
    const prefix = /awk -v prefix="\$name" '[^']*'/.exec(read)?.[0];
    expect(prefix).toBeTruthy();
    const out = spawnSync(
      'bash',
      [
        '-c',
        `name='Accessibility spec-test contracts (1/7)'; printf 'a\\nb\\n' | ${prefix}`,
      ],
      {encoding: 'utf8'},
    );
    expect(out.status).toBe(0);
    expect(out.stdout).toBe(
      'Accessibility spec-test contracts (1/7)\tlog\ta\nAccessibility spec-test contracts (1/7)\tlog\tb\n',
    );
  });

  it('regenerates only when the check says so, and pushes only a changed record', () => {
    const check = job.steps.find(step => step.id === 'check');
    expect(check.run).toBe(
      'node .github/scripts/a11y-record-refresh.mjs check --log "$RUNNER_TEMP/release-run.log" --reasons "$RUNNER_TEMP/refresh-reasons.json" --github-output',
    );
    const record = job.steps.find(step => step.id === 'record');
    expect(record.if).toBe("steps.check.outputs.refresh == 'true'");
    expect(record.run).toContain(
      'node .github/scripts/a11y-record-refresh.mjs regenerate --log "$RUNNER_TEMP/release-run.log"',
    );
    // `changed` is true exactly when the record differs.
    expect(record.run).toMatch(
      /if git diff --quiet -- \.github\/a11y-contract-durations\.json; then\s+echo "changed=false" >> "\$GITHUB_OUTPUT"\s+else\s+echo "changed=true" >> "\$GITHUB_OUTPUT"\s+fi/,
    );
    const push = job.steps.find(step =>
      (step.name ?? '').startsWith('Push the record'),
    );
    expect(push.if).toBe("steps.record.outputs.changed == 'true'");
    expect(push.run).toContain('git add .github/a11y-contract-durations.json');
    // A branch that already carries the record is not pushed again; any
    // other record is committed as the Actions bot and force-pushed.
    expect(push.run).toMatch(
      /if git fetch --quiet origin refs\/heads\/ci\/a11y-contract-durations-refresh &&\s+git diff --quiet FETCH_HEAD -- \.github\/a11y-contract-durations\.json; then\s+echo "The refresh branch already carries this record\."\s+else\s+git add \.github\/a11y-contract-durations\.json\s+git -c user\.name='github-actions\[bot\]' -c user\.email='[^']+' commit --quiet -m '[^']+'\s+git push --force origin HEAD:refs\/heads\/ci\/a11y-contract-durations-refresh\s+fi/,
    );
    expect(push.run).toContain(
      'node .github/scripts/a11y-record-refresh.mjs pr --run-url "$RUN_URL" --reasons "$RUNNER_TEMP/refresh-reasons.json"',
    );
    // Only the script opens a pull request, and it reuses the open one.
    expect(workflowText).not.toContain('gh pr create');
  });

  it('pushes only its fixed branch, never main, and fails on nothing it finds', () => {
    // The workflow's only push targets the refresh branch: every line that
    // runs `git … push` is that one, and no step writes main's ref or any
    // ref through the API.
    const pushes = workflowText
      .split('\n')
      .filter(line => /\bgit\b.*\bpush\b/.test(line))
      .map(line => line.trim());
    // The job's `if` reads `github.ref`; no step script names main's ref.
    for (const step of job.steps.filter(each => each.run))
      expect(step.run, step.name).not.toMatch(
        /(?:HEAD:|refs\/heads\/)main\b|git\/refs/,
      );
    expect(pushes).toEqual([
      `git push --force origin HEAD:refs/heads/${BRANCH}`,
    ]);
    const check = job.steps.find(step => step.id === 'check');
    expect(check.run).toContain('--github-output');
    expect(check['continue-on-error']).toBeUndefined();
  });
});

describe('the record check', () => {
  const names = Array.from({length: 20}, (_, i) => `C${i}`);
  const all = Object.fromEntries(names.map(name => [spec(name), 10]));

  it('warns and refreshes past one file in twenty without a time, naming the heaviest', () => {
    const recorded = {...all};
    delete recorded[spec('C3')];
    delete recorded[spec('C4')];
    const log = `${run(names)}\n${line(1, spec('C4'), 'slow', 70)}`;
    const reasons = refreshReasons({recorded: {seconds: recorded}, log});
    expect(reasons.coverage).toMatchObject({
      total: 20,
      recorded: 18,
      fresh: false,
    });
    expect(reasons.refresh).toBe(true);
    expect(reasons.unrecorded[0]).toEqual({file: spec('C4'), measured: 80});
    const warning = earlyWarning(reasons);
    expect(warning).toContain('2 of 20');
    expect(warning).toContain('nothing fails on it');
    expect(warning).toContain(spec('C4'));
  });

  it('stays quiet at nineteen in twenty', () => {
    const recorded = {...all};
    delete recorded[spec('C3')];
    const reasons = refreshReasons({
      recorded: {seconds: recorded},
      log: run(names),
    });
    expect(reasons.coverage.share).toBe(MIN_RECORDED_SHARE);
    expect(reasons.refresh).toBe(false);
    expect(earlyWarning(reasons)).toBe('');
  });

  it('refreshes for a recorded file far past its entry once the leg slowdown is out', () => {
    // Every file runs at its entry except C0, which takes 80 s against 10.
    const log = [run(names.slice(1)), line(1, spec('C0'), 'renders', 80)].join(
      '\n',
    );
    const reasons = refreshReasons({recorded: {seconds: all}, log});
    expect(reasons.drifted).toEqual([
      {file: spec('C0'), recorded: 10, measured: 80},
    ]);
    expect(reasons.refresh).toBe(true);
  });

  it('judges a file the split cut across two legs on its summed time', () => {
    // C0's entry is 100 s; it runs 90 s in each of two legs, 180 s in all.
    const recorded = {...all, [spec('C0')]: 100};
    const log = [
      run(names.slice(1, 10), {leg: 1}),
      line(1, spec('C0'), 'part one', 90),
      run(names.slice(10), {leg: 2}),
      line(2, spec('C0'), 'part two', 90),
    ].join('\n');
    const reasons = refreshReasons({recorded: {seconds: recorded}, log});
    expect(reasons.drifted).toEqual([
      {file: spec('C0'), recorded: 100, measured: 180},
    ]);
    expect(reasons.refresh).toBe(true);
  });

  it('takes a slow leg\u2019s slowdown out before it judges drift', () => {
    // A runner that runs everything twice as slow raises nothing: 240 s
    // against 120 s would cross the minute margin without the division.
    const slowAll = Object.fromEntries(names.map(name => [spec(name), 120]));
    const reasons = refreshReasons({
      recorded: {seconds: slowAll},
      log: run(names, {seconds: 240}),
    });
    const measured = Object.fromEntries(names.map(name => [spec(name), 240]));
    expect(legFactor(measured, slowAll, new Set()).factor).toBe(2);
    expect(reasons.drifted).toEqual([]);
    expect(reasons.refresh).toBe(false);
  });

  it('takes each leg\u2019s own slowdown, not one for the whole run', () => {
    // Leg 1 runs seven files at twice their entries; leg 2 runs five at their
    // entries and D at twice its 100 s entry. One slowdown for the whole run
    // (2, the median of twelve ratios) would hide D's drift.
    const slow = ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
    const even = ['E0', 'E1', 'E2', 'E3', 'E4'];
    const recorded = {
      ...Object.fromEntries([...slow, ...even].map(name => [spec(name), 120])),
      [spec('D')]: 100,
    };
    const log = [
      run(slow, {leg: 1, seconds: 240}),
      run(even, {leg: 2, seconds: 120}),
      line(2, spec('D'), 'renders', 200),
    ].join('\n');
    const reasons = refreshReasons({recorded: {seconds: recorded}, log});
    expect(reasons.drifted).toEqual([
      {file: spec('D'), recorded: 100, measured: 200},
    ]);
  });

  it('reads only contract legs from the run log', () => {
    const log = [
      run(['C0']),
      `test-node (1/5)\tRun\t  \u2713  1 [chromium] \u203A ${spec('C9')}:1:1 \u203A x (9s)`,
    ].join('\n');
    expect([...legLogs(log).keys()]).toEqual([
      'Accessibility spec-test contracts (1/7)',
    ]);
  });
});

describe('the check command', () => {
  it('exits 0 and writes refresh=true for a stale record', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-refresh-'));
    const names = Array.from({length: 20}, (_, i) => `C${i}`);
    const seconds = Object.fromEntries(
      names.slice(2).map(name => [spec(name), 10]),
    );
    const durations = path.join(dir, 'durations.json');
    fs.writeFileSync(durations, JSON.stringify({seconds, tests: {}}));
    fs.writeFileSync(path.join(dir, 'run.log'), run(names));
    const output = path.join(dir, 'output');
    fs.writeFileSync(output, '');
    const summary = path.join(dir, 'summary');
    fs.writeFileSync(summary, '');
    const saved = process.env.GITHUB_OUTPUT;
    const savedSummary = process.env.GITHUB_STEP_SUMMARY;
    const log = console.log;
    process.env.GITHUB_OUTPUT = output;
    process.env.GITHUB_STEP_SUMMARY = summary;
    console.log = () => {};
    try {
      const code = main(
        [
          'check',
          '--log',
          path.join(dir, 'run.log'),
          '--reasons',
          path.join(dir, 'reasons.json'),
          '--github-output',
        ],
        {durations},
      );
      expect(code).toBe(0);
      expect(fs.readFileSync(output, 'utf8')).toBe('refresh=true\n');
      // The step summary names the heaviest unrecorded files.
      expect(fs.readFileSync(summary, 'utf8')).toContain(spec('C0'));
      expect(
        JSON.parse(fs.readFileSync(path.join(dir, 'reasons.json'), 'utf8'))
          .coverage,
      ).toMatchObject({total: 20, recorded: 18, fresh: false});
    } finally {
      if (saved === undefined) delete process.env.GITHUB_OUTPUT;
      else process.env.GITHUB_OUTPUT = saved;
      if (savedSummary === undefined) delete process.env.GITHUB_STEP_SUMMARY;
      else process.env.GITHUB_STEP_SUMMARY = savedSummary;
      console.log = log;
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
});

describe('the check command on a drifted record', () => {
  it('exits 0 and writes refresh=true when a recorded file drifted', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-refresh-'));
    const names = Array.from({length: 20}, (_, i) => `C${i}`);
    const seconds = Object.fromEntries(names.map(name => [spec(name), 10]));
    const durations = path.join(dir, 'durations.json');
    fs.writeFileSync(durations, JSON.stringify({seconds, tests: {}}));
    fs.writeFileSync(
      path.join(dir, 'run.log'),
      [run(names.slice(1)), line(1, spec('C0'), 'renders', 80)].join('\n'),
    );
    const output = path.join(dir, 'output');
    const summary = path.join(dir, 'summary');
    fs.writeFileSync(output, '');
    fs.writeFileSync(summary, '');
    const saved = [process.env.GITHUB_OUTPUT, process.env.GITHUB_STEP_SUMMARY];
    const log = console.log;
    process.env.GITHUB_OUTPUT = output;
    process.env.GITHUB_STEP_SUMMARY = summary;
    console.log = () => {};
    try {
      const code = main(
        [
          'check',
          '--log',
          path.join(dir, 'run.log'),
          '--reasons',
          path.join(dir, 'reasons.json'),
          '--github-output',
        ],
        {durations},
      );
      expect(code).toBe(0);
      expect(fs.readFileSync(output, 'utf8')).toBe('refresh=true\n');
      expect(
        JSON.parse(fs.readFileSync(path.join(dir, 'reasons.json'), 'utf8'))
          .drifted,
      ).toEqual([{file: spec('C0'), recorded: 10, measured: 80}]);
    } finally {
      for (const [name, value] of [
        ['GITHUB_OUTPUT', saved[0]],
        ['GITHUB_STEP_SUMMARY', saved[1]],
      ]) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
      console.log = log;
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
});

describe('the regenerate command and the pull request body', () => {
  it('writes the record and exits 0', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-refresh-'));
    const durations = path.join(dir, 'durations.json');
    fs.writeFileSync(durations, JSON.stringify({seconds: {}, tests: {}}));
    fs.writeFileSync(path.join(dir, 'run.log'), run(['A']));
    const log = console.log;
    console.log = () => {};
    try {
      expect(
        main(['regenerate', '--log', path.join(dir, 'run.log')], {durations}),
      ).toBe(0);
      const written = JSON.parse(fs.readFileSync(durations, 'utf8'));
      expect(written.seconds[spec('A')]).toBe(10);
      expect(written.tests[`${spec('A')}${D}renders`]).toBe(10);
    } finally {
      console.log = log;
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it('opens or refreshes the one pull request on its fixed branch', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-refresh-'));
    const reasonsFile = path.join(dir, 'reasons.json');
    fs.writeFileSync(
      reasonsFile,
      JSON.stringify(
        refreshReasons({recorded: {seconds: {}}, log: run(['A'])}),
      ),
    );
    const calls = [];
    const gh = ghArgs => {
      calls.push(ghArgs);
      return ghArgs[1] === 'list' ? '[]' : 'https://example.invalid/pr/1\n';
    };
    const log = console.log;
    console.log = () => {};
    try {
      expect(
        main(
          [
            'pr',
            '--run-url',
            'https://example.invalid/run',
            '--reasons',
            reasonsFile,
          ],
          {gh},
        ),
      ).toBe(0);
    } finally {
      console.log = log;
      fs.rmSync(dir, {recursive: true, force: true});
    }
    expect(calls.map(call => call.slice(0, 2))).toEqual([
      ['pr', 'list'],
      ['pr', 'create'],
    ]);
    for (const call of calls)
      expect(call[call.indexOf('--head') + 1]).toBe(BRANCH);
  });

  it('names the heaviest unrecorded files in the pull request body', () => {
    const names = Array.from({length: 20}, (_, i) => `C${i}`);
    const seconds = Object.fromEntries(
      names.slice(2).map(name => [spec(name), 10]),
    );
    const reasons = refreshReasons({
      recorded: {seconds},
      log: run(names),
    });
    const body = prBody({reasons, runUrl: 'https://example.invalid/run'});
    expect(body).toContain(spec('C0'));
    expect(body).toContain('18 of the 20');
  });
});

describe('the regenerated record', () => {
  it('records new tests, keeps unrecorded entries, and keeps each file at the sum of its tests', () => {
    // Recorded files that run at their entries keep the leg's slowdown at 1.
    const fillers = ['F0', 'F1', 'F2', 'F3', 'F4'];
    const record = {
      $comment: 'kept',
      seconds: {
        [spec('A')]: 10,
        [spec('Gone')]: 33,
        ...Object.fromEntries(fillers.map(name => [spec(name), 10])),
      },
      tests: {
        [`${spec('A')}${D}one`]: 10,
        [`${spec('Gone')}${D}x`]: 33,
        ...Object.fromEntries(
          fillers.map(name => [`${spec(name)}${D}renders`, 10]),
        ),
      },
    };
    const log = [
      run(fillers),
      line(1, spec('A'), 'one', 10),
      line(1, spec('A'), 'two', 5),
      line(1, spec('B'), 'new', 12),
    ].join('\n');
    const {record: next} = regenerate(record, log);
    expect(next.$comment).toBe('kept');
    expect(next.tests[`${spec('A')}${D}two`]).toBe(5);
    expect(next.tests[`${spec('B')}${D}new`]).toBe(12);
    expect(next.seconds[spec('Gone')]).toBe(33);
    expect(next.seconds[spec('A')]).toBe(15);
    expect(next.seconds[spec('B')]).toBe(12);
    for (const [file, value] of Object.entries(next.seconds)) {
      const sum = Object.entries(next.tests)
        .filter(([key]) => key.split(D)[0] === file)
        .reduce((total, [, time]) => total + time, 0);
      expect(value, file).toBeGreaterThanOrEqual(sum * 0.9);
    }
  });

  it('records nothing new from a slow leg that ran every test at the same ratio', () => {
    const fillers = ['F0', 'F1', 'F2', 'F3', 'F4', 'F5'];
    const record = {
      seconds: Object.fromEntries(fillers.map(name => [spec(name), 120])),
      tests: Object.fromEntries(
        fillers.map(name => [`${spec(name)}${D}renders`, 120]),
      ),
    };
    const {record: next, factors} = regenerate(
      record,
      run(fillers, {seconds: 240}),
    );
    expect(factors).toEqual([2]);
    expect(next.tests).toEqual(record.tests);
    expect(next.seconds).toEqual(record.seconds);
  });

  it('keeps a file at the sum of its tests when the run measured only some of them', () => {
    // Only A's first test ran; its second keeps its recorded 20 s.
    const record = {
      seconds: {[spec('A')]: 30},
      tests: {[`${spec('A')}${D}one`]: 10, [`${spec('A')}${D}two`]: 20},
    };
    const {record: next} = regenerate(record, line(1, spec('A'), 'one', 10));
    expect(next.seconds[spec('A')]).toBe(30);
  });

  it('keeps a recorded test that moved only a little', () => {
    const fillers = ['F0', 'F1', 'F2'];
    const record = {
      seconds: {
        [spec('A')]: 10,
        ...Object.fromEntries(fillers.map(name => [spec(name), 10])),
      },
      tests: {[`${spec('A')}${D}one`]: 10},
    };
    const log = [run(fillers), line(1, spec('A'), 'one', 12)].join('\n');
    const {record: next} = regenerate(record, log);
    expect(next.tests[`${spec('A')}${D}one`]).toBe(10);
  });
});

/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * @file The accessibility contract record refresh: its workflow shape, the
 *   coverage warning and drift rule, and the regenerated record.
 * @input .github/workflows/a11y-record-refresh.yml and fixture leg logs.
 * @output Vitest cases.
 * @position .github/scripts — tests a11y-record-refresh.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  BRANCH,
  MIN_RECORDED_SHARE,
  earlyWarning,
  legFactor,
  legLogs,
  refreshReasons,
  regenerate,
} from './a11y-record-refresh.mjs';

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

  it('runs one refresh at a time and never cancels one', () => {
    expect(workflow.concurrency).toEqual({
      group: 'a11y-record-refresh',
      'cancel-in-progress': false,
    });
    expect(workflow.permissions).toEqual({});
  });

  it('reads only the contract legs that succeeded', () => {
    const read = job.steps.find(step => step.id === 'run').run;
    expect(read).toContain('Accessibility spec-test contracts');
    expect(read).toContain('.conclusion == "success"');
    expect(read).toContain('filter=latest');
  });

  it('pushes only its fixed branch, never main, and fails on nothing it finds', () => {
    expect(workflowText).toContain(`HEAD:refs/heads/${BRANCH}`);
    expect(workflowText).not.toMatch(/HEAD:(refs\/heads\/)?main\b/);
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

  it('takes a slow leg\u2019s slowdown out before it judges drift', () => {
    // A runner that runs everything twice as slow raises nothing.
    const reasons = refreshReasons({
      recorded: {seconds: all},
      log: run(names, {seconds: 20}),
    });
    expect(legFactor({[spec('C0')]: 20, [spec('C1')]: 20}, all)).toBe(2);
    expect(reasons.drifted).toEqual([]);
    expect(reasons.refresh).toBe(false);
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

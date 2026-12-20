// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The shared CI count as a command: a tool that grants CI capacity
 *   reads CI the way the admission action does (count.mjs, spec:AST-030 FR16).
 * @input count.mjs, ci.yml, and a stub `gh` that answers the API reads.
 * @output A pull request's peak from ci.yml and its labels, and the command's
 *   count, fit and failure exit.
 * @position Node contract beside ci-admission.test.mjs, which runs the same
 *   count inside the action.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {afterAll, describe, expect, it} from 'vitest';

import {
  CI_CEILING,
  FIRST_PAGE,
  JOB_PAGE,
  SMALL_MOST,
  pullRequestPeak,
  readAllJobs,
  readJobsPage,
} from '../actions/ci-admission/count.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const COUNT = path.join(root, '.github/actions/ci-admission/count.mjs');
const workflow = fs.readFileSync(
  path.join(root, '.github/workflows/ci.yml'),
  'utf8',
);
const scratch = [];
afterAll(() => {
  for (const dir of scratch) fs.rmSync(dir, {recursive: true, force: true});
});

describe("a pull request's peak", () => {
  it("is ci.yml's pull-request peak plus the jobs its labels add", () => {
    const base = pullRequestPeak(workflow, []);
    // The release-check's own peak (the number before `||`) is checked in
    // ci-admission.test.mjs against the jobs a release-check holds at once.
    expect(workflow).toMatch(
      new RegExp(
        `peak: \\$\\{\\{ github\\.event_name == 'workflow_dispatch' && \\(inputs\\.operation == 'webkit-interaction' && \\d+ \\|\\| \\d+\\) \\|\\| ${base} \\}\\}`,
      ),
    );
    const legs = JSON.parse(/label-legs: '([^']*)'/.exec(workflow)[1]);
    expect(pullRequestPeak(workflow, ['ci:run-visual'])).toBe(
      base + legs['ci:run-visual'],
    );
    expect(pullRequestPeak(workflow, Object.keys(legs))).toBe(
      base + Object.values(legs).reduce((total, jobs) => total + jobs, 0),
    );
    // A label that adds no suite adds no jobs.
    expect(pullRequestPeak(workflow, ['CLA Signed'])).toBe(base);
  });

  it("adds an unlabelled pull request's own swizzle legs, as admission does, and not with ci:run-swizzle", () => {
    const base = pullRequestPeak(workflow, []);
    const legs = JSON.parse(/label-legs: '([^']*)'/.exec(workflow)[1]);
    expect(pullRequestPeak(workflow, [], 8)).toBe(base + 8);
    expect(pullRequestPeak(workflow, ['ci:run-visual'], 8)).toBe(
      base + legs['ci:run-visual'] + 8,
    );
    // The label's own reservation replaces the auto legs.
    expect(pullRequestPeak(workflow, ['ci:run-swizzle'], 8)).toBe(
      base + (legs['ci:run-swizzle'] ?? 0),
    );
  });
});

describe('the count command', () => {
  // A stub `gh` that answers `gh api <path>` from a fixture, or fails.
  function stubGh(fixture) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-count-'));
    scratch.push(dir);
    fs.writeFileSync(path.join(dir, 'fixture.json'), JSON.stringify(fixture));
    fs.writeFileSync(
      path.join(dir, 'gh'),
      [
        `#!${process.execPath}`,
        "const fixture = require(require('path').join(__dirname, 'fixture.json'));",
        'const [, , command, route] = process.argv;',
        "if (command !== 'api' || fixture.fail) process.exit(1);",
        'const key = Object.keys(fixture).find(prefix => route.startsWith(prefix));',
        'if (key == null) process.exit(1);',
        'process.stdout.write(JSON.stringify(fixture[key]));',
        '',
      ].join('\n'),
      {mode: 0o755},
    );
    return dir;
  }
  const now = new Date().toISOString();
  const longAgo = new Date(Date.now() - 30 * 60_000).toISOString();
  // One pull-request CI run admitted half an hour ago with 20 live jobs, and
  // one small workflow's run.
  const fixture = {
    'repos/o/r/actions/runs?status=in_progress': {
      workflow_runs: [
        {
          id: 11,
          event: 'pull_request',
          path: '.github/workflows/ci.yml',
          updated_at: now,
        },
        {
          id: 12,
          event: 'pull_request',
          path: '.github/workflows/lint.yml',
          updated_at: now,
        },
      ],
    },
    'repos/o/r/actions/runs?status=queued': {workflow_runs: []},
    'repos/o/r/actions/runs/11/jobs': {
      jobs: [
        {
          name: 'admission',
          status: 'completed',
          conclusion: 'success',
          steps: [
            {
              name: 'Wait for room under the CI ceiling',
              status: 'completed',
              started_at: longAgo,
              completed_at: longAgo,
            },
          ],
        },
        ...Array.from({length: 20}, () => ({status: 'in_progress', steps: []})),
      ],
    },
    // Before pulls/7: the stub answers the first key a route starts with.
    'repos/o/r/pulls/7/files': [{filename: 'docs/x.md'}],
    'repos/o/r/pulls/7': {labels: [{name: 'CLA Signed'}]},
  };
  const run = (args, data = fixture) =>
    spawnSync(process.execPath, [COUNT, ...args], {
      encoding: 'utf8',
      env: {...process.env, PATH: `${stubGh(data)}:${process.env.PATH}`},
    });

  it("counts CI as the admission action does, with the pull request's peak and the tool's reservations", () => {
    const result = run(['--repo', 'o/r', '--pr', '7', '--reserved', '5']);
    expect(result.status, result.stderr).toBe(0);
    const look = JSON.parse(result.stdout);
    const peak = pullRequestPeak(workflow, ['CLA Signed']);
    // 20 live jobs, small workflows at their floor, and 5 reserved.
    expect(look).toMatchObject({
      others: 20 + SMALL_MOST + 5,
      reserved: 5,
      peak,
      ceiling: CI_CEILING,
      fits: 20 + SMALL_MOST + 5 + peak <= CI_CEILING,
      mainWaiting: false,
      // Two run listings, one CI run's jobs, the pull request's labels and
      // its files (for its own swizzle legs).
      calls: 5,
    });
    // A Core source change adds the swizzle legs admission counts for it.
    const core = JSON.parse(
      run(['--repo', 'o/r', '--pr', '7'], {
        ...fixture,
        'repos/o/r/pulls/7/files': [
          {filename: 'packages/core/src/Button/Button.tsx'},
        ],
      }).stdout,
    );
    expect(core.peak).toBe(pullRequestPeak(workflow, ['CLA Signed'], 8));
    // Reservations that fill CI leave no room: 20 + 18 + 90 is over the
    // ceiling before the peak.
    const full = JSON.parse(
      run(['--repo', 'o/r', '--pr', '7', '--reserved', '90']).stdout,
    );
    expect(full.fits).toBe(false);
    // `--peak` sets the peak instead of the pull request's labels.
    expect(JSON.parse(run(['--repo', 'o/r', '--peak', '30']).stdout).peak).toBe(
      30,
    );
  });

  it("leaves out the pull request's own run with --run, and runs through a symlinked path", () => {
    // Its own waiting run is not counted twice.
    const own = JSON.parse(
      run(['--repo', 'o/r', '--peak', '16', '--run', '11']).stdout,
    );
    expect(own.others).toBe(SMALL_MOST);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-count-link-'));
    scratch.push(dir);
    const link = path.join(dir, 'count.mjs');
    fs.symlinkSync(COUNT, link);
    const linked = spawnSync(
      process.execPath,
      [link, '--repo', 'o/r', '--peak', '16'],
      {
        encoding: 'utf8',
        env: {...process.env, PATH: `${stubGh(fixture)}:${process.env.PATH}`},
      },
    );
    expect(linked.status, linked.stderr).toBe(0);
    expect(JSON.parse(linked.stdout).others).toBe(20 + SMALL_MOST);
  });

  it('exits 2 when a lookup fails or the arguments are incomplete, which the tool reads as no room', () => {
    expect(run(['--repo', 'o/r', '--pr', '7'], {fail: true}).status).toBe(2);
    expect(run(['--repo', 'o/r']).status).toBe(2);
    expect(run(['--pr', '7']).status).toBe(2);
  });
});

// A run of `total` jobs read a page at a time; `fails(perPage, page)` returns
// the HTTP status a page answers with, or nothing for the page itself.
function pagedRun(total, fails = () => undefined) {
  const jobs = Array.from({length: total}, (_, i) => ({
    id: 1000 + i,
    status: 'in_progress',
    steps: [],
  }));
  const asked = [];
  const readPage = async (perPage, page) => {
    asked.push(`${perPage}:${page}`);
    const status = fails(perPage, page);
    if (status) throw Object.assign(new Error(`HTTP ${status}`), {status});
    return {
      jobs: jobs.slice((page - 1) * perPage, page * perPage),
      total_count: total,
    };
  };
  return {jobs, asked, readPage};
}
const ids = jobs => jobs.map(job => job.id);

describe("reading a large run's jobs", () => {
  it('reads a run of up to 100 jobs in one call, as DEC-16 counts a look', async () => {
    for (const total of [71, 100]) {
      const {jobs, asked, readPage} = pagedRun(total);
      const read = await readAllJobs(readPage);
      expect(ids(read.jobs)).toEqual(ids(jobs));
      // A full page of 100 holds every job GitHub counts: no second page.
      expect(asked).toEqual([`${FIRST_PAGE}:1`]);
      expect(read.calls).toBe(1);
    }
  });

  it('reads a 71-job run in at most 80 calls when every page larger than one job answers 502', async () => {
    const {jobs, readPage} = pagedRun(71, perPage =>
      perPage > 1 ? 502 : undefined,
    );
    const read = await readAllJobs(readPage);
    expect(ids(read.jobs)).toEqual(ids(jobs));
    // One page of 100, three of 30, five of 15 and the 71 jobs alone.
    expect(read.calls).toBe(80);
  });

  it('reads a 71-job run whose pages of 100 and 30 answer 502 again from its start, in pages of 15, every job once', async () => {
    const {jobs, asked, readPage} = pagedRun(71, perPage =>
      perPage >= JOB_PAGE ? 502 : undefined,
    );
    const read = await readAllJobs(readPage);
    expect(ids(read.jobs)).toEqual(ids(jobs));
    // The page of 100 fails; each page of 30 fails once and is read as its two
    // pages of 15; the third page's first 15 hold the last 11 jobs.
    expect(asked).toEqual([
      '100:1',
      '30:1',
      '15:1',
      '15:2',
      '30:2',
      '15:3',
      '15:4',
      '30:3',
      '15:5',
    ]);
    expect(read.calls).toBe(9);
  });

  it('reads a page of 15 that answers 504 one job at a time', async () => {
    const {jobs, asked, readPage} = pagedRun(71, (perPage, page) =>
      perPage >= JOB_PAGE || (perPage === 15 && page === 3) ? 504 : undefined,
    );
    const read = await readAllJobs(readPage);
    expect(ids(read.jobs)).toEqual(ids(jobs));
    // Jobs 31 to 45, one page each.
    expect(asked.filter(page => page.startsWith('1:'))).toEqual(
      Array.from({length: 15}, (_, i) => `1:${31 + i}`),
    );
  });

  it('fails, never counting part of the run, when a single job still answers 502', async () => {
    const {readPage} = pagedRun(71, (perPage, page) =>
      perPage > 1 || page === 40 ? 502 : undefined,
    );
    await expect(readAllJobs(readPage)).rejects.toThrow('HTTP 502');
  });

  it('fails at once, without smaller pages, on any other failure', async () => {
    const {asked, readPage} = pagedRun(71, () => 500);
    await expect(readAllJobs(readPage)).rejects.toThrow('HTTP 500');
    expect(asked).toEqual([`${FIRST_PAGE}:1`]);
  });

  it('fails when it keeps fewer jobs than the run has: a job moved onto a page already read', async () => {
    const {jobs, readPage: base} = pagedRun(71, perPage =>
      perPage === FIRST_PAGE ? 502 : undefined,
    );
    // The second page of 30 starts one job early: job 30 comes back twice and
    // job 60 never comes back.
    const readPage = async (perPage, page) =>
      perPage === JOB_PAGE && page === 2
        ? {jobs: jobs.slice(29, 59), total_count: 71}
        : base(perPage, page);
    await expect(readAllJobs(readPage)).rejects.toThrow(
      "read 70 of the run's 71 jobs",
    );
  });

  it('fails on a run longer than its page limit instead of counting part of it', async () => {
    const readPage = async perPage => ({
      jobs: Array.from({length: perPage}, () => ({status: 'in_progress'})),
    });
    await expect(readAllJobs(readPage)).rejects.toThrow(
      'a run with more than 4000 jobs',
    );
  });
});

describe('a page of jobs through the action client', () => {
  const calls = [];
  const client = statuses => async params => {
    calls.push(params);
    const status = statuses.shift();
    if (status) throw Object.assign(new Error(`HTTP ${status}`), {status});
    return {data: {jobs: [], total_count: 0}};
  };
  const params = perPage => ({
    run_id: 1,
    filter: 'latest',
    per_page: perPage,
    page: 1,
  });

  it('sends a page that can be split once, without retries, and leaves a 502 to readAllJobs', async () => {
    calls.length = 0;
    await expect(readJobsPage(client([502]), params(30))).rejects.toThrow(
      'HTTP 502',
    );
    expect(calls).toEqual([{...params(30), request: {retries: 0}}]);
  });

  it('sends a page again with the client retries after any other failure', async () => {
    calls.length = 0;
    expect(await readJobsPage(client([503]), params(100))).toEqual({
      jobs: [],
      total_count: 0,
    });
    expect(calls).toEqual([
      {...params(100), request: {retries: 0}},
      params(100),
    ]);
  });

  it('keeps the client retries for a single job', async () => {
    calls.length = 0;
    await readJobsPage(client([]), params(1));
    expect(calls).toEqual([params(1)]);
  });
});

describe('the count command on a large run', () => {
  // A stub `gh` for one admitted CI run of `total` jobs that answers pages of
  // its jobs, failing with "HTTP 502" on stderr where `fails` says.
  function pagedGh(total, fails) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-count-paged-'));
    scratch.push(dir);
    const now = new Date().toISOString();
    const longAgo = new Date(Date.now() - 30 * 60_000).toISOString();
    fs.writeFileSync(
      path.join(dir, 'gh'),
      [
        `#!${process.execPath}`,
        `const total = ${total}; const fails = ${fails};`,
        'const route = process.argv[3];',
        "if (route.startsWith('repos/o/r/actions/runs?status=in_progress'))",
        `  return process.stdout.write(JSON.stringify({workflow_runs: [{id: 11, event: 'pull_request', path: '.github/workflows/ci.yml', updated_at: '${now}'}]}));`,
        "if (route.startsWith('repos/o/r/actions/runs?status=queued'))",
        '  return process.stdout.write(JSON.stringify({workflow_runs: []}));',
        'const m = /^repos\\/o\\/r\\/actions\\/runs\\/11\\/jobs\\?filter=latest&per_page=(\\d+)&page=(\\d+)$/.exec(route);',
        'if (!m) process.exit(1);',
        'const [perPage, page] = [Number(m[1]), Number(m[2])];',
        "if (fails(perPage, page)) { process.stderr.write('gh: Server Error (HTTP 502)\\n'); process.exit(1); }",
        `const jobs = Array.from({length: total}, (_, i) => i === 0 ? {id: 1, name: 'admission', status: 'completed', conclusion: 'success', steps: [{name: 'Wait for room under the CI ceiling', status: 'completed', started_at: '${longAgo}', completed_at: '${longAgo}'}]} : {id: 1 + i, status: 'in_progress', steps: []});`,
        'process.stdout.write(JSON.stringify({jobs: jobs.slice((page - 1) * perPage, page * perPage)}));',
        '',
      ].join('\n'),
      {mode: 0o755},
    );
    return dir;
  }
  const count = (total, fails) =>
    spawnSync(process.execPath, [COUNT, '--repo', 'o/r', '--peak', '16'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${pagedGh(total, fails)}:${process.env.PATH}`,
      },
    });

  it('counts every live job of a 71-job run whose pages of 100 and 30 answer 502', () => {
    const result = count(71, '(perPage) => perPage >= 30');
    expect(result.status, result.stderr).toBe(0);
    // The admission job is done; the other 70 are live, with small workflows
    // at their floor.
    expect(JSON.parse(result.stdout).others).toBe(70 + SMALL_MOST);
  });

  it('exits 2, as for any failed lookup, when one job stays unreadable', () => {
    const result = count(71, '(perPage, page) => perPage > 1 || page === 40');
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('CI could not be counted');
    expect(result.stderr).toContain('HTTP 502');
  });
});

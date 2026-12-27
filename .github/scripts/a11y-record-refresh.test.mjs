// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file a11y-record-refresh.test.mjs
 * @input The accessibility contract record refresh workflow.
 * @output Its weekly schedule and permissions, and its refresh step run
 *   against a fake `gh`: it records from the newest release check whose jobs
 *   all passed, skips a failed one, leaves the record alone when none passed,
 *   times a new contract spec, pushes only the record to its own branch and
 *   never to `main`.
 * @position A Node test beside the workflow's scripts.
 */

import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterEach, describe, expect, it} from 'vitest';
import yaml from 'yaml';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);
const workflow = yaml.parse(
  fs.readFileSync(
    path.join(ROOT, '.github/workflows/a11y-record-refresh.yml'),
    'utf8',
  ),
);
const job = workflow.jobs.refresh;
const step = job.steps.find(each => each.run);
const RECORD = '.github/a11y-contract-durations.json';

const leg = (n, conclusion = 'success') => ({
  databaseId: 900 + n,
  name: `Accessibility spec-test contracts (${n}/2)`,
  conclusion,
});
const line = (file, title, seconds) =>
  `2026-01-01T00:00:00.0000000Z   \u2713  1 [chromium] \u203a ${file}:3:1 \u203a ${title} (${seconds}s)`;

// A fake `gh`: `run list` and `run view` answer from runs.json through the
// real jq, as gh's --jq does; `api .../jobs/<id>/logs` prints logs/<id>.log.
const FAKE_GH = `#!/bin/bash
set -euo pipefail
echo "$*" >> "$FAKE/calls.txt"
jqexpr=; status=; prev=
for a in "$@"; do [ "$prev" = --jq ] && jqexpr=$a; [ "$prev" = --status ] && status=$a; prev=$a; done
case "$1 $2" in
  "run list") [ -n "\${FAIL_LIST:-}" ] && { echo "HTTP 502" >&2; exit 1; }
    jq -c --arg s "$status" '[.[] | select($s == "" or .conclusion == $s) | {databaseId}]' "$FAKE/runs.json" | jq -r "$jqexpr" ;;
  "run view") jq -c --argjson id "$3" '.[] | select(.databaseId == $id) | {jobs}' "$FAKE/runs.json" | jq -r "$jqexpr"
    [ -n "\${STRAY:-}" ] && touch stray.txt; true ;;
  "api --allow-escape-sequences") id=\${3%/logs}; cat "$FAKE/logs/\${id##*/}.log" ;;
  *) echo "unexpected gh $*" >&2; exit 1 ;;
esac
`;

const dirs = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, {recursive: true});
});

/** Runs the refresh step in a scratch clone of a tiny repository. */
function refresh({runs, logs, record, stray = false, env = {}, branchRecord}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-record-refresh-'));
  dirs.push(dir);
  const repo = path.join(dir, 'repo');
  const fake = path.join(dir, 'fake');
  const git = (...args) =>
    execFileSync('git', args, {cwd: repo, encoding: 'utf8'}).trim();
  for (const file of [
    '.github/scripts/a11y-contract-shard.mjs',
    'scripts/lib/duration-split.mjs',
  ]) {
    fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
    fs.copyFileSync(path.join(ROOT, file), path.join(repo, file));
  }
  // The helper's own tests cover it; here it only reports its call.
  fs.writeFileSync(
    path.join(repo, '.github/scripts/node-record-refresh.mjs'),
    `import fs from 'node:fs';
export function openOrRefresh(gh, pr) {
  fs.writeFileSync(process.env.FAKE + '/pr.json', JSON.stringify(pr));
  return {action: 'created', url: 'https://example.test/pr/1'};
}\n`,
  );
  fs.writeFileSync(
    path.join(repo, RECORD),
    `${JSON.stringify(record, null, 2)}\n`,
  );
  fs.mkdirSync(path.join(fake, 'logs'), {recursive: true});
  fs.writeFileSync(path.join(fake, 'runs.json'), JSON.stringify(runs));
  for (const [id, text] of Object.entries(logs))
    fs.writeFileSync(path.join(fake, 'logs', `${id}.log`), `${text}\n`);
  fs.writeFileSync(path.join(fake, 'gh'), FAKE_GH, {mode: 0o755});
  execFileSync('git', ['init', '--quiet', '--bare', path.join(dir, 'origin')]);
  execFileSync('git', ['init', '--quiet', '--initial-branch=main', repo]);
  git('add', '.');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  git('remote', 'add', 'origin', path.join(dir, 'origin'));
  git('push', '--quiet', 'origin', 'main');
  if (branchRecord) {
    fs.writeFileSync(
      path.join(repo, RECORD),
      `${JSON.stringify(branchRecord, null, 2)}\n`,
    );
    git(
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@t',
      'commit',
      '-qam',
      'refresh',
    );
    git(
      'push',
      '--quiet',
      'origin',
      'HEAD:refs/heads/ci/a11y-durations-refresh',
    );
    git('reset', '--quiet', '--hard', 'HEAD^');
  }
  const result = spawnSync('bash', ['-c', step.run], {
    cwd: repo,
    encoding: 'utf8',
    env: {
      ...process.env,
      ...step.env,
      PATH: `${fake}:${process.env.PATH}`,
      FAKE: fake,
      STRAY: stray ? '1' : '',
      ...env,
      RUNNER_TEMP: fake,
      GITHUB_SERVER_URL: 'https://github.com',
      GITHUB_REPOSITORY: 'meta/astryx',
    },
  });
  const remote = (...args) =>
    execFileSync('git', ['--git-dir', path.join(dir, 'origin'), ...args], {
      encoding: 'utf8',
    }).trim();
  const pr = path.join(fake, 'pr.json');
  return {
    result,
    remote,
    calls: fs.readFileSync(path.join(fake, 'calls.txt'), 'utf8'),
    pr: fs.existsSync(pr) ? JSON.parse(fs.readFileSync(pr, 'utf8')) : null,
  };
}

const A = 'packages/core/src/A.a11y.chromium.spec.ts';
const B = 'packages/core/src/B.a11y.chromium.spec.ts';
const record = {
  $comment: 'kept',
  source: 'old',
  seconds: {[A]: 1},
  tests: {[`${A} \u203a a`]: 1},
};
const passed = {
  databaseId: 3,
  conclusion: 'success',
  jobs: [{databaseId: 1, name: 'build', conclusion: 'success'}, leg(1), leg(2)],
};
const failed = {
  databaseId: 5,
  conclusion: 'failure',
  jobs: [leg(1), leg(2, 'failure')].map(each => ({
    ...each,
    databaseId: each.databaseId + 10,
  })),
};
const interaction = {
  databaseId: 4,
  conclusion: 'success',
  jobs: [{databaseId: 2, name: 'interaction (1/4)', conclusion: 'success'}],
};
const logs = {
  901: line(A, 'a', 7),
  902: line(B, 'b', 4),
  911: line(A, 'a', 99),
  912: line(B, 'b', 99),
};

// Each case builds a scratch repository and runs git and node several times.
describe(
  'the accessibility contract record refresh workflow',
  {timeout: 60_000},
  () => {
    it('runs weekly and by hand, one at a time, with only the rights it needs', () => {
      expect(workflow.on).toEqual({
        schedule: [{cron: '47 12 * * 1'}],
        workflow_dispatch: null,
      });
      expect(workflow.permissions).toEqual({});
      expect(workflow.concurrency).toEqual({
        group: 'a11y-record-refresh',
        'cancel-in-progress': false,
      });
      expect(job.if).toBe("github.ref == 'refs/heads/main'");
      expect(job.permissions).toEqual({
        actions: 'read',
        contents: 'write',
        'pull-requests': 'write',
      });
      expect(step.run).not.toMatch(/\bmerge\b|refs\/heads\/main/);
    });

    it('matches the contract leg names ci.yml gives the release check', () => {
      const ci = yaml.parse(
        fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8'),
      );
      const legs = ci.jobs['a11y-contracts-shard'];
      const name = legs.name
        .replace('${{ matrix.shard }}', '1')
        .replace(
          '${{ strategy.job-total }}',
          String(legs.strategy.matrix.shard.length),
        );
      expect(name).toMatch(new RegExp(step.env.LEGS));
      expect('Accessibility spec-test contracts').not.toMatch(
        new RegExp(step.env.LEGS),
      );
    });

    it('records from the newest release check whose jobs all passed, and pushes only the record to its branch', () => {
      const {result, remote, calls, pr} = refresh({
        runs: [failed, interaction, passed],
        logs,
        record,
      });
      expect(result.status, result.stderr).toBe(0);
      expect(calls).toContain('--status success');
      expect(calls).not.toMatch(/jobs\/91\d\/logs/);
      expect(remote('rev-parse', 'main')).toBe(
        remote('rev-parse', 'ci/a11y-durations-refresh^'),
      );
      expect(
        remote('diff', '--name-only', 'main', 'ci/a11y-durations-refresh'),
      ).toBe(RECORD);
      const written = JSON.parse(
        remote('show', `ci/a11y-durations-refresh:${RECORD}`),
      );
      // B had no time before: the refresh gives the new spec one.
      expect(written.seconds).toEqual({[A]: 7, [B]: 4});
      expect(written.$comment).toBe('kept');
      expect(pr.branch).toBe('ci/a11y-durations-refresh');
      expect(pr.body).toContain(
        'https://github.com/meta/astryx/actions/runs/3',
      );
    });

    it('leaves the record alone when no release check passed', () => {
      const {result, remote, pr} = refresh({
        runs: [failed, interaction],
        logs,
        record,
      });
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toContain('No passing release check');
      expect(remote('branch', '--list', 'ci/*')).toBe('');
      expect(pr).toBeNull();
    });

    it('opens nothing when the record already matches', () => {
      const same = {
        ...record,
        source: 'recorded contract leg logs',
        seconds: {[A]: 7, [B]: 4},
        tests: {[`${A} \u203a a`]: 7, [`${B} \u203a b`]: 4},
      };
      const {result, remote, pr} = refresh({
        runs: [passed],
        logs,
        record: same,
      });
      expect(result.status, result.stderr).toBe(0);
      expect(remote('branch', '--list', 'ci/*')).toBe('');
      expect(pr).toBeNull();
    });

    it('fails without pushing when anything but the record changed', () => {
      const {result, remote, pr} = refresh({
        runs: [passed],
        logs,
        record,
        stray: true,
      });
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('changed more than the record');
      expect(remote('branch', '--list', 'ci/*')).toBe('');
      expect(pr).toBeNull();
    });

    it('keeps a refresh branch that already carries the record, so CI started on it stays', () => {
      const recorded = {
        ...record,
        source: 'recorded contract leg logs',
        seconds: {[A]: 7, [B]: 4},
        tests: {[`${A} \u203a a`]: 7, [`${B} \u203a b`]: 4},
      };
      const {result, remote} = refresh({
        runs: [passed],
        logs,
        record,
        branchRecord: recorded,
      });
      expect(result.status, result.stderr).toBe(0);
      expect(result.stdout).toContain('already carries this record');
      expect(
        remote('log', '--format=%s', 'ci/a11y-durations-refresh', '-1'),
      ).toBe('refresh');
    });

    it('fails when the run list cannot be read, rather than calling it a quiet week', () => {
      const {result, remote} = refresh({
        runs: [passed],
        logs,
        record,
        env: {FAIL_LIST: '1'},
      });
      expect(result.status).not.toBe(0);
      expect(result.stdout).not.toContain('No passing release check');
      expect(remote('branch', '--list', 'ci/*')).toBe('');
    });
  },
);

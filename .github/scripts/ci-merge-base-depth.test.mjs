// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * build-storybook finds the pull request's merge base once, from GitHub's
 * compare, fetching that one commit only when the head checkout lacks it; only
 * when the compare call fails does it search the history, up to five times 200
 * commits deep. It fetches the base branch only for an interaction check or
 * when the compare call fails, and how far a branch is behind never fails the
 * job. Without a merge base the size and API
 * comparisons are skipped by name. The API change report reads that same
 * merge base instead of searching again.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);
const steps = ci.jobs['build-storybook'].steps;
const find = steps.find(step => step.id === 'merge-base');
const report = steps.find(step => step.name === 'Report API changes');
const skipNote = steps.find(
  step => step.name === 'Interaction check: skip the merge-base comparisons',
);
const job = ci.jobs['build-storybook'];

describe("build-storybook's merge base", () => {
  it("asks GitHub's compare first, and searches the history up to five times 200 commits deep only when that call fails", () => {
    expect(find.run).toMatch(
      /merge-base\.sh "\$BASE_REF" 'the size comparisons' 5\b/,
    );
    expect(find.run.indexOf('curl ')).toBeLessThan(
      find.run.indexOf('merge-base.sh'),
    );
  });

  it('fetches the base branch only for an interaction check, which skips the search', () => {
    const fetches = steps.filter(step =>
      /git fetch origin \$\{\{ github\.base_ref \}\}/.test(step.run ?? ''),
    );
    expect(fetches.length).toBe(1);
    expect(fetches[0].if).toContain("env.INTERACTION_CHECK_BASE == 'true'");
  });

  it('never fails the job because the branch is far behind', () => {
    expect(find.run).not.toContain('::error::');
    expect(find.run).not.toMatch(/exit 1/);
  });

  describe('when the step runs', () => {
    // Runs the step's own script in a scratch folder with a fake merge-base.sh, curl and git.
    function runStep({
      localSha = '',
      compare = null,
      fetchOk = true,
      inHistory = false,
    }) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-base-step-'));
      const bin = path.join(dir, 'bin');
      fs.mkdirSync(path.join(dir, '.github/scripts'), {recursive: true});
      fs.mkdirSync(bin);
      const script = (file, body) => {
        fs.writeFileSync(file, `#!/bin/bash\n${body}\n`);
        fs.chmodSync(file, 0o755);
      };
      script(
        path.join(dir, '.github/scripts/merge-base.sh'),
        `echo merge-base.sh >> "${dir}/calls"; ${localSha ? `echo ${localSha}` : 'exit 0'}`,
      );
      // Like curl, the body goes to the file `-o` names, else to stdout.
      script(
        path.join(bin, 'curl'),
        `echo curl >> "${dir}/calls"; ${
          compare === null
            ? 'exit 22'
            : `out=; while [ $# -gt 0 ]; do [ "$1" = -o ] && { out=$2; shift; }; shift; done; body='${typeof compare === 'string' ? compare : JSON.stringify(compare)}'; if [ -n "$out" ]; then printf '%s' "$body" > "$out"; else printf '%s' "$body"; fi`
        }`,
      );
      // `git cat-file -e` answers whether the head checkout holds the commit.
      script(
        path.join(bin, 'git'),
        `if [ "$1" = cat-file ]; then exit ${inHistory ? 0 : 1}; fi; echo "git $*" >> "${dir}/calls"; exit ${fetchOk ? 0 : 1}`,
      );
      const output = path.join(dir, 'output');
      const summary = path.join(dir, 'summary');
      fs.writeFileSync(output, '');
      fs.writeFileSync(summary, '');
      const result = spawnSync(
        'bash',
        ['-e', '-o', 'pipefail', '-c', find.run],
        {
          cwd: dir,
          encoding: 'utf8',
          env: {
            ...process.env,
            PATH: `${bin}:${process.env.PATH}`,
            BASE_REF: 'main',
            HEAD_SHA: 'h'.repeat(40),
            GH_TOKEN: 'token',
            REPO: 'owner/repo',
            GITHUB_OUTPUT: output,
            GITHUB_STEP_SUMMARY: summary,
            RUNNER_TEMP: dir,
          },
        },
      );
      const read = file =>
        fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      const run = {
        status: result.status,
        stdout: result.stdout,
        stderr: result.stderr,
        output: read(output),
        summary: read(summary),
        calls: read(path.join(dir, 'calls')),
      };
      fs.rmSync(dir, {recursive: true, force: true});
      return run;
    }

    it("uses the merge base GitHub's compare names, fetching nothing when the head checkout holds it", () => {
      const run = runStep({
        compare: {merge_base_commit: {sha: 'a'.repeat(40)}},
        inHistory: true,
      });
      expect(run.status).toBe(0);
      expect(run.output).toBe(`sha=${'a'.repeat(40)}\n`);
      expect(run.calls).toBe('curl\n');
      expect(run.summary).toBe('');
    });

    it('searches the history only when the compare call fails', () => {
      const run = runStep({localSha: 'e'.repeat(40)});
      expect(run.status).toBe(0);
      expect(run.output).toBe(`sha=${'e'.repeat(40)}\n`);
      expect(run.calls).toBe('curl\nmerge-base.sh\n');
    });

    it("beyond the fetched history, fetches the merge base GitHub's compare names", () => {
      const run = runStep({
        compare: {merge_base_commit: {sha: 'b'.repeat(40)}},
      });
      expect(run.status).toBe(0);
      expect(run.output).toBe(`sha=${'b'.repeat(40)}\n`);
      expect(run.calls).toContain(
        `git fetch -q --depth=1 origin ${'b'.repeat(40)}`,
      );
      expect(run.calls).not.toContain('merge-base.sh');
      expect(run.stdout).toContain('::notice title=Merge base::');
      expect(run.summary).toContain(
        `Merge base ${'b'.repeat(8)} found via GitHub compare, fetched at depth 1.`,
      );
    });

    it('without any merge base, passes, skips the comparisons and says so in a notice and the job summary', () => {
      for (const options of [
        {compare: null},
        // A body cut off part way (a timeout or a dropped connection).
        {compare: '{"merge_base_commit": {"sha": "cut'},
        {compare: {merge_base_commit: {sha: 'c'.repeat(40)}}, fetchOk: false},
      ]) {
        const run = runStep(options);
        expect(run.status).toBe(0);
        expect(run.output).toBe('');
        expect(run.stdout).toContain('::notice title=No merge base::');
        expect(run.stdout).toContain(
          'The size and API comparisons are skipped, and the component analysis stops by name. Re-run this job.',
        );
        expect(run.stderr).not.toContain('SyntaxError');
        expect(run.summary).toContain(
          "No merge base with main was found (GitHub's compare, the fetch of its merge base or the history search failed)",
        );
      }
    });
  });

  describe('the component analysis', () => {
    const analyze = steps.find(step => step.name === 'Analyze components');
    // Runs the step's own script with a fake node that records its arguments.
    function runAnalyze(env) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'analyze-step-'));
      const bin = path.join(dir, 'bin');
      fs.mkdirSync(bin);
      fs.writeFileSync(
        path.join(bin, 'node'),
        `#!/bin/bash\nprintf '%s\\n' "$@" > "${dir}/args"\n`,
      );
      fs.chmodSync(path.join(bin, 'node'), 0o755);
      const result = spawnSync(
        'bash',
        ['-e', '-c', analyze.run.replaceAll('${{ github.base_ref }}', 'main')],
        {
          cwd: dir,
          encoding: 'utf8',
          env: {
            ...process.env,
            PATH: `${bin}:${process.env.PATH}`,
            FULL_SUITE: 'false',
            ...env,
          },
        },
      );
      const args = fs.existsSync(path.join(dir, 'args'))
        ? fs.readFileSync(path.join(dir, 'args'), 'utf8').trim().split('\n')
        : [];
      fs.rmSync(dir, {recursive: true, force: true});
      return {status: result.status, stdout: result.stdout, args};
    }
    const baseOf = args => args[args.indexOf('--base') + 1];

    it('reads the merge base the search found', () => {
      expect(analyze.env.MERGE_BASE).toBe(
        '${{ steps.merge-base.outputs.sha }}',
      );
      expect(analyze.env.MERGE_BASE_SEARCH).toBe(
        '${{ steps.merge-base.outcome }}',
      );
    });

    it('diffs from that merge base as the exact base, so it fetches nothing', () => {
      const run = runAnalyze({
        MERGE_BASE: 'd'.repeat(40),
        MERGE_BASE_SEARCH: 'success',
      });
      expect(run.status).toBe(0);
      expect(baseOf(run.args)).toBe('d'.repeat(40));
      expect(run.args).toContain('--exact-base');
      expect(run.args).not.toContain('--force-full');
    });

    it('stops by name when the search ran and found no merge base, without a two-dot analysis', () => {
      const run = runAnalyze({MERGE_BASE: '', MERGE_BASE_SEARCH: 'success'});
      expect(run.status).toBe(1);
      expect(run.args).toEqual([]);
      expect(run.stdout).toContain('::error title=No merge base::');
      expect(run.stdout).toContain('Re-run this job.');
    });

    it("keeps the base branch when no search ran (an interaction check's throwaway base)", () => {
      const run = runAnalyze({MERGE_BASE: '', MERGE_BASE_SEARCH: 'skipped'});
      expect(baseOf(run.args)).toBe('origin/main');
      expect(run.args).not.toContain('--exact-base');
      expect(run.args).not.toContain('--force-full');
    });
  });

  it('is the one the API change report compares with', () => {
    expect(report.env.BASE_SHA).toBe('${{ steps.merge-base.outputs.sha }}');
    expect(report.run).not.toContain('merge-base.sh');
  });

  describe('for a release interaction check against its throwaway base', () => {
    it('is the check that targets release/interaction-check-base from an interaction-check/ branch here, by the release account', () => {
      expect(job.env.INTERACTION_CHECK_BASE).toBe(
        "${{ github.base_ref == 'release/interaction-check-base' && startsWith(github.head_ref, 'interaction-check/') && github.event.pull_request.user.login == 'cixzhang' && github.event.pull_request.head.repo.full_name == github.repository }}",
      );
    });

    it('is not searched, so it cannot fail the job, and a step says by name what is skipped', () => {
      expect(find.if).toContain("env.INTERACTION_CHECK_BASE != 'true'");
      expect(skipNote.if).toContain("env.INTERACTION_CHECK_BASE == 'true'");
      expect(steps.indexOf(skipNote)).toBe(steps.indexOf(find) - 1);
      expect(skipNote.run).toContain('::notice title=Interaction check::');
      expect(skipNote.run).toContain(
        "main's size records, the merge-base build and the API changes",
      );
    });

    it('skips every step that reads the merge base, and the API report ends without one', () => {
      for (const id of ['size-records', 'base-build']) {
        expect(steps.find(step => step.id === id).if).toContain(
          "steps.merge-base.outputs.sha != ''",
        );
      }
      expect(report.run).toContain('[ -n "$BASE_SHA" ] || exit 0');
    });

    it('leaves every other pull request searching for its merge base', () => {
      expect(find.if).toContain("github.event_name == 'pull_request'");
    });
  });
});

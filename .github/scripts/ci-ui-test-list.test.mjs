// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract tests for ui-test-list: a scoped pull request's UI test
 * list is built once, and every test-ui leg splits that exact list instead of
 * building it again (spec:AST-030 FR22).
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {
  partitionUiByDuration,
  readUiDurations,
  uiFirstLegReserve,
} from '../../scripts/vitest-shard-sequencer.mjs';

const ci = yaml.parse(
  fs.readFileSync(
    path.resolve(import.meta.dirname, '../workflows/ci.yml'),
    'utf8',
  ),
);
const list = ci.jobs['ui-test-list'];
const testUi = ci.jobs['test-ui'];
const step = (job, name) => job.steps.find(each => each.name === name);
/** How long after a run GitHub allows a re-run of its failed legs. */
const RERUN_WINDOW_DAYS = 30;

// The legs' scoped branch: a pull request whose UI tests follow its diff,
// outside the Lab-only run, in the UI tests' scope.
const LISTED =
  "github.event_name == 'pull_request' && steps.scope.outputs.vitest_full_suite == 'false' && steps.scope.outputs.lab_only != 'true' && steps.scope.outputs.docsite_only != 'true' && steps.scope.outputs.spec_only != 'true' && steps.scope.outputs.tooling_only != 'true'";
const REACHED =
  '.github/scripts/run-named.sh "List the tests the change reaches" -- pnpm exec vitest list --project ui --changed=HEAD^1 --filesOnly --passWithNoTests --json="$RUNNER_TEMP/reached.json"';
const TO_RUN =
  '.github/scripts/run-named.sh "List the tests to run" --stdout "$RUNNER_TEMP/ui-tests.txt" -- node .github/scripts/fs-guard-tests.mjs --changed HEAD^1 --reached "$RUNNER_TEMP/reached.json"';

describe('ui-test-list', () => {
  it('builds the list once, with the commands each leg ran, from the merge commit and its base', () => {
    // One decision, the mode, for every step and every leg.
    const decide = step(list, 'Decide what the UI legs run');
    expect(decide.env.LISTED).toBe(`\${{ ${LISTED} }}`);
    expect(decide.env.LAB).toBe(
      "${{ steps.scope.outputs.lab_only == 'true' }}",
    );
    expect(list.outputs.mode).toBe('${{ steps.mode.outputs.mode }}');
    const listed = "steps.mode.outputs.mode == 'list'";
    const lister = step(list, 'List the UI tests a scoped change runs');
    expect(lister.if).toBe(listed);
    expect(lister.run).toContain(REACHED);
    expect(lister.run).toContain(TO_RUN);
    const checkout = step(list, 'Check out the repository');
    expect(checkout.if).toBe(listed);
    expect(checkout.with['fetch-depth']).toBe(2);
    const upload = step(list, 'Upload the UI test list');
    expect(upload.if).toBe(listed);
    expect(upload.with).toMatchObject({
      name: 'ui-test-list',
      path: '${{ runner.temp }}/ui-tests.txt',
      'if-no-files-found': 'error',
    });
    // A re-run of a failed leg, days later, downloads this same list: it
    // stays for the thirty days GitHub allows a re-run.
    expect(upload.with['retention-days']).toBeGreaterThanOrEqual(
      RERUN_WINDOW_DAYS,
    );
    // A re-run of the whole run uploads the list again under the same name:
    // the upload replaces it rather than fail.
    expect(upload.with.overwrite).toBe(true);
    // It starts with the legs, behind the same admission and scope.
    expect(list.if).toBe(testUi.if);
    expect(list.needs).toEqual(['admission', 'heavy-ci']);
    expect(list.strategy).toBeUndefined();
  });

  it('feeds every leg that exact list: no leg lists the tests again', () => {
    expect(testUi.needs).toContain('ui-test-list');
    const download = step(testUi, 'Download the UI test list');
    expect(download.if).toBe("needs.ui-test-list.outputs.mode == 'list'");
    expect(download.with).toEqual({
      name: 'ui-test-list',
      path: '${{ runner.temp }}/ui-test-list',
    });
    const run = step(testUi, 'Run this shard of the UI tests');
    expect(testUi.steps.indexOf(download)).toBeLessThan(
      testUi.steps.indexOf(run),
    );
    // Every leg follows ui-test-list's one decision, made once for all four
    // legs: no leg mixes two modes.
    expect(run.env.MODE).toBe('${{ needs.ui-test-list.outputs.mode }}');
    expect(run.run).toContain(
      'mapfile -t TESTS < "$RUNNER_TEMP/ui-test-list/ui-tests.txt"',
    );
    expect(run.run).not.toContain('--changed=HEAD^1');
    expect(run.run).not.toContain('"$RUNNER_TEMP/ui-tests.txt"');
    // The unscoped run and the Lab-only run are unchanged.
    expect(run.run).toContain(
      'pnpm test:ui --shard=${{ matrix.shard }}/${{ strategy.job-total }}',
    );
    expect(run.run).toContain('--json="$RUNNER_TEMP/already-run.json"');
  });

  it('decides the mode once: the list for a scoped pull request, the Lab tests for a Lab-only change, otherwise every test', () => {
    const decide = step(list, 'Decide what the UI legs run');
    const modeOf = env => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-mode-'));
      try {
        const output = path.join(dir, 'output');
        const result = spawnSync('bash', ['-e', '-c', decide.run], {
          encoding: 'utf8',
          env: {...process.env, ...env, GITHUB_OUTPUT: output},
        });
        expect(result.status, result.stderr).toBe(0);
        return fs.readFileSync(output, 'utf8').trim();
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    };
    expect(modeOf({LISTED: 'true', LAB: 'false'})).toBe('mode=list');
    expect(modeOf({LISTED: 'false', LAB: 'true'})).toBe('mode=lab');
    expect(modeOf({LISTED: 'false', LAB: 'false'})).toBe('mode=full');
  });

  describe("every leg follows ui-test-list's one mode", () => {
    const run = step(testUi, 'Run this shard of the UI tests');
    /**
     * Runs the leg's script, as one leg of four, with `pnpm` stubbed to print
     * its arguments and `node` stubbed to list no guard tests, and returns
     * what it ran and its exit code.
     */
    function runLeg({
      MODE,
      list,
      LEG_SCOPED = 'false',
      LAB_ONLY = 'false',
      leg = 1,
    }) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-leg-'));
      try {
        const bin = path.join(dir, 'bin');
        fs.mkdirSync(bin);
        fs.writeFileSync(
          path.join(bin, 'pnpm'),
          '#!/usr/bin/env bash\necho "pnpm $*"\n',
          {mode: 0o755},
        );
        fs.writeFileSync(path.join(bin, 'node'), '#!/usr/bin/env bash\n', {
          mode: 0o755,
        });
        if (list != null) {
          fs.mkdirSync(path.join(dir, 'ui-test-list'));
          fs.writeFileSync(
            path.join(dir, 'ui-test-list', 'ui-tests.txt'),
            `${list.join('\n')}\n`,
          );
        }
        const script = run.run
          .replaceAll('${{ matrix.shard }}', String(leg))
          .replaceAll('${{ strategy.job-total }}', '4');
        const result = spawnSync('bash', ['-e', '-c', script], {
          cwd: path.resolve(import.meta.dirname, '../..'),
          encoding: 'utf8',
          env: {
            ...process.env,
            PATH: `${bin}:${process.env.PATH}`,
            RUNNER_TEMP: dir,
            MODE,
            LEG_SCOPED,
            LAB_ONLY,
          },
        });
        return {status: result.status, out: result.stdout};
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    }
    const warnings = out =>
      out.split('\n').filter(line => line.startsWith('::warning'));
    const LIST = [
      'packages/core/src/A/A.test.tsx',
      'packages/core/src/B/B.test.tsx',
      'packages/lab/src/C/C.test.tsx',
    ];
    const listRun = leg =>
      `pnpm exec vitest run --project ui --passWithNoTests --shard=${leg}/4 ${LIST.join(' ')}`;
    const labRun = leg =>
      `pnpm test:ui --passWithNoTests --shard=${leg}/4 packages/lab/`;
    const fullRun = leg => `pnpm test:ui --shard=${leg}/4`;
    // Every leg hands Vitest the same files with its own shard, and the
    // sequencer splits them over the four legs, each file once.
    const splitOnce = files => {
      const legs = partitionUiByDuration(files, 4, readUiDurations(), {
        firstLegReserve: 0,
      });
      expect(legs.flat().length).toBe(files.length);
      expect(new Set(legs.flat())).toEqual(new Set(files));
    };

    describe('list', () => {
      it('runs its share of the list, with no warning, when the leg agrees; a missing list fails', () => {
        const leg = runLeg({MODE: 'list', LEG_SCOPED: 'true', list: LIST});
        expect(leg.status).toBe(0);
        expect(warnings(leg.out)).toEqual([]);
        expect(leg.out).toContain(listRun(1));
        expect(runLeg({MODE: 'list', LEG_SCOPED: 'true'}).status).not.toBe(0);
      });

      it("runs every file in exactly one leg when one leg's own scope fell back to the full suite, and that leg warns", () => {
        const legs = [1, 2, 3, 4].map(leg =>
          runLeg({
            MODE: 'list',
            LEG_SCOPED: leg === 2 ? 'false' : 'true',
            list: LIST,
            leg,
          }),
        );
        for (const [index, leg] of legs.entries()) {
          expect(leg.status).toBe(0);
          expect(leg.out).toContain(listRun(index + 1));
          expect(leg.out).not.toContain('pnpm test:ui');
          expect(warnings(leg.out)).toHaveLength(index === 1 ? 1 : 0);
        }
        expect(warnings(legs[1].out)[0]).toContain(
          "This leg's own scope fell back to the full suite, but ui-test-list decided the list",
        );
        splitOnce(LIST);
      });

      it("follows the list, with one warning, when the leg's own scope says Lab-only", () => {
        const leg = runLeg({
          MODE: 'list',
          LEG_SCOPED: 'true',
          LAB_ONLY: 'true',
          list: LIST,
        });
        expect(leg.status).toBe(0);
        expect(leg.out).toContain(listRun(1));
        expect(leg.out).not.toContain('packages/lab/\n');
        expect(warnings(leg.out)).toHaveLength(1);
        expect(warnings(leg.out)[0]).toContain(
          "This leg's own scope says Lab-only, but ui-test-list decided the list",
        );
      });
    });

    describe('lab', () => {
      const LAB = Object.keys(readUiDurations()).filter(file =>
        file.startsWith('packages/lab/'),
      );

      it('runs its share of the Lab tests, with no warning, when the leg agrees', () => {
        const leg = runLeg({MODE: 'lab', LEG_SCOPED: 'true', LAB_ONLY: 'true'});
        expect(leg.status).toBe(0);
        expect(warnings(leg.out)).toEqual([]);
        expect(leg.out).toContain(labRun(1));
      });

      it("runs every Lab test in exactly one leg when one leg's own scope fell back, and that leg warns", () => {
        const legs = [1, 2, 3, 4].map(leg =>
          runLeg({
            MODE: 'lab',
            LEG_SCOPED: leg === 2 ? 'false' : 'true',
            LAB_ONLY: leg === 2 ? 'false' : 'true',
            leg,
          }),
        );
        for (const [index, leg] of legs.entries()) {
          expect(leg.status).toBe(0);
          expect(leg.out).toContain(labRun(index + 1));
          expect(leg.out).not.toContain(fullRun(index + 1));
          expect(warnings(leg.out)).toHaveLength(index === 1 ? 1 : 0);
        }
        expect(warnings(legs[1].out)[0]).toContain(
          "This leg's own scope is not Lab-only, but ui-test-list decided Lab-only",
        );
        expect(LAB.length).toBeGreaterThan(0);
        splitOnce(LAB);
      });
    });

    describe('full', () => {
      it('runs its share of every test, with no warning, when the leg agrees', () => {
        const leg = runLeg({MODE: 'full'});
        expect(leg.status).toBe(0);
        expect(leg.out.trim()).toBe(fullRun(1));
      });

      it('runs every test, with one warning, when ui-test-list decided full (or gave no mode) for a scoped leg', () => {
        for (const MODE of ['full', '']) {
          const leg = runLeg({MODE, LEG_SCOPED: 'true'});
          expect(leg.status).toBe(0);
          expect(leg.out).toContain(fullRun(1));
          expect(warnings(leg.out)).toHaveLength(1);
          expect(warnings(leg.out)[0]).toContain(
            "This leg's own scope is scoped, but ui-test-list decided the full suite",
          );
        }
      });

      it('runs every test, with one warning, when ui-test-list decided full for a leg that says Lab-only', () => {
        const leg = runLeg({
          MODE: 'full',
          LEG_SCOPED: 'true',
          LAB_ONLY: 'true',
        });
        expect(leg.status).toBe(0);
        expect(leg.out).toContain(fullRun(1));
        expect(warnings(leg.out)).toHaveLength(1);
        expect(warnings(leg.out)[0]).toContain(
          "This leg's own scope says Lab-only, but ui-test-list decided the full suite",
        );
      });
    });
  });

  it('splits a provided list over the legs so each file runs in exactly one leg', () => {
    const recorded = readUiDurations();
    // A scoped list: recorded files, every third one, and two the record
    // lacks.
    const provided = [
      ...Object.keys(recorded).filter((_, i) => i % 3 === 0),
      'packages/core/src/New/New.test.tsx',
      'packages/lab/src/Other/Other.test.tsx',
    ];
    const count = testUi.strategy.matrix.shard.length;
    const reserve = uiFirstLegReserve({
      VITEST_UI_FIRST_LEG_RESERVE_SECONDS: String(
        step(testUi, 'Run this shard of the UI tests').env
          .VITEST_UI_FIRST_LEG_RESERVE_SECONDS,
      ),
    });
    const legs = partitionUiByDuration(provided, count, recorded, {
      firstLegReserve: reserve,
    });
    const ran = legs.flat();
    expect(ran.length).toBe(provided.length);
    expect(new Set(ran)).toEqual(new Set(provided));
    // Each leg reads the same file, in the same order: the split is the same
    // in every leg.
    expect(
      partitionUiByDuration([...provided].reverse(), count, recorded, {
        firstLegReserve: reserve,
      }),
    ).toEqual(legs);
  });
});

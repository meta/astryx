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
    // One decision, the legs' scoped branch, for every step and each leg.
    const decide = step(list, 'Decide whether the run lists its UI tests');
    expect(decide.env.LISTED).toBe(`\${{ ${LISTED} }}`);
    expect(list.outputs.listed).toBe('${{ steps.listed.outputs.run }}');
    const listed = "steps.listed.outputs.run == 'true'";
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
    // It starts with the legs, behind the same admission and scope.
    expect(list.if).toBe(testUi.if);
    expect(list.needs).toEqual(['admission', 'heavy-ci']);
    expect(list.strategy).toBeUndefined();
  });

  it('feeds every leg that exact list: no leg lists the tests again', () => {
    expect(testUi.needs).toContain('ui-test-list');
    const download = step(testUi, 'Download the UI test list');
    expect(download.if).toBe("needs.ui-test-list.outputs.listed == 'true'");
    expect(download.with).toEqual({
      name: 'ui-test-list',
      path: '${{ runner.temp }}/ui-test-list',
    });
    const run = step(testUi, 'Run this shard of the UI tests');
    expect(testUi.steps.indexOf(download)).toBeLessThan(
      testUi.steps.indexOf(run),
    );
    // Every leg takes the scoped branch on ui-test-list's one decision, made
    // once for all four legs: no leg mixes the list with the full suite.
    expect(run.env.SCOPED).toBe(
      "${{ needs.ui-test-list.outputs.listed == 'true' }}",
    );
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

  describe("a leg's branch, from ui-test-list's decision", () => {
    const run = step(testUi, 'Run this shard of the UI tests');
    /** SCOPED as Actions sets it, from the list job's and the leg's scopes. */
    const scoped = (listed, fullSuite) =>
      String(
        Function(
          'needs',
          'steps',
          `return (${run.env.SCOPED.replace(/^\$\{\{\s*|\s*\}\}$/g, '').replaceAll('needs.ui-test-list', "needs['ui-test-list']")});`,
        )(
          {'ui-test-list': {outputs: {listed}}},
          {scope: {outputs: {vitest_full_suite: fullSuite}}},
        ),
      );
    /**
     * Runs the leg's script with `pnpm` stubbed to print its arguments, as
     * one leg of four (leg 1 unless `leg` says), and returns what it ran and
     * its exit code.
     */
    function runLeg({
      SCOPED,
      list,
      LIST_BUILT = '',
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
            SCOPED,
            LIST_BUILT,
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

    it('runs every test, with one warning, when ui-test-list built no list for a scoped leg', () => {
      expect(scoped('false', 'false')).toBe('false');
      expect(scoped('', 'false')).toBe('false');
      for (const LIST_BUILT of ['false', '']) {
        const leg = runLeg({
          SCOPED: scoped(LIST_BUILT, 'false'),
          LIST_BUILT,
          LEG_SCOPED: 'true',
        });
        expect(leg.status).toBe(0);
        expect(leg.out).toContain('pnpm test:ui --shard=1/4');
        expect(warnings(leg.out)).toHaveLength(1);
        expect(warnings(leg.out)[0]).toContain('ui-test-list built no list');
      }
    });

    const LIST = [
      'packages/core/src/A/A.test.tsx',
      'packages/core/src/B/B.test.tsx',
      'packages/lab/src/C/C.test.tsx',
    ];

    it("follows the list, with one warning, when the leg's own scope fell back to the full suite", () => {
      expect(scoped('true', 'true')).toBe('true');
      const leg = runLeg({
        SCOPED: scoped('true', 'true'),
        LIST_BUILT: 'true',
        LEG_SCOPED: 'false',
        list: LIST,
      });
      expect(leg.status).toBe(0);
      expect(leg.out).toContain(
        `pnpm exec vitest run --project ui --passWithNoTests --shard=1/4 ${LIST.join(' ')}`,
      );
      expect(leg.out).not.toContain('pnpm test:ui --shard=1/4');
      expect(warnings(leg.out)).toHaveLength(1);
      expect(warnings(leg.out)[0]).toContain(
        "This leg's own scope fell back to the full suite, but ui-test-list built a list",
      );
    });

    it("runs every file of the list in exactly one leg when one leg's own scope fell back", () => {
      // Leg 2's own scope fell back to the full suite; the list job built a
      // list, so all four legs follow it.
      const ran = [1, 2, 3, 4].map(leg =>
        runLeg({
          SCOPED: scoped('true', leg === 2 ? 'true' : 'false'),
          LIST_BUILT: 'true',
          LEG_SCOPED: leg === 2 ? 'false' : 'true',
          list: LIST,
          leg,
        }),
      );
      for (const [index, leg] of ran.entries()) {
        expect(leg.status).toBe(0);
        expect(leg.out).toContain(
          `pnpm exec vitest run --project ui --passWithNoTests --shard=${index + 1}/4 ${LIST.join(' ')}`,
        );
        expect(leg.out).not.toContain('pnpm test:ui');
      }
      // Every leg hands Vitest the same list with its own shard, and the
      // sequencer splits that list over the four legs, each file once.
      const legs = partitionUiByDuration(LIST, 4, readUiDurations(), {
        firstLegReserve: 0,
      });
      expect(legs.flat().sort()).toEqual([...LIST].sort());
    });

    it("follows the list, with one warning, when the leg's own scope says Lab-only", () => {
      const leg = runLeg({
        SCOPED: scoped('true', 'false'),
        LIST_BUILT: 'true',
        LEG_SCOPED: 'true',
        LAB_ONLY: 'true',
        list: LIST,
      });
      expect(leg.status).toBe(0);
      expect(leg.out).toContain(
        `pnpm exec vitest run --project ui --passWithNoTests --shard=1/4 ${LIST.join(' ')}`,
      );
      expect(leg.out).not.toContain('packages/lab/\n');
      expect(warnings(leg.out)).toHaveLength(1);
      expect(warnings(leg.out)[0]).toContain(
        "This leg's own scope says Lab-only",
      );
    });

    it('runs every test with no warning when both decisions say full', () => {
      const leg = runLeg({
        SCOPED: scoped('false', 'true'),
        LIST_BUILT: 'false',
        LEG_SCOPED: 'false',
      });
      expect(leg.status).toBe(0);
      expect(leg.out.trim()).toBe('pnpm test:ui --shard=1/4');
    });

    it('runs the list when ui-test-list built it and the leg agrees, and fails without the file', () => {
      expect(scoped('true', 'false')).toBe('true');
      const leg = runLeg({
        SCOPED: scoped('true', 'false'),
        LIST_BUILT: 'true',
        LEG_SCOPED: 'true',
        list: [
          'packages/core/src/A/A.test.tsx',
          'packages/core/src/B/B.test.tsx',
        ],
      });
      expect(leg.status).toBe(0);
      expect(warnings(leg.out)).toEqual([]);
      expect(leg.out).toContain(
        'pnpm exec vitest run --project ui --passWithNoTests --shard=1/4 packages/core/src/A/A.test.tsx packages/core/src/B/B.test.tsx',
      );
      expect(runLeg({SCOPED: 'true'}).status).not.toBe(0);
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

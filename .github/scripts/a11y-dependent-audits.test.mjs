// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract: a change to a shared primitive runs the audits of the
 *   components that use it (spec:AST-030 FR12, DEC-25).
 *
 * An `audit` spec runs only in its own component-audit pull request and in the
 * release check. A change to shared Button's disabled state once passed every
 * pull-request check and then failed the release check in ChatSendButton's
 * audit. The dependent-audits legs close that gap for the primitives the list
 * names, within at most three legs of about ten minutes each on a first run,
 * or four when a fourth runs every owed audit.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {
  budgetFor,
  changedPrimitives,
  COMPLETING_MAX_LEGS,
  deferredMessage,
  dependentAudits,
  fitLegs,
  LATER_MAX_LEGS,
  legsFor,
  listAuditSpecs,
  MAX_LEGS,
  planDependentAudits,
  PRIMITIVES_FILE,
  readPrimitives,
  TOO_LARGE,
  UNDECIDED,
  undecidedMessage,
} from './a11y-dependent-audits.mjs';
import {
  fileSeconds,
  importerGraph,
  LEG_BUDGET_MS,
} from './a11y-pr-contracts.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);
const seconds = fileSeconds(
  JSON.parse(
    fs.readFileSync(
      path.join(root, '.github/a11y-contract-durations.json'),
      'utf8',
    ),
  ),
);
const specs = listAuditSpecs(root);
const importers = importerGraph(root);
const plan = changed =>
  planDependentAudits({
    changed,
    primitives: readPrimitives(root),
    specs,
    importers,
    seconds,
  });

describe('the shared primitives', () => {
  it('start with Button and IconButton, in one versioned file', () => {
    expect(PRIMITIVES_FILE).toBe('.github/a11y-shared-primitives.json');
    expect(readPrimitives(root)).toEqual(['core/Button', 'core/IconButton']);
  });

  it("count only a primitive's own source, never a test, story, doc or note", () => {
    const primitives = ['core/Button', 'core/IconButton'];
    expect(
      changedPrimitives(primitives, ['packages/core/src/Button/Button.tsx']),
    ).toEqual(['core/Button']);
    expect(
      changedPrimitives(primitives, [
        'packages/core/src/Button/__tests__/Button.a11y.chromium.spec.ts',
        'packages/core/src/Button/Button.test.tsx',
        'packages/core/src/Button/Button.stories.tsx',
        'packages/core/src/Button/Button.doc.mjs',
        'packages/core/src/Button/README.md',
        'packages/core/src/ButtonGroup/ButtonGroup.tsx',
      ]),
    ).toEqual([]);
  });
});

describe("a Button change runs its dependents' audits", () => {
  it("includes ChatSendButton's audit, which the release check caught", () => {
    const {primitives, files} = plan(['packages/core/src/Button/Button.tsx']);
    expect(primitives).toEqual(['core/Button']);
    expect(files).toContain(
      'packages/core/src/Chat/__tests__/ChatSendButton.a11y.chromium.spec.ts',
    );
    // Only audits: the contract job already runs the other modes.
    const modeOf = new Map(specs.map(({file, mode}) => [file, mode]));
    for (const file of files) expect(modeOf.get(file), file).toBe('audit');
  });

  it("plans an IconButton change's own audit and its users' audits", () => {
    const {primitives, files} = plan([
      'packages/core/src/IconButton/IconButton.tsx',
    ]);
    expect(primitives).toEqual(['core/IconButton']);
    expect(files).toEqual(
      expect.arrayContaining([
        'packages/core/src/DateInput/__tests__/DateInputAudit.a11y.chromium.spec.ts',
        'packages/core/src/IconButton/__tests__/IconButtonAudit.a11y.chromium.spec.ts',
      ]),
    );
  });

  it('fits three legs of ten minutes, or four that run every owed audit, at the recorded times', () => {
    const {count, shares, longestMs, files, complete} = plan([
      'packages/core/src/Button/Button.tsx',
    ]);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(COMPLETING_MAX_LEGS);
    expect(longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
    expect(shares.flat().sort()).toEqual([...files].sort());
    // A fourth leg only when three legs of ten minutes cannot hold the
    // audits and the four run every owed one.
    if (count > MAX_LEGS) {
      expect(complete).toBe(true);
      expect(fitLegs(files, seconds, MAX_LEGS).longestMs).toBeGreaterThan(
        LEG_BUDGET_MS,
      );
    }
  });

  it('plans nothing for a change to no component source', () => {
    for (const changed of [
      ['packages/core/src/Button/Button.test.tsx'],
      ['packages/core/src/Button/Button.doc.mjs'],
      [],
    ]) {
      expect(plan(changed)).toMatchObject({
        count: 0,
        files: [],
        shares: [],
        owed: [],
        complete: true,
      });
    }
  });

  it("selects only audit specs of the primitive's and its users' folders", () => {
    const sample = [
      {
        file: 'packages/core/src/Chat/__tests__/A.a11y.chromium.spec.ts',
        mode: 'audit',
      },
      {
        file: 'packages/core/src/Chat/__tests__/B.a11y.chromium.spec.ts',
        mode: 'scoped',
      },
      {
        file: 'packages/core/src/Tabs/__tests__/C.a11y.chromium.spec.ts',
        mode: 'audit',
      },
    ];
    expect(dependentAudits(sample, new Set(['core/Chat']))).toEqual([
      'packages/core/src/Chat/__tests__/A.a11y.chromium.spec.ts',
    ]);
  });
});

describe("a component's source change runs its own audits", () => {
  it("runs DropdownMenu's own audits for a DropdownMenu change", () => {
    const {components, primitives, files, deferred, complete} = plan([
      'packages/core/src/DropdownMenu/DropdownMenu.tsx',
    ]);
    expect(components).toEqual(['core/DropdownMenu']);
    expect(primitives).toEqual([]);
    expect(files).toEqual(
      expect.arrayContaining([
        'packages/core/src/DropdownMenu/__tests__/DropdownMenuRadioItemAudit.a11y.chromium.spec.ts',
        'packages/core/src/DropdownMenu/__tests__/DropdownMenuSubMenuAudit.a11y.chromium.spec.ts',
      ]),
    );
    expect(deferred).toEqual([]);
    expect(complete).toBe(true);
  });

  // Five components, each with one audit of about seven minutes: three fit
  // three legs of ten minutes on a first run.
  const wide = {
    changed: ['A', 'B', 'C', 'D', 'E'].map(
      name => `packages/core/src/${name}/${name}.tsx`,
    ),
    primitives: ['core/Button'],
    specs: ['A', 'B', 'C', 'D', 'E'].map(name => ({
      file: `packages/core/src/${name}/__tests__/${name}Audit.a11y.chromium.spec.ts`,
      mode: 'audit',
    })),
    importers: new Map(),
    seconds: Object.fromEntries(
      ['A', 'B', 'C', 'D', 'E'].map(name => [
        `packages/core/src/${name}/__tests__/${name}Audit.a11y.chromium.spec.ts`,
        420,
      ]),
    ),
  };

  it('gives an audit over ten minutes its own leg and still fits the rest', () => {
    const file = name =>
      `packages/core/src/${name}/__tests__/${name}Audit.a11y.chromium.spec.ts`;
    const long = {
      changed: ['A', 'B', 'C'].map(
        name => `packages/core/src/${name}/${name}.tsx`,
      ),
      primitives: ['core/Button'],
      specs: ['A', 'B', 'C'].map(name => ({file: file(name), mode: 'audit'})),
      importers: new Map(),
      seconds: {[file('A')]: 700, [file('B')]: 300, [file('C')]: 300},
    };
    const both = planDependentAudits(long);
    expect(both.files).toEqual([file('A'), file('B'), file('C')]);
    expect(both.deferred).toEqual([]);
    expect(both.shares).toContainEqual([file('A')]);
    // A lone long audit plans one leg, never an empty one.
    const alone = planDependentAudits({...long, changed: [long.changed[0]]});
    expect(alone.count).toBe(1);
    expect(alone.shares).toEqual([[file('A')]]);
  });

  // Many components' own audits of 70 s each: 32 need more than three legs of
  // ten minutes but fit four; 58 do not fit four.
  const many = count => {
    const names = Array.from({length: count}, (_, i) => `C${i}`);
    const file = name =>
      `packages/core/src/${name}/__tests__/${name}Audit.a11y.chromium.spec.ts`;
    return {
      changed: names.map(name => `packages/core/src/${name}/${name}.tsx`),
      primitives: ['core/Button'],
      specs: names.map(name => ({file: file(name), mode: 'audit'})),
      importers: new Map(),
      seconds: Object.fromEntries(names.map(name => [file(name), 70])),
    };
  };

  it('takes a fourth leg on a first run when that runs every owed audit', () => {
    expect(COMPLETING_MAX_LEGS).toBe(MAX_LEGS + 1);
    const options = many(32);
    const first = planDependentAudits(options);
    expect(first.owed).toHaveLength(32);
    // Three legs cannot hold them; four can.
    expect(
      fitLegs(first.owed, options.seconds, MAX_LEGS).longestMs,
    ).toBeGreaterThan(LEG_BUDGET_MS);
    expect(first.files).toEqual(first.owed);
    expect(first.deferred).toEqual([]);
    expect(first.complete).toBe(true);
    expect(first.count).toBe(COMPLETING_MAX_LEGS);
    expect(first.longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
  });

  it('still defers on a first run when four legs cannot run every owed audit', () => {
    const first = planDependentAudits(many(58));
    expect(first.deferred.length).toBeGreaterThan(0);
    expect(first.files.length + first.deferred.length).toBe(58);
    expect(first.complete).toBe(false);
    // What it cannot finish it runs in three legs, as before.
    expect(first.count).toBeLessThanOrEqual(MAX_LEGS);
    expect(first.longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
  });

  it('names the audits a first run cannot fit, and runs them all later at the same head', () => {
    const first = planDependentAudits(wide);
    expect(first.owed).toHaveLength(5);
    expect(first.files).toHaveLength(3);
    expect(first.deferred).toEqual([
      'packages/core/src/D/__tests__/DAudit.a11y.chromium.spec.ts',
      'packages/core/src/E/__tests__/EAudit.a11y.chromium.spec.ts',
    ]);
    expect(first.complete).toBe(false);
    expect(first.count).toBeLessThanOrEqual(MAX_LEGS);
    expect(first.longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
    const later = planDependentAudits({...wide, attempt: 2});
    expect(later.files).toEqual(later.owed);
    expect(later.deferred).toEqual([]);
    expect(later.complete).toBe(true);
    expect(later.count).toBeLessThanOrEqual(LATER_MAX_LEGS);
    expect(later.longestMs).toBeLessThanOrEqual(LEG_BUDGET_MS);
  });
});

describe('an undecided scope', () => {
  const everything = attempt =>
    planDependentAudits({
      changed: [],
      primitives: readPrimitives(root),
      specs,
      importers,
      seconds,
      attempt,
      everything: true,
    });

  it('owes every audit, runs what fits, and is never complete', () => {
    const expected = specs
      .filter(({mode}) => mode === 'audit')
      .map(({file}) => file)
      .sort();
    for (const attempt of [1, 2]) {
      const plan = everything(attempt);
      expect([...plan.owed].sort()).toEqual(expected);
      expect([...plan.files, ...plan.deferred].sort()).toEqual(expected);
      expect(plan.complete).toBe(false);
      expect(plan.count).toBeLessThanOrEqual(MAX_LEGS);
      expect(plan.longestMs).toBeLessThanOrEqual(
        budgetFor(plan.files, seconds),
      );
    }
  });

  it('points deferred audits at the audits-at-head dispatch for this head', () => {
    const message = deferredMessage(
      {deferred: ['a', 'b']},
      {repo: 'owner/repo', pr: '42', head: 'abc123'},
    );
    const command =
      'gh workflow run audits-at-head.yml -R owner/repo -f pr=42 -f head=abc123';
    expect(message.annotation).toBe(
      `::warning title=Audits not yet run::2 owed audit spec files did not run: four legs of ten minutes cannot hold every owed audit. Dispatch audits-at-head for this head: it runs only the audits this change owes, at this head, and merge-guard accepts its record. ${command}`,
    );
    expect(message.summary).toBe(
      `Not yet run (2). Dispatch audits-at-head for this head; it runs only the audits this change owes, at this head:\n\n\`${command}\``,
    );
    expect(message.annotation).not.toContain('Re-run all jobs');
    expect(message.summary).not.toContain('re-run all jobs');
  });

  it('asks for a split only when GitHub truncated the file list', () => {
    const plan = {deferred: ['a', 'b']};
    const truncated = undecidedMessage(plan, true);
    expect(truncated.annotation).toContain(
      'diff too large to scope (>3,000 files); split the PR',
    );
    expect(truncated.summary).toContain(TOO_LARGE);
    const unread = undecidedMessage(plan, false);
    expect(unread.annotation).toContain(
      'the changed files could not be read; re-run all jobs at this head',
    );
    expect(unread.annotation).not.toContain('split the PR');
    expect(unread.summary).toContain(UNDECIDED);
  });

  it('prints the message the scope calls for', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dependent-audits-'));
    try {
      const run = args =>
        execFileSync(
          process.execPath,
          [
            '.github/scripts/a11y-dependent-audits.mjs',
            ...args,
            '--out',
            path.join(dir, 'record.json'),
          ],
          {
            cwd: root,
            encoding: 'utf8',
            env: {...process.env, GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: ''},
          },
        );
      expect(run(['--all', '--truncated'])).toContain(
        `::error title=Diff too large to scope::${TOO_LARGE}`,
      );
      expect(run(['--all'])).toContain(
        `::error title=Scope not decided::${UNDECIDED}`,
      );
      const record = JSON.parse(
        fs.readFileSync(path.join(dir, 'record.json'), 'utf8'),
      );
      expect(record.complete).toBe(false);
      // The last run here had no --truncated: the record says why it is undecided.
      expect(record.undecided).toBe('unreadable');
      run(['--all', '--truncated']);
      expect(
        JSON.parse(fs.readFileSync(path.join(dir, 'record.json'), 'utf8'))
          .undecided,
      ).toBe('truncated');
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
});

describe('the dependent-audits jobs', () => {
  const planJob = ci.jobs['a11y-dependent-audits-plan'];
  const legs = ci.jobs['pr-a11y-dependent-audits'];
  const step = (job, name) => job.steps.find(s => s.name === name);

  it('plan once on a standard runner, from the changed files at the merge commit', () => {
    expect(planJob['runs-on']).toBe(
      "${{ (github.event.pull_request.head.repo.full_name == github.repository && startsWith(github.head_ref, 'chore/merge-v') && endsWith(github.head_ref, '-to-main')) && '4-core-ubuntu' || 'ubuntu-latest' }}",
    );
    expect(planJob.needs).toContain('build-storybook');
    const run = step(planJob, 'Plan the dependent audits');
    expect(run.run).toContain(
      'node .github/scripts/a11y-dependent-audits.mjs "${changes[@]}" --out "$RUNNER_TEMP/a11y-dependent-audits.json" --attempt "$RUN_ATTEMPT"',
    );
    // An undecided scope (a truncated diff) owes every audit; a decided
    // scope without its list stops.
    expect(run.run).toContain('changes=(--all)');
    // Only a truncated file list asks for a split.
    expect(run.env.TRUNCATED).toBe('${{ steps.scope.outputs.truncated }}');
    expect(run.run).toContain('elif [ "$TRUNCATED" = true ]; then');
    expect(run.run).toContain('changes=(--all --truncated)');
    expect(step(planJob, 'Require the changed-file list').if).toContain(
      "steps.scope.outputs.decided != 'false'",
    );
    expect(run.env.RUN_ATTEMPT).toBe('${{ github.run_attempt }}');
    // The deferred-audit notice names this pull request and head.
    expect(run.env.PR_NUMBER).toBe('${{ github.event.pull_request.number }}');
    expect(run.env.ASTRYX_HEAD_SHA).toBe(
      '${{ github.event.pull_request.head.sha || github.sha }}',
    );
    expect(step(planJob, 'Require the changed-file list').run).toContain(
      'exit 1',
    );
  });

  it('give merge-guard the record of owed, ran, deferred and complete', () => {
    for (const key of ['owed', 'ran', 'deferred'])
      expect(planJob.outputs[key]).toBe(
        `\${{ steps.plan.outputs.${key} || '[]' }}`,
      );
    expect(planJob.outputs.complete).toBe(
      "${{ steps.plan.outputs.complete || 'true' }}",
    );
    // A run out of scope still writes a record that owes nothing.
    const skip = step(planJob, 'Skip the dependent audits outside their scope');
    expect(skip.run).toContain(
      '"owed": [], "ran": [], "deferred": [], "complete": true',
    );
    expect(skip.run).toContain('> "$RUNNER_TEMP/a11y-dependent-audits.json"');
    // It names the same fields as the planner's own record for a decided scope.
    const template = /printf '(\{.*\})\\n'/.exec(skip.run)[1];
    const outOfScope = JSON.parse(
      template.replace('"%s"', '"head"').replace('%s', '1'),
    );
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dependent-record-'));
    try {
      fs.writeFileSync(path.join(dir, 'changed.txt'), 'README.md\n');
      execFileSync(
        process.execPath,
        [
          '.github/scripts/a11y-dependent-audits.mjs',
          '--changed',
          path.join(dir, 'changed.txt'),
          '--out',
          path.join(dir, 'record.json'),
        ],
        {
          cwd: root,
          env: {...process.env, GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: ''},
        },
      );
      const planned = JSON.parse(
        fs.readFileSync(path.join(dir, 'record.json'), 'utf8'),
      );
      expect(Object.keys(outOfScope).sort()).toEqual(
        Object.keys(planned).sort(),
      );
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
    const upload = step(planJob, 'Upload the dependent-audit record');
    // Every run uploads a record, and a run without one fails in CI.
    expect(upload.if).toBe('always()');
    expect(upload.with['if-no-files-found']).toBe('error');
    expect(upload.with.name).toBe(
      'a11y-dependent-audits-record-${{ github.run_attempt }}',
    );
    expect(upload.with.path).toBe(
      '${{ runner.temp }}/a11y-dependent-audits.json',
    );
  });

  it('run up to six legs, on a full runner only when a leg has a share', () => {
    // Only the planned legs start; a plan that did not succeed starts one.
    expect(legs.strategy.matrix.leg).toBe(
      "${{ fromJSON(needs.a11y-dependent-audits-plan.result == 'success' && needs.a11y-dependent-audits-plan.outputs.legs || '[1]') }}",
    );
    // A plan that owes no audit starts no leg at all.
    expect(legs.if).toContain(
      "(needs.a11y-dependent-audits-plan.result != 'success' || needs.a11y-dependent-audits-plan.outputs.count != '0')",
    );
    // The name has no condition: GitHub shows a skipped job's name
    // unevaluated, and a skipped job is the usual case when nothing is owed.
    // The failing step's error says to re-run.
    expect(legs.name).toBe(
      'Dependent audits (${{ matrix.leg }}/${{ strategy.job-total }})',
    );
    expect(step(legs, 'Require the dependent-audit plan').run).toContain(
      '::error title=Dependent-audit plan did not run::',
    );
    expect(step(legs, 'Require the dependent-audit plan').run).toContain(
      'Re-run all jobs.',
    );
    expect(step(legs, 'Require the dependent-audit plan').run).toContain(
      'exit 1',
    );
    expect(planJob.outputs.legs).toBe(
      "${{ steps.plan.outputs.legs || '[1]' }}",
    );
    expect(legsFor(0)).toEqual([1]);
    expect(legsFor(3)).toEqual([1, 2, 3]);
    expect(legsFor(LATER_MAX_LEGS)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(legs.strategy['fail-fast']).toBe(false);
    expect(legs['runs-on']).toBe('ubuntu-latest');
    expect(step(legs, 'Require the dependent-audit plan').if).toBe(
      "needs.a11y-dependent-audits-plan.result != 'success'",
    );
    const run = step(legs, "Run this leg's dependent audits");
    expect(run.run).toContain(
      'pnpm exec playwright test "${FILES[@]}" --config playwright.config.ts --project chromium',
    );
    // The head must carry the contract lane's environment.
    expect(
      step(legs, "Require this lane's environment in the branch").run,
    ).toContain('check --lane a11y-contracts');
    // Specs run at the head that built the Storybook.
    expect(
      step(legs, 'Check out the head that built the Storybook').with.ref,
    ).toBe('${{ github.event.pull_request.head.sha || github.sha }}');
  });

  it('block the merge through the test join', () => {
    expect(ci.jobs.test.needs).toContain('pr-a11y-dependent-audits');
    expect(ci.jobs.test.needs).toContain('a11y-dependent-audits-plan');
    const joinEnv = ci.jobs.test.steps.find(
      s => s.name === 'Require expected test-owner outcomes',
    ).env;
    expect(joinEnv.A11Y_DEPENDENT_AUDITS_PLAN_RESULT).toBe(
      '${{ needs.a11y-dependent-audits-plan.result }}',
    );
    expect(joinEnv.A11Y_DEPENDENT_AUDITS_COUNT).toBe(
      '${{ needs.a11y-dependent-audits-plan.outputs.count }}',
    );
    expect(
      ci.jobs.test.steps.find(
        s => s.name === 'Require expected test-owner outcomes',
      ).env.PR_A11Y_DEPENDENT_AUDITS_RESULT,
    ).toBe('${{ needs.pr-a11y-dependent-audits.result }}');
    expect(
      fs.readFileSync(
        path.join(root, '.github/scripts/ci-test-join.mjs'),
        'utf8',
      ),
    ).toContain('process.env.PR_A11Y_DEPENDENT_AUDITS_RESULT');
  });
});

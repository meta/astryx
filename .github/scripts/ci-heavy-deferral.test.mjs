// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file An agent lane's push defers the heavy suites (spec:AST-030 FR20,
 * DEC-14).
 *
 * @input  ci.yml, lint.yml and pr-comment.yml, evaluated as Actions would for
 *   each kind of push
 * @output proofs that a deferred push runs only the fast checks, that every
 *   required context it reaches fails with the reason instead of passing as
 *   skipped, and that every other push, the ready and reopen events and any
 *   later attempt run everything
 * @position Node contract for the `heavy-ci` decision and the jobs it gates
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it, vi} from 'vitest';
import yaml from 'yaml';

import {
  HEAVY_CANDIDATE,
  HEAVY_DEFERRED,
  HEAVY_DEFERRED_MESSAGE,
  HEAVY_RUNS,
  SHARED_AGENT_LOGINS,
  ungated,
} from './ci-pr-gate.mjs';
import {withoutCheckoutRetries} from './lib/checkout-retries.mjs';

const read = name =>
  yaml.parse(
    fs.readFileSync(
      path.resolve(import.meta.dirname, '../workflows', name),
      'utf8',
    ),
  );
const ci = read('ci.yml');
const lint = read('lint.yml');
const prComment = read('pr-comment.yml');

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

// The jobs that skip on a deferred push.
const HEAVY = [
  'test-ui',
  'test-node',
  'native-swift-runner',
  'test-native-swift',
  'run-labels',
  'test-build',
  'build-storybook',
  'interaction-legs',
  'pr-interaction',
  'pr-interaction-webkit',
];
// The required contexts ci.yml reports (spec:AST-030 FR7).
const REQUIRED = ['test', 'build', 'docsite-test'];

function pushEvent({
  action = 'synchronize',
  attempt = '1',
  login = 'cixzhang',
  base = 'main',
  head = 'fix/thing',
  labels = [],
} = {}) {
  return {
    event_name: 'pull_request',
    repository: 'meta/astryx',
    run_attempt: attempt,
    base_ref: base,
    head_ref: head,
    event: {
      action,
      pull_request: {
        draft: false,
        user: {login},
        head: {repo: {full_name: 'meta/astryx'}},
        labels: labels.map(name => ({name})),
      },
    },
  };
}

/**
 * Evaluates a job or step condition as Actions would. `needs` maps a job id
 * to `{result, outputs}`; a condition with no status-check function also
 * needs every needed job to have succeeded.
 */
function evaluate(condition, {github, needs = {}, jobNeeds = []}) {
  const expression = String(condition)
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]');
  const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(expression);
  const needed = [jobNeeds].flat().map(id => needs[id] ?? {result: 'success'});
  const succeeded = needed.every(need => need.result === 'success');
  const all = new Proxy(needs, {
    get: (target, key) => target[key] ?? {result: 'success', outputs: {}},
  });
  return Boolean(
    Function(
      'github',
      'needs',
      'inputs',
      'env',
      'always',
      'cancelled',
      'success',
      'failure',
      'startsWith',
      'contains',
      'fromJSON',
      `return ${hasStatus ? '' : 'success() && '}(${expression});`,
    )(
      github,
      all,
      {},
      {WITHHELD: ''},
      () => true,
      () => false,
      () => succeeded,
      () => !succeeded,
      (value, prefix) => String(value ?? '').startsWith(prefix),
      (list, item) => list.includes(item),
      JSON.parse,
    ),
  );
}

/** The `heavy-ci` result and output a push leaves, by its own condition. */
function heavyCi(github, {specOnly = false} = {}) {
  if (!evaluate(ci.jobs['heavy-ci'].if, {github}))
    return {result: 'skipped', outputs: {}};
  return {
    result: 'success',
    outputs: {deferred: specOnly ? 'false' : 'true'},
  };
}

/** Whether a job starts, with every need but `heavy-ci` as given. */
function starts(id, github, {specOnly, others = 'success'} = {}) {
  const job = ci.jobs[id];
  const needs = Object.fromEntries(
    [job.needs ?? []]
      .flat()
      .map(need => [
        need,
        need === 'heavy-ci'
          ? heavyCi(github, {specOnly})
          : {result: others, outputs: {}},
      ]),
  );
  return evaluate(job.if, {github, needs, jobNeeds: job.needs ?? []});
}

const deferralStep = id =>
  ci.jobs[id].steps.find(step => step.name === 'Heavy CI deferred');

describe('which runs defer the heavy suites (spec:AST-030 FR20, DEC-32)', () => {
  it('is any first attempt of a pull request into main', () => {
    expect(ci.jobs['heavy-ci'].if).toContain(HEAVY_CANDIDATE);
    expect(evaluate(HEAVY_CANDIDATE, {github: pushEvent()})).toBe(true);
  });

  it.each([
    ['a push', {}],
    ['marked ready', {action: 'ready_for_review'}],
    ['opened', {action: 'opened'}],
    ['reopened', {action: 'reopened'}],
    ['from another author', {login: 'someone'}],
    ['from an engineering owner', {login: 'engineer'}],
  ])('defers on %s, for every author', (_, event) => {
    const github = pushEvent(event);
    expect(evaluate(HEAVY_CANDIDATE, {github})).toBe(true);
    expect(heavyCi(github).outputs.deferred).toBe('true');
    for (const id of HEAVY) expect(starts(id, github), id).toBe(false);
  });

  it.each([
    ['re-run in full (review passed, or the pre-merge run)', {attempt: '2'}],
    ['a release merge-back', {head: 'chore/merge-v1.2.3-to-main'}],
  ])('runs everything when the run is %s', (_, event) => {
    const github = pushEvent(event);
    expect(evaluate(HEAVY_CANDIDATE, {github})).toBe(false);
    expect(heavyCi(github).result).toBe('skipped');
    for (const id of HEAVY) expect(starts(id, github), id).toBe(true);
    for (const id of REQUIRED) {
      expect(starts(id, github), id).toBe(true);
      expect(
        evaluate(deferralStep(id).if, {
          github,
          needs: {'heavy-ci': heavyCi(github)},
        }),
        id,
      ).toBe(false);
    }
  });

  it('never defers a release-branch pull request', () => {
    const github = pushEvent({base: 'release/v1.2.3'});
    expect(heavyCi(github).result).toBe('skipped');
  });

  it('runs every suite in the same run when the review gate already passes at the head, never a deferred attempt and then a second run (DEC-32)', async () => {
    vi.useFakeTimers();
    const job = ci.jobs['heavy-ci'];
    expect(job.permissions.statuses).toBe('read');
    // The review reads when the head was pushed from its check suites.
    expect(job.permissions.checks).toBe('read');
    const gate = job.steps.find(item => item.id === 'gate');
    expect(gate.env.HEAD_SHA).toBe('${{ github.event.pull_request.head.sha }}');
    expect(job.steps.find(item => item.id === 'decide').env.REVIEW_PASSES).toBe(
      '${{ steps.gate.outputs.passes }}',
    );
    process.env.HEAVY_MODULE = '/heavy-turn.mjs';
    process.env.HEAD_SHA = 'h1';
    process.env.ENG_OWNERS = '@owner1';
    process.env.REVIEW_APP = 'astracat-bot[bot]';
    /**
     * Runs the step with the gate's states, one per look, and whether a
     * review of the head cleared it; returns its answer and looks.
     */
    let lastOutputs = {};
    let rosterReads = [];
    // The pull request's head repository: this one, or a fork.
    let headRepo = 'o/r';
    let rosters = null;
    let infos = [];
    const turnModule = await import('./lib/heavy-turn.mjs');
    const passes = async (states, reviewed = true, pending = null) => {
      infos = [];
      const outputs = {};
      let looks = 0;
      const done = new AsyncFunction(
        'github',
        'context',
        'core',
        'importModule',
        gate.with.script.replaceAll('await import(', 'await importModule('),
      )(
        {},
        {
          repo: {owner: 'o', repo: 'r'},
          payload: {
            pull_request: {
              number: 7,
              head: {sha: 'h1', repo: {full_name: headRepo}},
              base: {sha: 'b1', ref: 'main'},
            },
          },
        },
        {
          warning: () => {},
          info: text => infos.push(text),
          setOutput: (key, value) => (outputs[key] = value),
        },
        async specifier =>
          specifier === 'node:url'
            ? import('node:url')
            : {
                // A fork's run has no repository variables: it reads the
                // checked-in rosters on the base branch.
                baseRoster: async ({ref, path: file}) => {
                  // The base branch, never the base sha, which can predate the file.
                  expect(ref).toBe('main');
                  rosterReads.push(file);
                  return file === '.github/ENGOWNERS'
                    ? '@owner1'
                    : 'astracat-bot[bot]';
                },
                pushPending: async ({sha}) => {
                  expect(sha).toBe('h1');
                  return pending;
                },
                reviewStatus: async ({sha}) => {
                  expect(sha).toBe('h1');
                  const state = states[Math.min(looks, states.length - 1)];
                  looks += 1;
                  return state == null ? null : {state};
                },
                ownerHandles: text => [String(text)],
                // The gate line reads the app's state the way the heavy
                // turn does.
                reviewAppOn: turnModule.reviewAppOn,
                isForkPull: (pull, owner, repo) =>
                  pull.head.repo?.full_name?.toLowerCase() !==
                  `${owner}/${repo}`.toLowerCase(),
                // The heavy turn reads its own predicate (DEC-32), never
                // the merge gate's.
                reviewPasses: async () => {
                  throw new Error('the heavy turn read reviewPasses');
                },
                heavyReviewPasses: async ({
                  pull,
                  engOwners,
                  reviewApp,
                  onReason,
                }) => {
                  onReason(reviewed ? 'stub: approved' : 'stub: no approval');
                  expect(pull).toEqual({
                    number: 7,
                    head: {sha: 'h1', repo: {full_name: headRepo}},
                    base: {sha: 'b1', ref: 'main'},
                  });
                  rosters = {engOwners, reviewApp};
                  return reviewed;
                },
              },
      );
      await vi.advanceTimersByTimeAsync(4 * 60_000);
      await done;
      lastOutputs = outputs;
      return [outputs.passes, looks];
    };
    // Review signal writes the gate a moment after the push; a review of the
    // head cleared it (a re-run, or a head reviewed before its run).
    expect(await passes([null, 'pending', 'success'])).toEqual(['true', 3]);
    // The gate passed at the author's own push, with no review: defer.
    expect(await passes(['success'], false)).toEqual(['false', 1]);
    // The heavy turn reads the gate's halves itself: a failing gate defers
    // when the heavy turn does not pass. A gate still pending after three
    // minutes (a fork's code half waits for an engineering owner) leaves the
    // decision to the heavy turn; no gate at all defers.
    expect(await passes(['failure'], false)).toEqual(['false', 1]);
    expect(await passes(['pending'])).toEqual(['true', 12]);
    expect(await passes([null])).toEqual(['false', 12]);
    // A reviewed head that a queued push will replace defers to the new head.
    expect(
      await passes(['success'], true, {
        description: 'ci-slot: a push is queued',
      }),
    ).toEqual(['false', 1]);
    // It says why, so the deferral notice can name the replacing push.
    expect(lastOutputs.push_pending).toBe('true');
    // The gate line matches the step's own output: a pending push defers.
    expect(infos.filter(line => line.startsWith('Review gate:'))[0]).toContain(
      'push pending=true; passes=false.',
    );
    await passes(['success']);
    expect(lastOutputs.push_pending).toBe('false');
    // A run from this repository reads the variables and no roster file.
    expect(rosters).toEqual({
      engOwners: ['@owner1'],
      reviewApp: 'astracat-bot[bot]',
    });
    expect(rosterReads).toEqual([]);
    // There an empty variable names nobody: an unset REVIEW_APP turns the app
    // off, and the checked-in file never stands in for it.
    process.env.ENG_OWNERS = '';
    process.env.REVIEW_APP = '';
    await passes(['success']);
    expect(rosters).toEqual({engOwners: [''], reviewApp: ''});
    expect(rosterReads).toEqual([]);
    // A fork's run (no repository variables) reads both rosters on the base
    // branch and still passes a reviewed head, never deferring it for want of
    // the variables (#11837, #14355).
    headRepo = 'someone/astryx';
    expect(await passes(['success'])).toEqual(['true', 1]);
    expect(rosters).toEqual({
      engOwners: ['@owner1'],
      reviewApp: 'astracat-bot[bot]',
    });
    expect(rosterReads.sort()).toEqual([
      '.github/DESIGNOWNERS',
      '.github/ENGOWNERS',
      '.github/REVIEW_APP',
    ]);
    // One log line says what the decision read and why it went that way.
    const gateLine = () =>
      infos.filter(line => line.startsWith('Review gate:'));
    expect(gateLine()).toEqual([
      'Review gate: fork=true; rosters from main (review app on, 1 owners); review-required=success; heavy turn: stub: approved; push pending=false; passes=true.',
    ]);
    await passes(['pending'], false);
    expect(gateLine()).toEqual([
      'Review gate: fork=true; rosters from main (review app on, 1 owners); review-required=pending; heavy turn: stub: no approval; push pending=false; passes=false.',
    ]);
    headRepo = 'o/r';
    process.env.REVIEW_APP = 'astracat-bot';
    await passes(['success']);
    expect(gateLine()[0]).toContain('(review app off, ');
    process.env.REVIEW_APP = '';
    await passes([null]);
    expect(gateLine()).toEqual([
      'Review gate: fork=false; rosters from the repository variables (review app off, 0 owners); review-required=absent; heavy turn: not asked (no review-required status); push pending=false; passes=false.',
    ]);
    process.env.ENG_OWNERS = '@owner1';
    process.env.REVIEW_APP = 'astracat-bot[bot]';
    vi.useRealTimers();
  });

  it('decides a fork in one place: another repository, any case, or a deleted head repository', async () => {
    const {isForkPull} = await import('./lib/heavy-turn.mjs');
    const pull = full_name => ({
      head: {repo: full_name == null ? null : {full_name}},
    });
    expect(isForkPull(pull('o/r'), 'o', 'r')).toBe(false);
    expect(isForkPull(pull('O/R'), 'o', 'r')).toBe(false);
    expect(isForkPull(pull('someone/r'), 'o', 'r')).toBe(true);
    expect(isForkPull(pull(null), 'o', 'r')).toBe(true);
    // The gate step and heavyReviewPasses both call it.
    expect(
      ci.jobs['heavy-ci'].steps.find(step => step.id === 'gate').with.script,
    ).toContain('turn.isForkPull(pull');
    expect(
      fs.readFileSync(
        path.resolve(import.meta.dirname, 'lib/heavy-turn.mjs'),
        'utf8',
      ),
    ).toContain('!appCounts && isForkPull(pull, owner, repo)');
  });

  it('reads a checked-in roster without its comments, and an unreadable one as empty', async () => {
    const {rosterText, baseRoster} = await import('./lib/heavy-turn.mjs');
    expect(rosterText('# Owners\n#\n@a @b # two\n\n@c\n')).toBe('@a @b @c');
    const file = text => ({
      rest: {
        repos: {
          getContent: async ({path: p, ref}) => {
            expect(ref).toBe('b1');
            expect(p).toBe('.github/REVIEW_APP');
            if (text == null) throw new Error('Not Found');
            return {data: {content: Buffer.from(text).toString('base64')}};
          },
        },
      },
    });
    const read = github =>
      baseRoster({
        github,
        owner: 'o',
        repo: 'r',
        ref: 'b1',
        path: '.github/REVIEW_APP',
      });
    expect(await read(file('# app\nastracat-bot[bot]\n'))).toBe(
      'astracat-bot[bot]',
    );
    expect(await read(file(null))).toBe('');
  });

  it('checks in the review app and the owners, and fails its own workflow when either differs from its variable, never CI or the heavy decision', async () => {
    const {rosterText} = await import('./lib/heavy-turn.mjs');
    // The checked-in review app names exactly one login.
    const app = rosterText(
      fs.readFileSync(
        path.resolve(import.meta.dirname, '../REVIEW_APP'),
        'utf8',
      ),
    );
    expect(app).toMatch(/^[\w-]+(\[bot\])?$/);
    // Its own workflow, outside ci.yml: a drift never touches CI's admission or
    // the heavy-suite decision (FR20). It runs on a push to main that changes a
    // roster, daily (a variable can change without a commit), and on demand.
    const drift = read('roster-drift.yml');
    expect(Object.keys(drift.on).sort()).toEqual([
      'push',
      'schedule',
      'workflow_dispatch',
    ]);
    expect(drift.on.push.branches).toEqual(['main']);
    expect(drift.on.push.paths.sort()).toEqual([
      '.github/ENGOWNERS',
      '.github/REVIEW_APP',
      '.github/scripts/lib/heavy-turn.mjs',
      '.github/workflows/roster-drift.yml',
    ]);
    expect(Object.keys(ci.jobs)).not.toContain('roster-drift');
    const job = drift.jobs.check;
    expect(job.permissions).toEqual({contents: 'read'});
    // It parses each roster with heavy-turn.mjs, as the fork gate does.
    expect(job.steps[0].with['sparse-checkout']).toBe('.github/scripts/lib');
    const check = job.steps[1];
    expect(check.if).toBeUndefined();
    const heavyTurn = path.resolve(import.meta.dirname, 'lib/heavy-turn.mjs');
    const run = async (vars, files) => {
      const failures = [];
      process.env.ENG_OWNERS = vars.owners;
      process.env.REVIEW_APP = vars.app;
      process.env.GITHUB_WORKSPACE = '/ws';
      const github = {
        rest: {
          repos: {
            getContent: async ({path: file, ref}) => {
              expect(ref).toBe('m1');
              if (!(file in files)) throw new Error('Not Found');
              return {
                data: {content: Buffer.from(files[file]).toString('base64')},
              };
            },
          },
        },
      };
      await new AsyncFunction(
        'github',
        'context',
        'core',
        'importModule',
        check.with.script.replaceAll('await import(', 'await importModule('),
      )(
        github,
        {repo: {owner: 'o', repo: 'r'}, sha: 'm1'},
        {setFailed: message => failures.push(message)},
        async specifier =>
          specifier === 'node:url'
            ? {pathToFileURL: file => ({href: file})}
            : (expect(specifier).toBe('/ws/.github/scripts/lib/heavy-turn.mjs'),
              import(heavyTurn)),
      );
      return failures;
    };
    const files = {
      '.github/REVIEW_APP': '# the app\nastracat-bot[bot]\n',
      '.github/ENGOWNERS': '# owners\n@a @B # two\n',
    };
    expect(
      await run({app: 'astracat-bot[bot]', owners: '@b @a'}, files),
    ).toEqual([]);
    expect(await run({app: 'other[bot]', owners: '@a @b'}, files)).toHaveLength(
      1,
    );
    expect(
      await run({app: 'astracat-bot[bot]', owners: '@a'}, files),
    ).toHaveLength(1);
    // An empty variable names nobody, so a file that still names someone fails
    // (a fork's gate would read it), and an empty file beside it passes.
    const [off] = await run({app: '', owners: '@a @b'}, files);
    expect(off).toContain(
      '.github/REVIEW_APP names "astracat-bot[bot]" but the REVIEW_APP variable names "nobody"',
    );
    expect(
      await run(
        {app: '', owners: ''},
        {'.github/REVIEW_APP': '# off\n', '.github/ENGOWNERS': '# none\n'},
      ),
    ).toEqual([]);
    process.env.ENG_OWNERS = '@owner1';
    process.env.REVIEW_APP = 'astracat-bot[bot]';
  });

  it('reads a release-critical label only when someone with write access applied it last (DEC-30)', async () => {
    const job = ci.jobs['heavy-ci'];
    const read = job.steps.find(item => item.id === 'release');
    const labelled = pushEvent({
      login: 'someone',
      labels: ['release-critical'],
    });
    // The job still runs for a labelled pull request; its decision reads the label.
    expect(evaluate(HEAVY_CANDIDATE, {github: labelled})).toBe(true);
    expect(evaluate(read.if, {github: labelled})).toBe(true);
    expect(evaluate(read.if, {github: pushEvent()})).toBe(false);
    expect(
      job.steps.find(item => item.uses?.startsWith('actions/checkout')).with[
        'sparse-checkout'
      ],
    ).toContain('.github/scripts/lib');
    // The step asks run-labels.cjs, as admission and the caps do.
    process.env.RUN_LABELS_MODULE = '/run-labels.cjs';
    const counts = async decide => {
      const outputs = {};
      await new AsyncFunction(
        'github',
        'context',
        'core',
        'importModule',
        read.with.script.replaceAll('await import(', 'await importModule('),
      )(
        {},
        {},
        {
          warning: () => {},
          notice: () => {},
          setOutput: (key, value) => (outputs[key] = value),
        },
        async specifier =>
          specifier === 'node:url'
            ? import('node:url')
            : {
                decideRunLabel: async ({suite, label}) => {
                  expect([suite, label]).toEqual([
                    'release-critical',
                    'release-critical',
                  ]);
                  return decide();
                },
              },
      );
      return outputs.counts;
    };
    expect(await counts(() => true)).toBe('true');
    // Applied last by someone without write access, or unreadable: it does
    // not count, so the push defers.
    expect(await counts(() => false)).toBe('false');
    expect(
      await counts(() => {
        throw new Error('lookup failed');
      }),
    ).toBe('false');
    expect(
      job.steps.find(item => item.id === 'decide').env.RELEASE_CRITICAL,
    ).toBe('${{ steps.release.outputs.counts }}');
  });

  it('names no author in the deferral, and keeps the shared agent logins in one list with the heavy-suite caps', () => {
    expect(HEAVY_CANDIDATE).not.toContain('user.login');
    const caps = fs.readFileSync(
      path.resolve(import.meta.dirname, '../actions/heavy-caps/action.yml'),
      'utf8',
    );
    const listed = /const shared = (\[[^\]]*\])\.includes\(login\)/.exec(
      caps,
    )[1];
    expect(JSON.parse(listed.replaceAll("'", '"'))).toEqual(
      SHARED_AGENT_LOGINS,
    );
  });

  it('runs everything for a spec-only change', () => {
    const github = pushEvent();
    for (const id of HEAVY)
      expect(starts(id, github, {specOnly: true}), id).toBe(true);
  });
});

describe('a deferred push', () => {
  const github = pushEvent();

  it('skips every heavy job', () => {
    for (const id of HEAVY) {
      expect(starts(id, github), id).toBe(false);
      // The deferral sits right after the gate, and ungated() sees past it.
      // A capped job also skips while the caps hold the run.
      const condition = String(ci.jobs[id].if);
      expect(
        condition.includes(`&& (${HEAVY_RUNS} && (`) ||
          condition.includes(
            `&& (${HEAVY_RUNS} && needs.heavy-ci.outputs.held != 'true' && (`,
          ),
        id,
      ).toBe(true);
      expect(ungated(ci.jobs[id].if), id).not.toContain('heavy-ci');
    }
  });

  it('defers a fork push admitted with ci:run; its review-pass run at that head runs every suite after the label is removed, and a later push runs nothing (FR20, FR29)', () => {
    const fromFork = ({labels, attempt}) => {
      const event = pushEvent({login: 'someone', labels, attempt});
      event.event.pull_request.head.repo.full_name = 'someone/astryx';
      return event;
    };
    const admitted = fromFork({labels: ['ci:run'], attempt: '1'});
    expect(heavyCi(admitted).outputs.deferred).toBe('true');
    expect(starts('typecheck', admitted)).toBe(true);
    for (const id of HEAVY) expect(starts(id, admitted), id).toBe(false);
    // A later attempt keeps the event it re-runs, `ci:run` included, though
    // the contributor job has since removed the label from the pull request.
    const reviewPass = fromFork({labels: ['ci:run'], attempt: '2'});
    expect(heavyCi(reviewPass).result).toBe('skipped');
    for (const id of HEAVY) expect(starts(id, reviewPass), id).toBe(true);
    // A later push carries no label: nothing runs until it is vetted again.
    const later = fromFork({labels: [], attempt: '1'});
    expect(starts('typecheck', later)).toBe(false);
    for (const id of HEAVY) expect(starts(id, later), id).toBe(false);
  });

  it('runs every suite at the pre-merge re-run, a later attempt', () => {
    const preMerge = pushEvent({attempt: '2'});
    expect(heavyCi(preMerge).result).toBe('skipped');
    for (const id of HEAVY) expect(starts(id, preMerge), id).toBe(true);
  });

  it('still runs the fast checks: typecheck and lint', () => {
    expect(starts('typecheck', github)).toBe(true);
    expect(JSON.stringify(ci.jobs.typecheck)).not.toContain('heavy-ci');
    expect(JSON.stringify(lint)).not.toContain('heavy-ci');
  });

  it('reports every required context under its waiting name, never failing and never passing', () => {
    for (const id of REQUIRED) {
      // The job starts even though the jobs it joins skipped...
      expect(starts(id, github, {others: 'skipped'}), id).toBe(true);
      // ...and reports under its waiting name, so the required check stays
      // expected and nothing merges on this run. The deferral step, after
      // the notice and the head check (and, in `test`, the PR report's
      // record), only says why.
      const job = ci.jobs[id];
      expect(String(job.name), id).toContain(
        `${HEAVY_DEFERRED} && '${id} (waiting for review)'`,
      );
      expect(String(job.env.WITHHELD), id).toContain(
        `${HEAVY_DEFERRED} && '${HEAVY_DEFERRED_MESSAGE}`,
      );
      const steps = withoutCheckoutRetries(job.steps);
      const step = deferralStep(id);
      const before = steps.slice(0, steps.indexOf(step)).map(item => item.name);
      expect(before.slice(0, 4), id).toEqual([
        'Say why this run does not report the check',
        'Check out the superseded-runs action',
        "Check the pull request's head",
        'Stop for a superseded head',
      ]);
      // A docs-only change's notice comes first where the join reads it
      // from another job; it never fails.
      expect(before.slice(4), id).toEqual(
        id === 'test'
          ? [
              'Record the deferral for the PR report',
              'Upload the deferral for the PR report',
            ]
          : ['Not affected: no package or docsite changes'],
      );
      expect(step.if).toBe(HEAVY_DEFERRED);
      expect(
        evaluate(step.if, {github, needs: {'heavy-ci': heavyCi(github)}}),
        id,
      ).toBe(true);
      expect(step.run, id).toContain(
        `::notice title=Heavy CI deferred::${HEAVY_DEFERRED_MESSAGE}`,
      );
      expect(step.run, id).not.toMatch(/\bexit 1\b/);
    }
  });

  it('decides with one cheap job that reads the trusted scope', () => {
    const job = ci.jobs['heavy-ci'];
    expect(job['runs-on']).toBe('ubuntu-latest');
    expect(job.outputs.deferred).toBe('${{ steps.decide.outputs.deferred }}');
    expect(
      job.steps.some(step => step.uses?.endsWith('/actions/test-scope')),
    ).toBe(true);
    for (const id of [...HEAVY, ...REQUIRED])
      expect([ci.jobs[id].needs].flat(), id).toContain('heavy-ci');
  });

  // A Lab-only change runs only fast work, so it defers nothing either
  // (spec:AST-030 FR26).
  it.each([
    ['true', 'false', '', '', 'false', ''],
    ['false', 'true', '', '', 'false', ''],
    ['false', 'false', 'true', '', 'false', ''],
    ['false', 'false', 'false', 'true', 'false', ''],
    ['false', 'false', 'false', 'false', 'true', HEAVY_DEFERRED_MESSAGE],
    ['false', 'false', '', '', 'true', HEAVY_DEFERRED_MESSAGE],
    ['', '', '', '', 'true', HEAVY_DEFERRED_MESSAGE],
  ])(
    'defers unless the change is spec-only or Lab-only, release-critical counts, or the review gate already passes (spec_only=%s, lab_only=%s, release_critical=%s, review_passes=%s → deferred=%s)',
    (specOnly, labOnly, releaseCritical, reviewPasses, deferred, summary) => {
      const step = ci.jobs['heavy-ci'].steps.find(item => item.id === 'decide');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-ci-'));
      try {
        const output = path.join(dir, 'output');
        const stepSummary = path.join(dir, 'summary');
        const result = spawnSync(
          'bash',
          ['-e', '-c', step.run.replaceAll(/\$\{\{[^}]*\}\}/g, 'abc')],
          {
            cwd: dir,
            encoding: 'utf8',
            env: {
              ...process.env,
              SPEC_ONLY: specOnly,
              LAB_ONLY: labOnly,
              RELEASE_CRITICAL: releaseCritical,
              REVIEW_PASSES: reviewPasses,
              GITHUB_OUTPUT: output,
              GITHUB_STEP_SUMMARY: stepSummary,
              GITHUB_RUN_ID: '7',
              GITHUB_RUN_ATTEMPT: '1',
            },
          },
        );
        expect(result.status, result.stderr).toBe(0);
        expect(fs.readFileSync(output, 'utf8')).toBe(`deferred=${deferred}\n`);
        expect(
          fs.existsSync(stepSummary)
            ? fs.readFileSync(stepSummary, 'utf8')
            : '',
        ).toBe(summary ? `${summary}.\n` : '');
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    },
  );

  it('names the replacing push when a queued push defers the heavy suites (DEC-32)', () => {
    const step = ci.jobs['heavy-ci'].steps.find(item => item.id === 'decide');
    expect(step.env.PUSH_PENDING).toBe(
      '${{ steps.gate.outputs.push_pending }}',
    );
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-ci-'));
    try {
      const output = path.join(dir, 'output');
      const stepSummary = path.join(dir, 'summary');
      const result = spawnSync(
        'bash',
        ['-e', '-c', step.run.replaceAll(/\$\{\{[^}]*\}\}/g, 'abc')],
        {
          cwd: dir,
          encoding: 'utf8',
          env: {
            ...process.env,
            SPEC_ONLY: 'false',
            LAB_ONLY: 'false',
            RELEASE_CRITICAL: '',
            REVIEW_PASSES: 'false',
            PUSH_PENDING: 'true',
            GITHUB_OUTPUT: output,
            GITHUB_STEP_SUMMARY: stepSummary,
            GITHUB_RUN_ID: '7',
            GITHUB_RUN_ATTEMPT: '1',
          },
        },
      );
      expect(result.status, result.stderr).toBe(0);
      expect(fs.readFileSync(output, 'utf8')).toBe('deferred=true\n');
      expect(result.stdout).toContain('astryx/push-pending');
      expect(fs.readFileSync(stepSummary, 'utf8')).toBe(
        'Heavy CI deferred: a push will replace this head; the replacing head runs the heavy suites.\n',
      );
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });
});

describe("heavy-ci's skip on every other run", () => {
  // Actions' implicit success() needs every ancestor, not only the direct
  // needs, to have succeeded; heavy-ci skips on every run but an agent push,
  // so any job below it without its own status check would skip too.
  const needsOf = id => [ci.jobs[id].needs ?? []].flat();
  const ancestors = (id, seen = new Set()) => {
    for (const need of needsOf(id))
      if (!seen.has(need)) {
        seen.add(need);
        ancestors(need, seen);
      }
    return seen;
  };
  const below = Object.keys(ci.jobs).filter(id =>
    ancestors(id).has('heavy-ci'),
  );

  it('gives every job below it a status check', () => {
    expect(below.length).toBeGreaterThan(HEAVY.length);
    for (const id of below)
      expect(String(ci.jobs[id].if), id).toMatch(
        /\b(always|cancelled|success|failure)\(\)/,
      );
  });

  /** Every job's start as Actions decides it, ancestors included. */
  function plan(github, inputs = {}, {full = false} = {}) {
    const results = {};
    const order = [];
    const visit = id => {
      if (order.includes(id)) return;
      for (const need of needsOf(id)) visit(need);
      order.push(id);
    };
    Object.keys(ci.jobs).forEach(visit);
    for (const id of order) {
      const job = ci.jobs[id];
      const needs = Object.fromEntries(
        needsOf(id).map(need => [need, results[need]]),
      );
      const all = [...ancestors(id)].map(need => results[need]);
      const condition = String(job.if ?? 'true')
        .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
        .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
        .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]');
      const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(
        condition,
      );
      const ok = all.every(item => item.result === 'success');
      const runs =
        (hasStatus || ok) &&
        Boolean(
          Function(
            'github',
            'needs',
            'inputs',
            'always',
            'cancelled',
            'success',
            'failure',
            'startsWith',
            'contains',
            'fromJSON',
            `return (${condition});`,
          )(
            github,
            needs,
            inputs,
            () => true,
            () => false,
            () => ok,
            () => !ok,
            (value, prefix) => String(value ?? '').startsWith(prefix),
            (list, item) => list.includes(item),
            JSON.parse,
          ),
        );
      results[id] = {
        // When CI is full, admission fails at its first step.
        result: !runs
          ? 'skipped'
          : id === 'admission' && full
            ? 'failure'
            : 'success',
        outputs:
          id === 'run-labels'
            ? {a11y: 'true', rtl: 'true', visual: 'true'}
            : id === 'room'
              ? {full: String(full)}
              : // A push that is not spec-only or Lab-only defers.
                id === 'heavy-ci' && runs
                ? {deferred: 'true'}
                : {},
      };
    }
    return results;
  }

  it("runs a release-check's every browser owner", () => {
    const results = plan(
      {event_name: 'workflow_dispatch', repository: 'meta/astryx', event: {}},
      {operation: 'release-check', 'release-branch': 'main'},
    );
    expect(results['heavy-ci'].result).toBe('skipped');
    for (const id of [
      'build-storybook',
      'pr-a11y-shard',
      'a11y-contracts-shard',
      'pr-a11y-guards',
      'pr-a11y-specs',
      'pr-rtl-shard',
      'pr-a11y-audit',
      'release-check',
    ])
      expect(results[id].result, id).toBe('success');
  });

  it('starts no heavy job when CI is full (spec:AST-030 FR16)', () => {
    // A fork's run with ci:run cannot cancel itself, so only the jobs' own
    // conditions stop it.
    const github = pushEvent({login: 'someone'});
    github.event.pull_request.head.repo.full_name = 'someone/astryx';
    github.event.pull_request.labels = [{name: 'ci:run'}];
    const results = plan(github, {}, {full: true});
    expect(results.admission.result).toBe('failure');
    expect(results['heavy-ci'].result).toBe('skipped');
    // test-native-swift always runs to report its runner, as on main.
    for (const id of HEAVY.filter(item => item !== 'test-native-swift'))
      expect(results[id].result, id).toBe('skipped');
  });

  it('runs the suites an opt-in label asks for once review passes, not on the first attempt', () => {
    const labelled = attempt => {
      const github = pushEvent({login: 'someone', attempt});
      github.event.pull_request.labels = [
        {name: 'ci:run-a11y'},
        {name: 'ci:run-rtl'},
      ];
      return plan(github);
    };
    const first = labelled('1');
    expect(first['heavy-ci'].result).toBe('success');
    for (const id of ['pr-a11y-specs', 'pr-rtl-shard'])
      expect(first[id].result, id).toBe('skipped');
    // The review-pass re-run (a later attempt) runs them.
    const again = labelled('2');
    expect(again['heavy-ci'].result).toBe('skipped');
    for (const id of ['pr-a11y-guards', 'pr-a11y-specs', 'pr-rtl-shard'])
      expect(again[id].result, id).toBe('success');
  });
});

describe('the PR report on a deferred push', () => {
  const comment = prComment.jobs.comment;

  it("reads the run attempt's deferral, only for a failed run", () => {
    const download = comment.steps.find(
      step => step.id === 'deferral-download',
    );
    expect(download.uses).toBe('actions/download-artifact@v8');
    expect(download.with.name).toBe(
      'heavy-ci-deferred-${{ steps.identity.outputs.run_attempt }}',
    );
    expect(download.with['run-id']).toBe(
      '${{ steps.identity.outputs.run_id }}',
    );
    expect(download.if).toContain(
      "steps.identity.outputs.source_conclusion == 'failure'",
    );
    expect(download['continue-on-error']).toBe(true);
    // `test` records it: a failed-jobs re-run repeats `test` (it failed) and
    // keeps heavy-ci's output, so that attempt has its own record; a full
    // re-run is a later attempt, which never defers.
    const steps = ci.jobs.test.steps;
    const record = steps.find(
      step => step.name === 'Record the deferral for the PR report',
    );
    const upload = steps.find(step =>
      step.uses?.startsWith('actions/upload-artifact'),
    );
    expect(record.if).toBe(HEAVY_DEFERRED);
    expect(upload.if).toBe(HEAVY_DEFERRED);
    expect(upload.with.name).toBe(
      'heavy-ci-deferred-${{ github.run_attempt }}',
    );
    expect(
      ci.jobs['heavy-ci'].steps.some(step =>
        step.uses?.startsWith('actions/upload-artifact'),
      ),
    ).toBe(false);
  });

  it("still reports when pr-visual is skipped or fails, and fails on pr-visual's visual_blocks output or on a pr-visual that ended undecided (spec:AST-030 FR12)", () => {
    const github = pushEvent();
    const join = ci.jobs.test;
    const blockStep = join.steps.find(
      step => step.name === "Fail on the pull request's own screenshot changes",
    );
    expect(join.needs).toContain('pr-visual');
    for (const result of ['skipped', 'failure', 'success']) {
      const needs = {'pr-visual': {result, outputs: {}}};
      // The join runs whatever pr-visual's result: its condition uses always().
      expect(evaluate(join.if, {github, needs, jobNeeds: join.needs})).toBe(
        true,
      );
      expect(evaluate(blockStep.if, {github, needs})).toBe(false);
    }
    expect(
      evaluate(blockStep.if, {
        github,
        needs: {
          'pr-visual': {result: 'success', outputs: {visual_blocks: 'true'}},
        },
      }),
    ).toBe(true);
    expect(
      evaluate(blockStep.if, {
        github,
        needs: {
          'pr-visual': {result: 'success', outputs: {visual_blocks: 'false'}},
        },
      }),
    ).toBe(false);
  });

  it('writes the record the report reads', () => {
    const record = ci.jobs.test.steps.find(
      step => step.name === 'Record the deferral for the PR report',
    );
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-ci-'));
    try {
      const result = spawnSync(
        'bash',
        ['-e', '-c', record.run.replaceAll(/\$\{\{[^}]*\}\}/g, 'abc')],
        {
          cwd: dir,
          encoding: 'utf8',
          env: {...process.env, GITHUB_RUN_ID: '7', GITHUB_RUN_ATTEMPT: '2'},
        },
      );
      expect(result.status, result.stderr).toBe(0);
      expect(
        JSON.parse(
          fs.readFileSync(path.join(dir, 'heavy-ci-deferred.json'), 'utf8'),
        ),
      ).toEqual({headSha: 'abc', runId: '7', runAttempt: '2'});
    } finally {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it('tells the author when the review-pass run starts on its own, and what to do once the run is more than six hours old', () => {
    const decide = ci.jobs['heavy-ci'].steps.find(step => step.id === 'decide');
    // The review wait's notice (the queued-push notice is tested above).
    const notice =
      /::notice title=Heavy CI deferred::(Heavy CI deferred: runs when review passes[^"]*)"/.exec(
        decide.run,
      )[1];
    expect(notice).toContain(
      'It starts on its own once an engineering or design owner approves this exact head, or once the review app approves it (in React Native lab, not for a write-access author who is not an engineering owner, unless a maintainer admitted the fork with its ci:run label) and the spec gate passes, while this run is at most six hours old.',
    );
    // An older run merges the head with an older main: re-running it would
    // test a different tree, so the notice names the fresh-run paths instead.
    expect(notice).toContain(
      'After that, mark the pull request draft, then ready, for a fresh run on the current main (a fork head needs its ci:run label first); a push or a main merge also works.',
    );
    expect(notice).not.toMatch(/re-run all jobs/i);
  });

  it('says the heavy CI was deferred', () => {
    const publish = comment.steps.find(step => step.id === 'publish');
    expect(publish.with.script).toContain(HEAVY_DEFERRED_MESSAGE);
    expect(publish.with.script).toContain(
      'heavy-ci-deferred/heavy-ci-deferred.json',
    );
  });
});

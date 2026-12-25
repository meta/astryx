// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Every push runs the heavy suites, whatever the review state
 * (spec:AST-030 FR20); `heavy-ci` only applies the per-author caps.
 *
 * @input  ci.yml and lint.yml, evaluated as Actions would for each kind of
 *   push
 * @output proofs that a push, the ready and reopen events and any later
 *   attempt run every heavy suite, that `heavy-ci`'s skip on every other run
 *   skips no job below it, and the shared rosters the caps read
 * @position Node contract for the `heavy-ci` job and the jobs it gates
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {
  HEAVY_CANDIDATE,
  HEAVY_RUNS,
  SHARED_AGENT_LOGINS,
  ungated,
} from './ci-pr-gate.mjs';

const read = name =>
  yaml.parse(
    fs.readFileSync(
      path.resolve(import.meta.dirname, '../workflows', name),
      'utf8',
    ),
  );
const ci = read('ci.yml');
const lint = read('lint.yml');

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

// The heavy jobs: every push runs them.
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
    get: (target, key) =>
      target[key] ?? {
        result: 'success',
        outputs: key === 'admission' ? {go: 'true'} : {},
      },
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

/**
 * The `heavy-ci` result a push leaves, by its own condition. It decides no
 * deferral, and the caps hold nothing here.
 */
function heavyCi(github) {
  if (!evaluate(ci.jobs['heavy-ci'].if, {github}))
    return {result: 'skipped', outputs: {}};
  return {result: 'success', outputs: {}};
}

/** Whether a job starts, with every need but `heavy-ci` as given. */
function starts(id, github, {others = 'success'} = {}) {
  const job = ci.jobs[id];
  const needs = Object.fromEntries(
    [job.needs ?? []].flat().map(need => [
      need,
      need === 'heavy-ci'
        ? heavyCi(github)
        : {
            result: others,
            // A succeeded admission admits the run.
            outputs:
              need === 'admission' && others === 'success' ? {go: 'true'} : {},
          },
    ]),
  );
  return evaluate(job.if, {github, needs, jobNeeds: job.needs ?? []});
}

describe('every push runs the heavy suites (spec:AST-030 FR20)', () => {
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
  ])('runs every heavy suite on %s, before any review', (_, event) => {
    const github = pushEvent(event);
    expect(evaluate(HEAVY_CANDIDATE, {github})).toBe(true);
    expect(heavyCi(github).outputs.deferred).toBeUndefined();
    for (const id of HEAVY) expect(starts(id, github), id).toBe(true);
  });

  it.each([
    ['re-run in full (review passed, or the pre-merge run)', {attempt: '2'}],
    ['a release merge-back', {head: 'chore/merge-v1.2.3-to-main'}],
  ])('runs everything when the run is %s', (_, event) => {
    const github = pushEvent(event);
    expect(evaluate(HEAVY_CANDIDATE, {github})).toBe(false);
    expect(heavyCi(github).result).toBe('skipped');
    for (const id of HEAVY) expect(starts(id, github), id).toBe(true);
    for (const id of REQUIRED) expect(starts(id, github), id).toBe(true);
  });

  it('never caps a release-branch pull request', () => {
    const github = pushEvent({base: 'release/v1.2.3'});
    expect(heavyCi(github).result).toBe('skipped');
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
    // The heavy-suite caps and heavyReviewPasses both call it.
    expect(
      fs.readFileSync(
        path.resolve(import.meta.dirname, '../actions/heavy-caps/action.yml'),
        'utf8',
      ),
    ).toContain('turn.isForkPull(pr');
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
    for (const id of HEAVY) expect(starts(id, github), id).toBe(true);
  });
});

describe('a push before any review', () => {
  const github = pushEvent();

  it('runs every heavy job', () => {
    for (const id of HEAVY) {
      expect(starts(id, github), id).toBe(true);
      // The heavy guard sits right after the gate. ungated() sees past it
      // only for a capped job, which also skips while the caps hold the run.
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

  it('runs every suite for a fork push admitted with ci:run, and for its later attempt after the label is removed; a later push runs nothing (FR20, FR29)', () => {
    const fromFork = ({labels, attempt}) => {
      const event = pushEvent({login: 'someone', labels, attempt});
      event.event.pull_request.head.repo.full_name = 'someone/astryx';
      return event;
    };
    const admitted = fromFork({labels: ['ci:run'], attempt: '1'});
    expect(starts('typecheck', admitted)).toBe(true);
    for (const id of HEAVY) expect(starts(id, admitted), id).toBe(true);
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
        // When room finds CI full, admission skips, and no job reads `go`.
        result: runs ? 'success' : 'skipped',
        outputs:
          id === 'run-labels'
            ? {a11y: 'true', rtl: 'true', visual: 'true'}
            : id === 'room'
              ? {full: String(full)}
              : id === 'admission' && runs
                ? {go: 'true'}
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
    expect(results.admission.result).toBe('skipped');
    expect(results['heavy-ci'].result).toBe('skipped');
    // test-native-swift always runs to report its runner, as on main.
    for (const id of HEAVY.filter(item => item !== 'test-native-swift'))
      expect(results[id].result, id).toBe('skipped');
  });
});

describe('the PR report', () => {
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
});

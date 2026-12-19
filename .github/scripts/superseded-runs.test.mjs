// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Runs for a superseded pull-request head stop, and never pass a required
 * check; the newest run of a pull request wins (.github/actions/superseded-runs,
 * spec:AST-030 FR16).
 *
 * @input  the action's real script, run as actions/github-script runs it
 *   against a stubbed GitHub API, and ci.yml's conditions, evaluated as
 *   Actions would
 * @output proofs that a new head's run cancels an older head's re-run in
 *   flight and nothing else, that an older head's re-run cancels itself and
 *   never a newer run, that a lagging head read and a rapid double push settle
 *   on the newest run, that a run CI refuses after its sweep recovers on a
 *   re-run, that a fork's current run passes untouched, and that every
 *   required context of a superseded run reports failure or cancellation,
 *   never success or a skip, so a force-push back to that head cannot inherit
 *   a passing check
 * @position Node contract for the superseded-runs action and the jobs that
 *   read it
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it, vi} from 'vitest';
import yaml from 'yaml';

import {ungated} from './ci-pr-gate.mjs';
import {withoutCheckoutRetries} from './lib/checkout-retries.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const read = file => yaml.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const action = read('.github/actions/superseded-runs/action.yml');
const ci = read('.github/workflows/ci.yml');
const script = action.runs.steps[0].with.script;
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

// The required contexts ci.yml reports (spec:AST-030 FR7).
const REQUIRED = ['test', 'build', 'docsite-test'];
const WORKFLOW = '.github/workflows/ci.yml';
const OLD = 'old-head';
const NEW = 'new-head';
const PR = 7;

function pullRequestContext({head = NEW, fork = false, runId = 10} = {}) {
  return {
    eventName: 'pull_request',
    repo: {owner: 'o', repo: 'r'},
    runId,
    payload: {
      pull_request: {
        number: PR,
        head: {
          sha: head,
          ref: 'fix/a',
          repo: {full_name: fork ? 'author/r' : 'o/r'},
        },
      },
    },
  };
}

/**
 * One listed run; by default an unfinished CI run of this pull request for
 * the older head, created before the run under test (id 10).
 */
function run(id, fields = {}) {
  return {
    id,
    run_attempt: 2,
    status: 'in_progress',
    event: 'pull_request',
    path: WORKFLOW,
    head_sha: OLD,
    head_branch: 'fix/a',
    head_repository: {full_name: 'o/r'},
    pull_requests: [{number: PR}],
    ...fields,
  };
}

/**
 * Runs the action script; returns its output, cancels and messages.
 * `current` is the pull request's head, or one head per read (the last one
 * repeats), to replay a head read that lags a push. `runs` is the listing, or
 * one listing per look.
 */
async function sweep({
  context = pullRequestContext(),
  current = NEW,
  runs = [],
  cancel = true,
  rule,
  cancelFails = false,
} = {}) {
  const result = {
    outputs: {},
    cancelled: [],
    listed: 0,
    reads: 0,
    warning: [],
    notice: [],
    info: [],
  };
  const core = {
    setOutput: (key, value) => (result.outputs[key] = value),
    notice: message => result.notice.push(message),
    info: message => result.info.push(message),
    warning: message => result.warning.push(message),
  };
  const heads = [current].flat();
  const listings = Array.isArray(runs[0]) ? runs : [runs];
  const github = {
    paginate: async (list, params) => (await list(params)).data.workflow_runs,
    rest: {
      pulls: {
        get: async ({pull_number}) => {
          expect(pull_number).toBe(PR);
          const sha = heads[Math.min(result.reads++, heads.length - 1)];
          if (sha instanceof Error) throw sha;
          return {data: {head: {sha}}};
        },
      },
      actions: {
        listWorkflowRuns: async ({workflow_id, event, branch}) => {
          expect([workflow_id, event, branch]).toEqual([
            'ci.yml',
            'pull_request',
            'fix/a',
          ]);
          const listing =
            listings[Math.min(result.listed++, listings.length - 1)];
          return {data: {workflow_runs: listing}};
        },
        cancelWorkflowRun: async ({run_id}) => {
          if (cancelFails) throw new Error('Resource not accessible');
          result.cancelled.push(run_id);
        },
      },
    },
  };
  const saved = {...process.env};
  process.env.CANCEL = String(cancel);
  process.env.RULE = rule ?? (cancel ? 'head' : 'newest-run');
  process.env.GITHUB_RUN_ATTEMPT = '1';
  process.env.GITHUB_WORKFLOW_REF = `o/r/${WORKFLOW}@refs/pull/${PR}/merge`;
  vi.useFakeTimers();
  try {
    const done = new AsyncFunction('github', 'context', 'core', script)(
      github,
      context,
      core,
    );
    await vi.runAllTimersAsync();
    await done;
  } finally {
    vi.useRealTimers();
    process.env = saved;
  }
  return result;
}

// The looks a run takes when the head reads other than its own head and no
// newer run exists: the first, and the bounded looks again.
const LOOKS = Number(/const LOOKS_AGAIN = (\d+);/.exec(script)[1]) + 1;

describe('the superseded-runs action', () => {
  it("cancels an older head's re-run in flight from the new head's run, and nothing else", async () => {
    const result = await sweep({
      context: pullRequestContext({head: NEW, runId: 10}),
      runs: [
        run(10, {head_sha: NEW, run_attempt: 1}),
        // The re-run of the older head, still running.
        run(2),
        // Queued for the older head too.
        run(3, {status: 'queued'}),
        // Already finished: nothing to cancel.
        run(4, {status: 'completed'}),
        // Another workflow on the same branch.
        run(5, {path: '.github/workflows/lint.yml'}),
        // Another pull request's run from the same branch.
        run(6, {pull_requests: [{number: PR + 1}]}),
        // A fork's branch of the same name.
        run(7, {head_repository: {full_name: 'author/r'}, pull_requests: []}),
        // An older run for the current head (a re-run of the current head).
        run(8, {head_sha: NEW}),
        // A push to the base branch, whose run names no pull request.
        run(9, {event: 'push', head_branch: 'main', pull_requests: []}),
      ],
    });
    expect(result.cancelled).toEqual([2, 3]);
    expect(result.outputs.superseded).toBe('false');
  });

  it('never matches a merge-queue, main or release run, which name no pull request', async () => {
    const result = await sweep({
      runs: [
        run(2, {pull_requests: []}),
        run(3, {pull_requests: [], head_sha: 'main-head'}),
      ],
    });
    expect(result.cancelled).toEqual([]);
  });

  it('cancels a re-run of an older head from that re-run itself, and nothing else', async () => {
    // The re-run keeps its run's id, which is older than the new head's run.
    const result = await sweep({
      context: pullRequestContext({head: OLD, runId: 2}),
      runs: [
        run(1, {head_sha: 'older-head'}),
        run(2),
        run(10, {head_sha: NEW, run_attempt: 1}),
      ],
    });
    expect(result.outputs.superseded).toBe('true');
    expect(result.cancelled).toEqual([2]);
  });

  it('never cancels a newer run: the newest run wins, whatever the head reads', async () => {
    // A re-run of an older head whose head read lags, or a newer push's run
    // with a different head: either way the older run never cancels it.
    for (const current of [OLD, NEW]) {
      const result = await sweep({
        context: pullRequestContext({head: OLD, runId: 2}),
        current,
        runs: [run(2), run(10, {head_sha: NEW, status: 'queued'})],
      });
      expect(result.cancelled, current).toEqual([2]);
    }
  });

  it('cancels only older runs from an older run of the newest head', async () => {
    // Pushes A (run 2), B (run 5), then A again (run 10), and a re-run of run
    // 2: the newest run is for its head, so it goes on, and it never cancels
    // run 5, which is newer than it.
    const result = await sweep({
      context: pullRequestContext({head: OLD, runId: 2}),
      current: OLD,
      runs: [
        run(1, {head_sha: 'first-head'}),
        run(2),
        run(5, {head_sha: NEW}),
        run(10, {run_attempt: 1, status: 'completed'}),
      ],
    });
    expect(result.outputs.superseded).toBe('false');
    expect(result.cancelled).toEqual([1]);
  });

  it("goes on, and cancels only older runs, when the head read lags the new head's push", async () => {
    // The head catches up on the second read.
    const caughtUp = await sweep({
      context: pullRequestContext({head: NEW, runId: 10}),
      current: [OLD, NEW],
      runs: [run(10, {head_sha: NEW, run_attempt: 1}), run(2)],
    });
    expect(caughtUp.outputs.superseded).toBe('false');
    expect(caughtUp.reads).toBe(2);
    expect(caughtUp.cancelled).toEqual([2]);
    // The head never catches up: the run looks again a bounded number of
    // times, never stops itself on the read alone, and says why it goes on.
    const lagging = await sweep({
      context: pullRequestContext({head: NEW, runId: 10}),
      current: OLD,
      runs: [run(10, {head_sha: NEW, run_attempt: 1}), run(2)],
    });
    expect(lagging.outputs.superseded).toBe('false');
    expect(lagging.reads).toBe(LOOKS);
    expect(lagging.listed).toBe(LOOKS);
    expect(lagging.cancelled).toEqual([2]);
    expect(lagging.notice.join('\n')).toContain('no newer run exists');
  });

  it('stops a run once the newer run its head read points to appears', async () => {
    // The head moved, but GitHub lists the new push's run only on the
    // second look.
    const result = await sweep({
      context: pullRequestContext({head: OLD, runId: 2}),
      current: NEW,
      runs: [[run(2)], [run(2), run(10, {head_sha: NEW, status: 'queued'})]],
    });
    expect(result.listed).toBe(2);
    expect(result.outputs.superseded).toBe('true');
    expect(result.cancelled).toEqual([2]);
  });

  it('settles a rapid double push on the newest run', async () => {
    // Pushes B then C: run 9 for B and run 10 for C start together, and the
    // head reads B for a while. A creation time counts whole seconds, so
    // both runs carry the same one.
    const runs = [
      run(1, {head_sha: OLD}),
      run(9, {head_sha: 'push-b', run_attempt: 1}),
      run(10, {head_sha: 'push-c', run_attempt: 1, status: 'queued'}),
    ];
    const b = await sweep({
      context: pullRequestContext({head: 'push-b', runId: 9}),
      current: 'push-b',
      runs,
    });
    expect(b.outputs.superseded).toBe('true');
    expect(b.cancelled).toEqual([9]);
    const c = await sweep({
      context: pullRequestContext({head: 'push-c', runId: 10}),
      current: 'push-b',
      runs,
    });
    expect(c.outputs.superseded).toBe('false');
    expect(c.cancelled).toEqual([1, 9]);
  });

  it('leaves a pull request whose new run CI refused right after its sweep with that run alone, and a re-run of it recovers', async () => {
    // Run 10's sweep, at its start, cancels run 2 for the older head; then
    // CI turns run 10 away, so the pull request is left with run 10 alone.
    const first = await sweep({
      context: pullRequestContext({head: NEW, runId: 10}),
      runs: [run(2), run(10, {head_sha: NEW, run_attempt: 1})],
    });
    expect(first.cancelled).toEqual([2]);
    expect(first.outputs.superseded).toBe('false');
    // The manual re-run of run 10 keeps its id: it is the newest run, for the
    // current head, so it goes on, waits for room and cancels nothing.
    const rerun = await sweep({
      context: pullRequestContext({head: NEW, runId: 10}),
      runs: [run(2, {status: 'completed'}), run(10, {head_sha: NEW})],
    });
    expect(rerun.outputs.superseded).toBe('false');
    expect(rerun.cancelled).toEqual([]);
    const room = await sweep({
      cancel: false,
      context: pullRequestContext({head: NEW, runId: 10}),
      runs: [run(2, {status: 'completed'}), run(10, {head_sha: NEW})],
    });
    expect(room.outputs.superseded).toBe('false');
  });

  it("leaves a fork's current run untouched: it cancels nothing, says so, and passes", async () => {
    const result = await sweep({
      context: pullRequestContext({head: NEW, fork: true}),
      runs: [run(2, {head_repository: {full_name: 'author/r'}})],
    });
    expect(result.outputs.superseded).toBe('false');
    expect(result.listed).toBe(0);
    expect(result.cancelled).toEqual([]);
    const room = await sweep({
      cancel: false,
      context: pullRequestContext({head: NEW, fork: true}),
      runs: [
        run(2, {head_repository: {full_name: 'author/r'}, pull_requests: []}),
      ],
    });
    expect(room.outputs.superseded).toBe('false');
    expect(room.info.join('\n')).toContain('skips the superseded-runs sweep');
  });

  it("stops a fork's superseded run, which its read-only token cannot cancel", async () => {
    // A fork's runs name no pull request, so its branch finds them.
    const forkRun = (id, fields) =>
      run(id, {
        head_repository: {full_name: 'author/r'},
        pull_requests: [],
        ...fields,
      });
    const result = await sweep({
      cancel: false,
      context: pullRequestContext({head: OLD, fork: true, runId: 2}),
      runs: [forkRun(2), forkRun(10, {head_sha: NEW})],
    });
    expect(result.outputs.superseded).toBe('true');
    expect(result.cancelled).toEqual([]);
  });

  it('only reads in room, which cancels nothing', async () => {
    const result = await sweep({cancel: false, runs: [run(2)]});
    expect(result.cancelled).toEqual([]);
    expect(result.outputs.superseded).toBe('false');
    expect(
      (
        await sweep({
          cancel: false,
          context: pullRequestContext({head: OLD, runId: 2}),
          runs: [run(2), run(10, {head_sha: NEW})],
        })
      ).outputs.superseded,
    ).toBe('true');
  });

  it('reads only the head in a required join, as it reports', async () => {
    const join = await sweep({
      cancel: false,
      rule: 'head',
      context: pullRequestContext({head: OLD}),
    });
    expect(join.outputs.superseded).toBe('true');
    expect(join.listed).toBe(0);
    expect(join.reads).toBe(1);
  });

  it('never fails the current run: a failed lookup or cancel starts it', async () => {
    const lookup = await sweep({current: new Error('rate limited')});
    expect(lookup.outputs.superseded).toBe('false');
    expect(lookup.warning).toHaveLength(1);
    const denied = await sweep({runs: [run(2)], cancelFails: true});
    expect(denied.outputs.superseded).toBe('false');
    expect(denied.warning).toHaveLength(1);
  });

  it('does nothing outside a pull request', async () => {
    const result = await sweep({
      context: {...pullRequestContext(), eventName: 'workflow_dispatch'},
      runs: [run(2)],
    });
    expect(result.outputs.superseded).toBe('false');
    expect(result.cancelled).toEqual([]);
  });
});

/**
 * Evaluates a job or step condition as Actions would. `needs` maps a job id
 * to `{result, outputs}`; a condition with no status-check function also
 * needs every needed job to have succeeded.
 */
function evaluate(
  condition,
  {github, needs, steps = {}, jobNeeds = [], cancelled, env = {WITHHELD: ''}},
) {
  const expression = String(condition)
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]');
  const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(expression);
  const succeeded = [jobNeeds]
    .flat()
    .every(id => (needs[id]?.result ?? 'success') === 'success');
  const all = new Proxy(needs, {
    get: (target, key) => target[key] ?? {result: 'success', outputs: {}},
  });
  return Boolean(
    Function(
      'github',
      'needs',
      'steps',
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
      new Proxy(steps, {get: (target, key) => target[key] ?? {outputs: {}}}),
      {},
      env,
      () => true,
      () => cancelled,
      () => succeeded && !cancelled,
      () => !succeeded,
      (value, prefix) => String(value ?? '').startsWith(prefix),
      (list, item) => list.includes(item),
      JSON.parse,
    ),
  );
}

const github = ({fork = false} = {}) => ({
  event_name: 'pull_request',
  repository: 'o/r',
  base_ref: 'main',
  head_ref: 'fix/a',
  run_attempt: '2',
  event: {
    action: 'synchronize',
    pull_request: {
      draft: false,
      user: {login: 'author'},
      head: {repo: {full_name: fork ? 'author/r' : 'o/r'}},
      labels: fork ? [{name: 'ci:run'}] : [],
    },
  },
});

/** An expression's value (not its truth) for the same context as `evaluate`. */
function value(expression, {github, needs}) {
  const source = String(expression)
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]')
    .replace(/(?<=\w)''(?=\w)/g, "\\'");
  const all = new Proxy(needs, {
    get: (target, key) => target[key] ?? {result: 'success', outputs: {}},
  });
  return Function(
    'github',
    'needs',
    'contains',
    `return (${source});`,
  )(github, all, (list, item) => list.includes(item));
}

/**
 * The conclusion a required context reaches in a superseded run: room failed
 * at its superseded stop, so every job behind it without its own status rule
 * skipped. A job that does not start in a cancelled run is cancelled; one that
 * starts concludes with its first failing step.
 */
function conclusion(id, {fork, cancelled, rerunFailed, headNow = 'old'}) {
  const job = ci.jobs[id];
  // A re-run of the failed jobs keeps room's first-attempt look, which saw
  // the head current; every other superseded run's room stopped it.
  const needs = rerunFailed
    ? {room: {result: 'success', outputs: {superseded: 'false', attempt: '1'}}}
    : {
        room: {result: 'failure', outputs: {superseded: 'true', attempt: '2'}},
        'heavy-ci': {result: 'skipped', outputs: {}},
      };
  for (const need of [job.needs ?? []].flat())
    needs[need] ??= {
      result: rerunFailed ? 'success' : 'skipped',
      outputs: {},
    };
  const steps = {};
  const context = {github: github({fork}), needs, steps, cancelled};
  if (!evaluate(job.if, {...context, jobNeeds: job.needs ?? []}))
    return cancelled ? 'cancelled' : 'skipped';
  // A run that does not run its suites reports the job under another name,
  // so the required context gets no result at all from it.
  const withheld = value(job.env?.WITHHELD ?? "''", context);
  if (withheld !== '') return 'waiting';
  context.env = {WITHHELD: ''};
  for (const step of job.steps) {
    if (step.if != null && !evaluate(step.if, context)) continue;
    // A checkout succeeds on its first try.
    if (
      step.id != null &&
      String(step.uses ?? '').startsWith('actions/checkout@')
    )
      steps[step.id] = {outcome: 'success', outputs: {}};
    // The head check reads the pull request's head as it is now.
    if (step.uses?.endsWith('/.github/actions/superseded-runs'))
      steps[step.id] = {
        outputs: {superseded: headNow === 'old' ? 'true' : 'false'},
      };
    if (/\bexit 1\s*$/.test(step.run ?? '')) return `failure: ${step.name}`;
  }
  return 'success';
}

describe('a superseded run in ci.yml', () => {
  it('room reads the head first and stops before it takes room', () => {
    const {room} = ci.jobs;
    const steps = withoutCheckoutRetries(room.steps);
    const names = steps.map(step => step.name);
    expect(names.indexOf("Check the pull request's head")).toBe(1);
    expect(names.indexOf('Stop for a superseded head')).toBe(2);
    expect(names.indexOf('Stop for a superseded head')).toBeLessThan(
      names.indexOf('Wait for room under the CI ceiling'),
    );
    const check = steps[1];
    expect(check.uses).toBe('./.ci-admission/.github/actions/superseded-runs');
    expect(check.with).toEqual({rule: 'newest-run'});
    expect(steps[2].if).toBe("steps.head.outputs.superseded == 'true'");
    expect(room.outputs.superseded).toBe(
      '${{ steps.head.outputs.superseded }}',
    );
    expect(room.permissions.actions).toBe('read');
  });

  it('cancels from one pull-request job, the only new holder of actions: write', () => {
    const job = ci.jobs['superseded-runs'];
    // It starts with the run, before the run waits for room: a run that
    // waits, or that CI turns away as full, still cancels the older runs.
    expect(job.needs).toBeUndefined();
    expect(ungated(job.if)).toBe(
      "github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository",
    );
    expect(job.permissions).toEqual({
      actions: 'write',
      contents: 'read',
      'pull-requests': 'read',
    });
    expect(job.steps.at(-1).with).toEqual({cancel: true});
    expect(job['runs-on']).toBe(
      "${{ (github.event.pull_request.head.repo.full_name == github.repository && startsWith(github.head_ref, 'chore/merge-v') && endsWith(github.head_ref, '-to-main')) && '4-core-ubuntu' || 'ubuntu-latest' }}",
    );
    expect(job['timeout-minutes']).toBeLessThanOrEqual(5);
    // Its own failure fails no other job: it is not required, no job needs
    // it, and a skip (a fork's run) blocks nothing.
    expect(job['continue-on-error']).toBe(true);
    for (const [id, other] of Object.entries(ci.jobs))
      expect([other.needs ?? []].flat(), id).not.toContain('superseded-runs');
    expect(REQUIRED).not.toContain('superseded-runs');
    expect(evaluate(job.if, {github: github(), needs: {}})).toBe(true);
    // A fork's token is read-only: its run skips the sweep.
    expect(evaluate(job.if, {github: github({fork: true}), needs: {}})).toBe(
      false,
    );
    expect(
      evaluate(job.if, {
        github: {...github(), event_name: 'workflow_dispatch'},
        needs: {},
      }),
    ).toBe(false);
    const writers = Object.entries(ci.jobs)
      .filter(([, value]) => value.permissions?.actions === 'write')
      .map(([id]) => id);
    expect(writers).toContain('superseded-runs');
    expect(writers).not.toContain('room');
  });

  it.each([
    ['cancelled by the sweep', {fork: false, cancelled: true}],
    ["a fork's, which nothing can cancel", {fork: true, cancelled: false}],
  ])(
    'reports no required context as success or skipped when %s, so a force-push back to its head inherits no pass',
    (_, state) => {
      for (const id of REQUIRED) {
        const verdict = conclusion(id, state);
        expect(verdict, id).not.toBe('success');
        expect(verdict, id).not.toBe('skipped');
        // The job reports under its waiting name, never as the required
        // context, so that head stays expected.
        if (!state.cancelled) expect(verdict, id).toBe('waiting');
      }
    },
  );

  it("fails every required context when the head moved after room's look: a newer push mid-run, or a re-run of only the failed jobs", () => {
    for (const id of REQUIRED) {
      expect(conclusion(id, {rerunFailed: true}), id).toBe(
        'failure: Stop for a superseded head',
      );
      // The same re-run on the current head passes the check.
      expect(
        conclusion(id, {rerunFailed: true, headNow: 'current'}),
        id,
      ).not.toBe('failure: Stop for a superseded head');
      const check = ci.jobs[id].steps.find(step => step.id === 'head');
      expect(check.uses, id).toBe(
        './.superseded-runs/.github/actions/superseded-runs',
      );
      // The default rule: the head as it reads now.
      expect(check.with, id).toBeUndefined();
      expect(ci.jobs[id].permissions['pull-requests'], id).toBe('read');
    }
  });

  it('builds nothing behind a superseded room: every job that guards on a full room guards on a superseded one', () => {
    for (const [id, job] of Object.entries(ci.jobs)) {
      const condition = String(job.if ?? '');
      if (condition.includes("needs.room.outputs.full != 'true'"))
        expect(condition, id).toContain(
          "needs.room.outputs.full != 'true' && needs.room.outputs.superseded != 'true'",
        );
    }
    expect(String(ci.jobs['build-storybook'].if)).toContain(
      "needs.room.outputs.superseded != 'true'",
    );
  });
});

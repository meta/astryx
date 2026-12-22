// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Per-author caps on heavy suites (.github/actions/heavy-caps,
 * spec:AST-030 FR16). These cases run the action's real script, as
 * actions/github-script runs it, against a stubbed GitHub API.
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {withoutCheckoutRetries} from './lib/checkout-retries.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const action = yaml.parse(
  fs.readFileSync(
    path.join(root, '.github/actions/heavy-caps/action.yml'),
    'utf8',
  ),
);
const script = action.runs.steps.find(step =>
  step.uses?.startsWith('actions/github-script@'),
).with.script;
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
// The head's commit time, its push, and a review before and after the push.
const COMMITTED_AT = '2026-12-16T08:00:00Z';
const PUSHED_AT = '2026-12-16T09:00:00Z';
const BEFORE_PUSH = '2026-12-16T08:30:00Z';
const AFTER_PUSH = '2026-12-16T10:00:00Z';
// The release-critical label check, run for real against the stub GitHub.
const RUN_LABELS_MODULE = path.join(root, '.github/scripts/run-labels.cjs');
const runLabels = await import(RUN_LABELS_MODULE);
// The review decision's approval reader, run for real against the stub.
const REVIEW_DECISION_MODULE = path.join(
  root,
  '.github/scripts/review-signal-decision.cjs',
);
const reviewDecision = await import(REVIEW_DECISION_MODULE);
// The heavy turn's roster rule, which the owner exemption shares.
const HEAVY_TURN_MODULE = path.join(root, '.github/scripts/lib/heavy-turn.mjs');
const heavyTurn = await import(HEAVY_TURN_MODULE);
const nodeUrl = await import('node:url');

const isCaps = step =>
  step.uses?.startsWith('./') &&
  step.uses.endsWith('/.github/actions/heavy-caps');
const QUEUED =
  "Queued behind your 15 oldest PRs: runs at a push once it is among them, at an engineering or design owner's approval within six hours of this run, or at the pre-merge re-run.";
const BACKSTOP =
  "Queued behind the shared login's 5 oldest PRs: runs at a push once it is among them, at an engineering or design owner's approval within six hours of this run, or at the pre-merge re-run.";
const CAPPED =
  "Daily heavy-run cap reached: runs at a push after the cap resets, at an engineering or design owner's approval within six hours of this run, or at the pre-merge re-run.";
const ENGOWNERS =
  '# Engineering owners\n# @commented-out\n\n@owner-one @Owner-Two # was @trailing-comment\n';

function pullRequestContext(pr = {}) {
  return {
    eventName: 'pull_request',
    repo: {owner: 'o', repo: 'r'},
    runId: 1,
    payload: {
      pull_request: {
        number: 20,
        head: {ref: 'fix/a', repo: {full_name: 'author/r'}},
        base: {sha: 'base-sha'},
        user: {login: 'author'},
        ...pr,
      },
    },
  };
}

/** Runs the action script; returns the failure and warning messages. */
async function check({
  context = pullRequestContext(),
  open = [],
  runs = [],
  attempt = '1',
  triggeringActor = 'author',
  engowners = ENGOWNERS,
  designowners = '@designer-one\n',
  // The repository variables the heavy turn reads for a run from this
  // repository.
  engOwnersVar = '@owner-one',
  designOwnersVar = '@designer-one',
  reviews = [],
  labelers = {},
  permissions = {},
} = {}) {
  const messages = {held: [], failed: [], warning: [], notice: []};
  const core = {
    // A hold is an output, never a failure: the job that runs the caps
    // passes it on, and nothing turns red for a suite that did not run.
    setOutput: (name, value) => {
      if (name === 'reason') messages.held.push(value);
    },
    setFailed: message => messages.failed.push(message),
    info: () => {},
    warning: message => messages.warning.push(message),
    notice: message => messages.notice.push(message),
  };
  const github = {
    // Reads every page, as Octokit's paginate does.
    paginate: async (method, options) => {
      const all = [];
      for (let page = 1; ; page += 1) {
        const {data} = await method({...options, page});
        all.push(...data);
        if (data.length < (options.per_page ?? 30)) return all;
      }
    },
    graphql: async query => {
      // Who applied each label, newest last (run-labels.cjs).
      if (query.includes('timelineItems'))
        return {
          repository: {
            pullRequest: {
              timelineItems: {
                nodes: Object.entries(labelers).map(([name, login]) => ({
                  actor: {login},
                  label: {name},
                })),
              },
            },
          },
        };
      // The author's open non-draft PRs, oldest first.
      if (open instanceof Error) throw open;
      return {search: {nodes: open}};
    },
    rest: {
      repos: {
        getCollaboratorPermissionLevel: async ({username}) => {
          const permission = permissions[username];
          if (permission instanceof Error) throw permission;
          return {data: {permission: permission ?? 'none'}};
        },
        getCommit: async () => ({
          data: {commit: {committer: {date: COMMITTED_AT}}},
        }),
        // The rosters are read from the base commit only.
        getContent: async ({path: file, ref}) => {
          const roster = {
            '.github/ENGOWNERS': engowners,
            '.github/DESIGNOWNERS': designowners,
          }[file];
          // The base commit, or for a fork's owner rosters the base branch.
          if (roster === undefined || (ref !== 'base-sha' && ref !== 'main'))
            throw new Error(`unexpected read ${file}@${ref}`);
          if (roster instanceof Error) throw roster;
          return {data: {content: Buffer.from(roster).toString('base64')}};
        },
      },
      pulls: {
        // One page of reviews, as the API returns them.
        listReviews: async ({per_page = 30, page = 1}) => ({
          data: reviews.slice((page - 1) * per_page, page * per_page),
        }),
      },
      // The head was committed, then pushed at PUSHED_AT (its first check suite).
      checks: {
        listSuitesForRef: async () => ({
          data: {check_suites: [{created_at: PUSHED_AT}]},
        }),
      },
      actions: {
        // Today's ci.yml runs on a branch name, from any repository.
        listWorkflowRuns: async ({branch}) => ({
          data: {workflow_runs: runs.filter(run => run.head_branch === branch)},
        }),
        // A CI run has more jobs than the API's default page of 30; a run whose
        // heavy job ran its suite has a successful marker step.
        listJobsForWorkflowRun: async ({run_id, per_page = 30}) => {
          if (per_page < 100) throw new Error('read one default page of jobs');
          const heavy = runs.find(run => run.id === run_id).heavy !== false;
          return {
            data: {
              jobs: [
                {
                  steps: heavy
                    ? [{name: 'Heavy suite runs', conclusion: 'success'}]
                    : [],
                },
              ],
            },
          };
        },
      },
    },
  };
  const saved = process.env.GITHUB_RUN_ATTEMPT;
  const savedActor = process.env.GITHUB_TRIGGERING_ACTOR;
  process.env.GITHUB_RUN_ATTEMPT = attempt;
  process.env.GITHUB_TRIGGERING_ACTOR = triggeringActor;
  process.env.RUN_LABELS_MODULE = RUN_LABELS_MODULE;
  process.env.REVIEW_DECISION_MODULE = REVIEW_DECISION_MODULE;
  process.env.HEAVY_TURN_MODULE = HEAVY_TURN_MODULE;
  process.env.ENG_OWNERS = engOwnersVar;
  process.env.DESIGN_OWNERS = designOwnersVar;
  try {
    // The script loads modules with `import()`, which a function built here
    // cannot call; the test passes them in.
    await new AsyncFunction(
      'github',
      'context',
      'core',
      'importModule',
      script.replaceAll('await import(', 'await importModule('),
    )(github, context, core, async specifier =>
      specifier === 'node:url'
        ? nodeUrl
        : specifier.includes('review-signal-decision')
          ? reviewDecision
          : specifier.includes('heavy-turn')
            ? heavyTurn
            : runLabels,
    );
  } finally {
    if (saved === undefined) delete process.env.GITHUB_RUN_ATTEMPT;
    else process.env.GITHUB_RUN_ATTEMPT = saved;
    if (savedActor === undefined) delete process.env.GITHUB_TRIGGERING_ACTOR;
    else process.env.GITHUB_TRIGGERING_ACTOR = savedActor;
  }
  return messages;
}

const fork = {nameWithOwner: 'author/r'};
const here = {nameWithOwner: 'o/r'};
const pulls = (...refs) =>
  refs.map((headRefName, i) => ({
    number: i + 1,
    headRefName,
    headRepository: headRefName.startsWith('fix/') ? fork : here,
  }));
const me = {number: 20, headRefName: 'fix/a', headRepository: fork};
// The author's fifteen older pull requests.
const older15 = () =>
  pulls(...Array.from({length: 15}, (_, i) => `fix/older-${i}`));
let nextRun = 100;
const runsOn = (count, head_branch = 'fix/a', run = {}) =>
  Array.from({length: count}, () => ({
    id: nextRun++,
    head_branch,
    head_repository: {
      full_name: head_branch.startsWith('fix/') ? 'author/r' : 'o/r',
    },
    ...run,
  }));

describe('per-author caps on heavy suites (spec:AST-030 FR16)', () => {
  it("holds the heavy suites behind the author's 15 oldest PRs", async () => {
    const open = [...older15(), me];
    expect((await check({open})).held).toEqual([QUEUED]);
    expect((await check({open})).failed).toEqual([]);
    expect((await check({open: open.slice(1)})).held).toEqual([]);
    // The search holds at most the author's 100 oldest; a newer pull request
    // missing from it is still behind them.
    const many = pulls(...Array.from({length: 100}, (_, i) => `fix/${i}`));
    expect(
      (await check({context: pullRequestContext({number: 300}), open: many}))
        .held,
    ).toEqual([QUEUED]);
  });

  it("holds the heavy suites past the author's 100 heavy runs today", async () => {
    expect((await check({open: [me], runs: runsOn(100)})).held).toEqual([
      CAPPED,
    ]);
    // The cap counts the author's heavy runs across all of their oldest pull
    // requests, not only the one deciding.
    const spread = await check({
      open: [...pulls('fix/b', 'fix/c'), me],
      runs: [...runsOn(50, 'fix/b'), ...runsOn(25, 'fix/c'), ...runsOn(25)],
    });
    expect(spread.held).toEqual([CAPPED]);
    // When the deciding pull request is the author's oldest, the count still
    // reaches their fifteenth-oldest.
    const first = await check({
      context: pullRequestContext({number: 1}),
      open: [{...me, number: 1}, ...older15().slice(1)],
      runs: [...runsOn(50), ...runsOn(50, 'fix/older-14')],
    });
    expect(first.held).toEqual([CAPPED]);
    // Cancelled runs, runs whose heavy suites never ran (a queued PR) and runs
    // on other branches are not heavy runs.
    const light = await check({
      open: [me],
      runs: [
        ...runsOn(99),
        ...runsOn(5, 'fix/a', {conclusion: 'cancelled'}),
        ...runsOn(5, 'fix/a', {heavy: false}),
        ...runsOn(5, 'fix/old-merged'),
      ],
    });
    expect(light.held).toEqual([]);
    // A run is the pull request's by its branch and that branch's repository:
    // another fork's same-named branch is not, whoever pushed.
    const elsewhere = await check({
      open: [me],
      runs: [
        ...runsOn(99),
        ...runsOn(5, 'fix/a', {head_repository: {full_name: 'other/r'}}),
      ],
    });
    expect(elsewhere.held).toEqual([]);
  });

  it('counts each agent lane of the shared login as an author, with backstops', async () => {
    const context = pullRequestContext({
      user: {login: 'cixzhang'},
      head: {ref: 'lane4/x', repo: {full_name: 'o/r'}},
    });
    const mine = {number: 20, headRefName: 'lane4/x', headRepository: here};
    const others = await check({
      context,
      open: [...pulls('lane1/a', 'lane2/b', 'lane3/c', 'lane0/d'), mine],
      runs: [...runsOn(30, 'lane1/a'), ...runsOn(2, 'lane4/x')],
    });
    expect(others.held).toEqual([]);
    const backstop = await check({
      context,
      open: [
        ...pulls('lane1/a', 'lane2/b', 'lane3/c', 'lane0/d', 'ci/e'),
        mine,
      ],
    });
    // The backstop names itself, so a lane with room knows why it waits.
    expect(backstop.held).toEqual([BACKSTOP]);
    // The login's forty-run count reaches its fifth-oldest pull request.
    const fifth = await check({
      context: pullRequestContext({
        number: 1,
        user: {login: 'cixzhang'},
        head: {ref: 'lane4/x', repo: {full_name: 'o/r'}},
      }),
      open: [
        {...mine, number: 1},
        ...pulls('x', 'lane1/a', 'lane2/b', 'lane3/c', 'lane0/d').slice(1),
      ],
      runs: ['lane4/x', 'lane1/a', 'lane2/b', 'lane3/c', 'lane0/d'].flatMap(
        branch => runsOn(8, branch),
      ),
    });
    expect(fifth.held).toEqual([CAPPED]);
    // The login as a whole stops at forty heavy runs a day.
    const lanes = [...pulls('lane1/a', 'lane2/b'), mine];
    expect(
      (
        await check({
          context,
          open: lanes,
          runs: [...runsOn(38, 'lane1/a'), ...runsOn(2, 'lane4/x')],
        })
      ).held,
    ).toEqual([CAPPED]);
    expect(
      (
        await check({
          context,
          open: lanes,
          runs: [...runsOn(37, 'lane1/a'), ...runsOn(2, 'lane4/x')],
        })
      ).held,
    ).toEqual([]);
  });

  it('exempts engineering owners, read from the base commit', async () => {
    const crowded = {
      open: [...older15(), me],
      runs: runsOn(20),
    };
    for (const login of ['owner-one', 'owner-two', 'OWNER-ONE']) {
      expect(
        (
          await check({
            context: pullRequestContext({user: {login}}),
            ...crowded,
          })
        ).held,
      ).toEqual([]);
    }
    // A commented-out handle, or anyone else, is not an owner.
    for (const login of ['commented-out', 'trailing-comment', 'author']) {
      expect(
        (
          await check({
            context: pullRequestContext({user: {login}}),
            ...crowded,
          })
        ).held,
      ).toEqual([QUEUED]);
    }
    // The shared agent login is exempt when it is listed.
    const lane = await check({
      context: pullRequestContext({
        user: {login: 'cixzhang'},
        head: {ref: 'lane4/x', repo: {full_name: 'o/r'}},
      }),
      engowners: '@cixzhang\n',
      open: [
        ...pulls('lane4/a', 'lane4/b', 'lane4/c', 'lane1/d', 'ci/e'),
        {number: 7, headRefName: 'lane4/x', headRepository: here},
      ],
      runs: runsOn(45, 'lane4/a'),
    });
    expect(lane.held).toEqual([]);
    // When the roster cannot be read, the suite runs.
    const unread = await check({
      ...crowded,
      engowners: new Error('not found'),
    });
    expect(unread.held).toEqual([]);
    expect(unread.warning[0]).toContain('running the heavy suite');
  });

  it('never holds a head an engineering or design owner approved (Cindy, 2026-12-16)', async () => {
    const crowded = {open: [...older15(), me], runs: runsOn(120)};
    const approval = (login, sha = 'head-sha', submittedAt = AFTER_PUSH) => ({
      user: {login},
      commit_id: sha,
      state: 'APPROVED',
      submitted_at: submittedAt,
    });
    // A fork's run: the heavy turn reads the checked-in rosters on the base
    // branch.
    const context = pullRequestContext({
      head: {ref: 'fix/a', repo: {full_name: 'author/r'}, sha: 'head-sha'},
      base: {sha: 'base-sha', ref: 'main'},
    });
    for (const login of ['owner-one', 'designer-one']) {
      expect(
        (await check({...crowded, context, reviews: [approval(login)]})).held,
        login,
      ).toEqual([]);
    }
    // Anyone else's approval, or an owner's approval of an older head, holds.
    expect(
      (await check({...crowded, context, reviews: [approval('someone')]})).held,
    ).toEqual([QUEUED]);
    expect(
      (
        await check({
          ...crowded,
          context,
          reviews: [approval('owner-one', 'older-sha')],
        })
      ).held,
    ).toEqual([QUEUED]);
    // A run from this repository: the owners are the repository variables,
    // as the heavy turn reads them, not the checked-in files. An approver the
    // heavy turn counted is never held here, so its re-run cannot repeat.
    const here = pullRequestContext({
      head: {ref: 'fix/a', repo: {full_name: 'o/r'}, sha: 'head-sha'},
      base: {sha: 'base-sha', ref: 'main'},
    });
    expect(
      (
        await check({
          ...crowded,
          context: here,
          engOwnersVar: '@owner-var',
          reviews: [approval('owner-var')],
        })
      ).held,
    ).toEqual([]);
    expect(
      (
        await check({
          ...crowded,
          context: here,
          engOwnersVar: '@owner-var',
          reviews: [approval('owner-one')],
        })
      ).held,
    ).toEqual([QUEUED]);
    // GitHub moves an older head's approval onto a new head: an approval
    // submitted before the head was pushed is a re-bound one, and holds.
    expect(
      (
        await check({
          ...crowded,
          context,
          reviews: [approval('owner-one', 'head-sha', BEFORE_PUSH)],
        })
      ).held,
    ).toEqual([QUEUED]);
    // Every page of reviews is read: an owner's approval after the first
    // hundred still exempts the head.
    const comments = Array.from({length: 120}, (_, i) => ({
      user: {login: `reader-${i}`},
      commit_id: 'head-sha',
      state: 'COMMENTED',
      submitted_at: AFTER_PUSH,
    }));
    expect(
      (
        await check({
          ...crowded,
          context,
          reviews: [...comments, approval('designer-one')],
        })
      ).held,
    ).toEqual([]);
    // An owner who later asked for changes no longer exempts the head.
    expect(
      (
        await check({
          ...crowded,
          context,
          reviews: [
            approval('owner-one'),
            {
              user: {login: 'owner-one'},
              commit_id: 'head-sha',
              state: 'CHANGES_REQUESTED',
              submitted_at: AFTER_PUSH,
            },
          ],
        })
      ).held,
    ).toEqual([QUEUED]);
  });

  it('exempts bots and does not count the run deciding', async () => {
    const bot = await check({
      context: pullRequestContext({user: {login: 'dependabot[bot]'}}),
      open: [...older15(), me],
    });
    expect(bot.held).toEqual([]);
    const self = await check({
      context: {...pullRequestContext(), runId: 900},
      open: [me],
      runs: [
        ...runsOn(99),
        {
          id: 900,
          head_branch: 'fix/a',
          head_repository: {full_name: 'author/r'},
        },
      ],
    });
    expect(self.held).toEqual([]);
  });

  it('exempts the pre-merge re-run and events other than a pull request, and runs when the lookup fails', async () => {
    expect(
      (await check({open: [me], runs: runsOn(20), attempt: '2'})).held,
    ).toEqual([]);
    expect(
      (
        await check({
          context: {
            eventName: 'merge_group',
            repo: {owner: 'o', repo: 'r'},
            payload: {},
          },
          open: new Error('unused'),
        })
      ).held,
    ).toEqual([]);
    const failed = await check({open: new Error('rate limited')});
    expect(failed.held).toEqual([]);
    expect(failed.warning[0]).toContain('running the heavy suite');
  });

  it('holds the review-pass run like a first run, and never the pre-merge re-run of the same head (spec:AST-030 FR16, FR20)', async () => {
    const over = {open: [...older15(), me], attempt: '2'};
    // ci-review-pass.yml re-runs the deferred run with the workflow token.
    expect(
      (await check({...over, triggeringActor: 'github-actions[bot]'})).held,
    ).toEqual([QUEUED]);
    expect(
      (
        await check({
          open: [me],
          runs: runsOn(100),
          attempt: '2',
          triggeringActor: 'github-actions[bot]',
        })
      ).held,
    ).toEqual([CAPPED]);
    // merge-guard's pre-merge re-run, started by a person's token, is exempt.
    expect((await check({...over, triggeringActor: 'cixzhang'})).held).toEqual(
      [],
    );
    // A release-critical pull request's review-pass run is never held.
    expect(
      (
        await check({
          ...over,
          triggeringActor: 'github-actions[bot]',
          context: pullRequestContext({labels: [{name: 'release-critical'}]}),
          labelers: {'release-critical': 'maintainer'},
          permissions: {maintainer: 'write'},
        })
      ).held,
    ).toEqual([]);
  });

  it('never holds a pull request labelled release-critical by someone with write access (spec:AST-030 DEC-30)', async () => {
    const labelled = pullRequestContext({labels: [{name: 'release-critical'}]});
    const over = {open: [...older15(), me], runs: runsOn(100)};
    const trusted = await check({
      ...over,
      context: labelled,
      labelers: {'release-critical': 'maintainer'},
      permissions: {maintainer: 'write'},
    });
    expect(trusted.held).toEqual([]);
    // A label someone without write access applied last, no readable label
    // event, or a failed lookup holds it as an unlabelled one.
    for (const trust of [
      {labelers: {'release-critical': 'reader'}, permissions: {reader: 'read'}},
      {labelers: {}, permissions: {}},
      {
        labelers: {'release-critical': 'maintainer'},
        permissions: {maintainer: new Error('lookup failed')},
      },
    ]) {
      expect(
        (await check({...over, context: labelled, ...trust})).held,
      ).toEqual([QUEUED]);
    }
    // Another label changes nothing.
    expect(
      (
        await check({
          ...over,
          context: pullRequestContext({labels: [{name: 'ci:run-visual'}]}),
          labelers: {'ci:run-visual': 'maintainer'},
          permissions: {maintainer: 'write'},
        })
      ).held,
    ).toEqual([QUEUED]);
  });

  it('loads every local action from the merge commit, never from a checkout of the pull request head', () => {
    // A head that predates a local action does not have it. Only the setup
    // action, the pull request's own toolchain, may come from its head.
    const dir = path.join(root, '.github/workflows');
    for (const name of fs
      .readdirSync(dir)
      .filter(file => file.endsWith('.yml'))) {
      const workflow = yaml.parse(
        fs.readFileSync(path.join(dir, name), 'utf8'),
      );
      for (const [id, job] of Object.entries(workflow.jobs ?? {})) {
        const checkouts = new Map();
        for (const step of job.steps ?? []) {
          if (step.uses?.startsWith('actions/checkout@')) {
            checkouts.set(
              path.normalize(step.with?.path ?? '.'),
              String(step.with?.ref ?? ''),
            );
            continue;
          }
          // A link step names the folder of the try that succeeded: the link
          // carries those checkouts' refs.
          const link = /^ln -s "\$CHECKOUT_PATH" (\S+)$/.exec(
            String(step.run ?? '').trim(),
          );
          if (link) {
            const tries = [
              ...String(step.env?.CHECKOUT_PATH ?? '').matchAll(/'(\.[^']+)'/g),
            ].map(([, folder]) => path.normalize(folder));
            expect(tries.length, `${name}/${id} ${step.name}`).toBeGreaterThan(
              0,
            );
            for (const folder of tries)
              expect(checkouts.has(folder), `${name}/${id} ${folder}`).toBe(
                true,
              );
            checkouts.set(
              path.normalize(link[1]),
              tries.map(folder => checkouts.get(folder)).join(' '),
            );
            continue;
          }
          if (
            !step.uses?.startsWith('./') ||
            step.uses === './.github/actions/setup'
          )
            continue;
          const action = path.normalize(step.uses);
          const owner = [...checkouts.keys()]
            .filter(
              dir =>
                dir === '.' || action === dir || action.startsWith(`${dir}/`),
            )
            .sort((a, b) => b.length - a.length)[0];
          expect(owner, `${name}/${id} ${step.uses}`).toBeDefined();
          expect(
            checkouts.get(owner),
            `${name}/${id} ${step.uses}`,
          ).not.toContain('pull_request.head');
        }
      }
    }
  });

  it('runs once a run in heavy-ci, which passes the hold to the capped jobs; each keeps the step the daily cap counts', () => {
    const ci = yaml.parse(
      fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
    );
    const runners = Object.entries(ci.jobs).filter(([, job]) =>
      job.steps?.some(isCaps),
    );
    expect(runners.map(([id]) => id)).toEqual(['heavy-ci']);
    const heavy = ci.jobs['heavy-ci'];
    const steps = withoutCheckoutRetries(heavy.steps);
    // The sparse checkout brings the action and the release-critical label
    // check's scripts.
    const sparse = String(steps[0].with['sparse-checkout']).split('\n');
    expect(sparse).toEqual(
      expect.arrayContaining([
        '.github/actions/heavy-caps',
        '.github/scripts/lib',
      ]),
    );
    // The engineering-owner roster is read with contents: read, and the
    // author's runs with actions: read.
    expect(heavy.permissions).toMatchObject({
      actions: 'read',
      contents: 'read',
      'pull-requests': 'read',
    });
    const caps = steps.find(isCaps);
    expect(caps.id).toBe('caps');
    expect(heavy.outputs.held).toBe('${{ steps.caps.outputs.held }}');
    for (const id of [
      'pr-interaction',
      'pr-interaction-webkit',
      'test-build',
    ]) {
      const job = ci.jobs[id];
      expect(String(job.if), id).toContain(
        "needs.heavy-ci.outputs.held != 'true'",
      );
      expect(
        job.steps.some(
          step => step.name === 'Heavy suite runs' && step.run === 'true',
        ),
        id,
      ).toBe(true);
    }
  });
});

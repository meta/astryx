// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-review-pass.test.mjs
 * @input .github/scripts/lib/heavy-turn.mjs and
 *   .github/workflows/ci-review-pass.yml run against a stub GitHub
 * @output Proof that a pull request's heavy suites start once, at the first
 *   head whose review passes, by re-running the run that deferred them
 * @position Node coverage for the review-pass start (spec:AST-030/DEC-32, FR20)
 */

import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const HEAVY_MODULE = path.join(root, '.github/scripts/lib/heavy-turn.mjs');
const turn = await import(HEAVY_MODULE);
// The runs below are from 2026-11-17 around noon: the clock reads 14:00 that
// day, so a run from 12:00 is two hours old.
const NOW = new Date('2026-11-17T14:00:00Z');
beforeEach(() => {
  vi.useFakeTimers({toFake: ['Date']});
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});
const workflow = yaml.parse(
  fs.readFileSync(
    path.join(root, '.github/workflows/ci-review-pass.yml'),
    'utf8',
  ),
);
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

const deferredJobs = [
  {
    name: 'heavy-ci',
    steps: [
      {
        name: 'Defer the heavy suites unless the change is spec-only or Lab-only',
        conclusion: 'success',
      },
    ],
  },
  {name: 'test', steps: [{name: 'Heavy CI deferred', conclusion: 'failure'}]},
];
const ranJobs = [
  {
    name: 'test',
    steps: [
      {name: 'Heavy CI deferred', conclusion: 'skipped'},
      {name: 'Require expected test-owner outcomes', conclusion: 'success'},
    ],
  },
];

/** A stub GitHub with pull requests, CI runs, their jobs and statuses. */
const APP = 'astracat-bot[bot]';
const REVIEW = {engOwners: ['owner1'], reviewApp: APP};
// Each head was pushed at PUSHED (its first check suite); reviews default to
// after it.
const PUSHED = '2026-11-20T10:00:00Z';
const AFTER = '2026-11-20T11:00:00Z';
const BEFORE = '2026-11-19T09:00:00Z';
/** The review app's approval of a head. */
const appApproval = (sha, submittedAt = AFTER) => ({
  user: {login: APP, type: 'Bot'},
  commit_id: sha,
  state: 'APPROVED',
  submitted_at: submittedAt,
});

function stubGithub({
  pulls = [],
  runs = [],
  jobs = {},
  statuses = {},
  reviews = null,
  permission = 'write',
  events = [],
  pushReadFails = false,
  // Each pull request's changed files; an Error makes the list read fail.
  files = [{filename: 'README.md', status: 'modified'}],
  // The checked-in rosters a fork's run reads on the base branch.
  rosters = {},
  // The pull requests' comments; commentWriteFails makes a write throw.
  comments = [],
  commentWriteFails = false,
}) {
  const calls = {
    reRunWorkflow: [],
    listWorkflowRuns: [],
    createComment: [],
    updateComment: [],
  };
  const github = {
    paginate: async (method, options) => (await method(options)).data,
    rest: {
      pulls: {
        // By default the review app approved each pull request's head.
        listReviews: async ({pull_number}) => ({
          data:
            reviews?.[pull_number] ??
            [pulls.find(pull => pull.number === pull_number)]
              .filter(Boolean)
              .map(pull => appApproval(pull.head.sha)),
        }),
        get: async ({pull_number}) => ({
          data: pulls.find(pull => pull.number === pull_number),
        }),
        listFiles: async () => {
          if (files instanceof Error) throw files;
          return {data: files};
        },
        // `head` is OWNER:branch, as GitHub takes it.
        list: async ({head, state}) => {
          expect(state).toBe('open');
          return {
            data: pulls.filter(
              pull => `${pull.head.owner ?? 'o'}:${pull.head.ref}` === head,
            ),
          };
        },
      },
      checks: {
        listSuitesForRef: async () => {
          if (pushReadFails) throw new Error('rate limited');
          return {data: {check_suites: [{created_at: PUSHED}]}};
        },
      },
      repos: {
        getCommit: async () => ({
          data: {commit: {committer: {date: '2026-11-19T08:00:00Z'}}},
        }),
        getContent: async ({path: file, ref}) => {
          if (ref !== 'main' || rosters[file] == null)
            throw new Error(`no ${file} at ${ref}`);
          return {
            data: {content: Buffer.from(rosters[file]).toString('base64')},
          };
        },
        // One permission for everyone, or one per login.
        getCollaboratorPermissionLevel: async ({username}) => ({
          data: {
            permission:
              typeof permission === 'string'
                ? permission
                : (permission[username] ?? 'read'),
          },
        }),
        listCommitStatusesForRef: async ({ref}) => ({
          data:
            typeof statuses[ref] === 'function'
              ? statuses[ref]()
              : (statuses[ref] ?? []),
        }),
      },
      issues: {
        listEvents: async () => ({data: events}),
        listComments: async () => ({data: comments}),
        createComment: async ({issue_number, body}) => {
          if (commentWriteFails)
            throw new Error('Resource not accessible by integration');
          calls.createComment.push({issue_number, body});
          const comment = {
            id: 900 + comments.length,
            user: {login: 'github-actions[bot]', type: 'Bot'},
            body,
          };
          comments.push(comment);
          return {data: comment};
        },
        updateComment: async ({comment_id, body}) => {
          if (commentWriteFails)
            throw new Error('Resource not accessible by integration');
          calls.updateComment.push({comment_id, body});
          const comment = comments.find(item => item.id === comment_id);
          comment.body = body;
          return {data: comment};
        },
      },
      actions: {
        listWorkflowRuns: async options => {
          calls.listWorkflowRuns.push(options);
          expect(options).toMatchObject({
            workflow_id: 'ci.yml',
            event: 'pull_request',
          });
          return {
            data: {
              workflow_runs: runs.filter(
                run =>
                  (options.head_sha == null ||
                    run.head_sha === options.head_sha) &&
                  (options.status == null || run.conclusion === options.status),
              ),
            },
          };
        },
        listJobsForWorkflowRun: async ({run_id, filter}) => {
          expect(filter).toBe('latest');
          return {data: {jobs: jobs[run_id] ?? []}};
        },
        reRunWorkflow: async ({run_id}) => {
          calls.reRunWorkflow.push(run_id);
        },
      },
    },
  };
  return {github, calls};
}

/** The spec half as Review signal's spec-owner job writes it. */
const specOk = {
  context: 'spec-owner-approval',
  state: 'success',
  creator: {login: 'github-actions[bot]'},
  description: 'Mirrors review-required · spec ok (owner1)',
};
const specWaiting = {
  context: 'spec-owner-approval',
  state: 'pending',
  creator: {login: 'github-actions[bot]'},
  description: 'Mirrors review-required · spec waiting',
};
const passed = [{context: 'review-required', state: 'success'}, specOk];
const pending = [{context: 'review-required', state: 'pending'}, specWaiting];
const pull = (number, sha, extra = {}) => ({
  number,
  state: 'open',
  base: {ref: 'main'},
  head: {sha},
  user: {login: 'author'},
  ...extra,
});
const ciRun = (id, sha, extra = {}) => ({
  id,
  head_sha: sha,
  created_at: '2026-11-17T12:00:00Z',
  run_attempt: 1,
  status: 'completed',
  conclusion: 'failure',
  pull_requests: [],
  ...extra,
});

describe('a deferred run', () => {
  it('is one whose required check failed at the deferral step', () => {
    expect(turn.deferred(deferredJobs)).toBe(true);
    expect(turn.deferred(ranJobs)).toBe(false);
    expect(turn.deferred([])).toBe(false);
  });
});

describe('starting the heavy suites', () => {
  it('re-runs the deferred run in full once review passes at the head', async () => {
    const stub = stubGithub({
      pulls: [pull(1, 'h1')],
      runs: [ciRun(11, 'h1')],
      jobs: {11: deferredJobs},
      statuses: {h1: passed},
    });
    const said = await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([11]);
    expect(said).toContain('started run 11 again in full');
  });

  it.each([
    [
      'review has not passed',
      {
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        statuses: {h1: pending},
      },
    ],
    [
      'the run still runs',
      {
        runs: [ciRun(11, 'h1', {status: 'in_progress', conclusion: null})],
        jobs: {11: deferredJobs},
        statuses: {h1: passed},
      },
    ],
    [
      'the run already ran again in full',
      {
        runs: [ciRun(11, 'h1', {run_attempt: 2, conclusion: 'success'})],
        jobs: {11: ranJobs},
        statuses: {h1: passed},
      },
    ],
    [
      'the run ran its heavy suites',
      {runs: [ciRun(11, 'h1')], jobs: {11: ranJobs}, statuses: {h1: passed}},
    ],
    ['there is no run', {runs: [], statuses: {h1: passed}}],
  ])('starts nothing when %s', async (_, data) => {
    const stub = stubGithub(data);
    await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([]);
  });

  it.each([
    [
      'the review app approved the exact head of a write-access author',
      {},
      [11],
    ],
    [
      'an engineering owner approved the exact head',
      {
        reviews: {
          1: [
            {
              user: {login: 'Owner1'},
              commit_id: 'h1',
              state: 'APPROVED',
              submitted_at: AFTER,
            },
          ],
        },
        permission: 'read',
      },
      [11],
    ],
    [
      "the gate passed at the author's own push, with no review of the head",
      {reviews: {1: []}},
      [],
    ],
    [
      'the review app approved an earlier head only',
      {reviews: {1: [appApproval('h0')]}},
      [],
    ],
    [
      'the review app approved, but the author has no write access',
      {permission: 'read'},
      [],
    ],
    [
      'a lookalike of the review app approved',
      {
        reviews: {
          1: [
            {
              user: {login: APP, type: 'User'},
              commit_id: 'h1',
              state: 'APPROVED',
              submitted_at: AFTER,
            },
          ],
        },
      },
      [],
    ],
  ])(
    'reads the review as DEC-11 does: starts when %s',
    async (_, data, expected) => {
      const stub = stubGithub({
        pulls: [pull(1, 'h1')],
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        statuses: {h1: passed},
        ...data,
      });
      await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pull(1, 'h1'),
      });
      expect(stub.calls.reRunWorkflow).toEqual(expected);
    },
  );

  it('re-runs a run that "Re-run failed jobs" left deferred', async () => {
    // A failed-jobs re-run keeps heavy-ci's deferred output, so its required
    // checks still fail at the deferral step on the later attempt.
    const stub = stubGithub({
      pulls: [pull(1, 'h1')],
      runs: [ciRun(11, 'h1', {run_attempt: 2})],
      jobs: {11: deferredJobs},
      statuses: {h1: passed},
    });
    await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([11]);
  });

  it('re-runs only the newest run at the head, never an older one beside it', async () => {
    const stub = stubGithub({
      pulls: [pull(1, 'h1')],
      runs: [
        ciRun(12, 'h1', {created_at: '2026-11-17T13:00:00Z'}),
        ciRun(11, 'h1', {created_at: '2026-11-17T11:00:00Z'}),
      ],
      jobs: {11: deferredJobs, 12: deferredJobs},
      statuses: {h1: passed},
    });
    await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([12]);
  });

  it('re-runs nothing while a newer run at the head is in progress', async () => {
    const stub = stubGithub({
      pulls: [pull(1, 'h1')],
      runs: [
        ciRun(11, 'h1', {created_at: '2026-11-17T11:00:00Z'}),
        ciRun(12, 'h1', {
          created_at: '2026-11-17T13:00:00Z',
          status: 'in_progress',
          conclusion: null,
        }),
      ],
      jobs: {11: deferredJobs},
      statuses: {h1: passed},
    });
    const said = await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([]);
    expect(said).toContain('run 12 still runs');
  });

  it('does not re-run a run older than six hours: its merge with main is stale', async () => {
    // A re-run replays the run's own merge commit. A run from days ago merges
    // the head with a main that has moved on, so it can fail on contracts main
    // has since changed, and finish after a fresh run.
    const stub = stubGithub({
      pulls: [pull(1, 'h1')],
      runs: [ciRun(11, 'h1', {created_at: '2026-11-17T07:59:00Z'})],
      jobs: {11: deferredJobs},
      statuses: {h1: passed},
    });
    const said = await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([]);
    expect(said).toMatch(
      /run 11 is from 2026-11-17T07:59:00Z, more than 6 hours ago/,
    );
    // The cheap path first: a draft-and-ready toggle merges the same head
    // with today's main, so its review still holds.
    expect(said).toContain(
      "Mark the pull request draft, then ready, to start a fresh run on today's main (no new head, so no new review; a fork head needs its ci:run label first); a push or a main merge also works.",
    );
  });

  describe('a stale run leaves one note on the pull request', () => {
    // CI review pass runs on GITHUB_TOKEN, and GitHub starts no workflow run
    // for an event that token causes, so it cannot start a fresh run itself.
    // The note names the one action that does, where the author sees it.
    const sevenHoursOld = '2026-11-17T07:00:00Z';
    async function startStale({comments = [], runId = 11, ...rest} = {}) {
      const stub = stubGithub({
        pulls: [pull(1, 'h1')],
        runs: [ciRun(runId, 'h1', {created_at: sevenHoursOld})],
        jobs: {[runId]: deferredJobs},
        statuses: {h1: passed},
        comments,
        ...rest,
      });
      const said = await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pull(1, 'h1'),
      });
      return {stub, said, comments};
    }

    it('writes one note naming the draft-and-ready action, and re-runs nothing', async () => {
      const {stub, said} = await startStale();

      expect(stub.calls.reRunWorkflow).toEqual([]);
      expect(stub.calls.createComment).toHaveLength(1);
      const [{issue_number: number, body}] = stub.calls.createComment;
      expect(number).toBe(1);
      expect(body).toContain('<!-- astryx:heavy-turn-stale run=11 -->');
      expect(body).toContain('more than 6 hours ago');
      expect(body).toContain(
        'mark this pull request as a draft, then ready for review',
      );
      expect(said).toMatch(/more than 6 hours ago/);
      expect(said).toContain('left a note on the pull request');
    });

    it('writes no second note when the review pass runs again for the same run', async () => {
      const first = await startStale();
      const again = await startStale({comments: first.comments});

      expect(again.stub.calls.createComment).toEqual([]);
      expect(again.stub.calls.updateComment).toEqual([]);
      expect(again.said).toContain('its note is already on the pull request');
      expect(first.comments).toHaveLength(1);
    });

    it('updates its note in place for a newer stale run', async () => {
      const first = await startStale();
      const newer = await startStale({comments: first.comments, runId: 12});

      expect(newer.stub.calls.createComment).toEqual([]);
      expect(newer.stub.calls.updateComment).toHaveLength(1);
      expect(newer.stub.calls.updateComment[0].comment_id).toBe(900);
      expect(first.comments).toHaveLength(1);
      expect(first.comments[0].body).toContain(
        '<!-- astryx:heavy-turn-stale run=12 -->',
      );
    });

    it("ignores the marker in someone else's comment", async () => {
      const {stub} = await startStale({
        comments: [
          {
            id: 7,
            user: {login: 'author', type: 'User'},
            body: '<!-- astryx:heavy-turn-stale run=11 -->',
          },
        ],
      });

      expect(stub.calls.createComment).toHaveLength(1);
    });

    it('still says why when the note cannot be written', async () => {
      const {stub, said} = await startStale({commentWriteFails: true});

      expect(stub.calls.reRunWorkflow).toEqual([]);
      expect(said).toMatch(/more than 6 hours ago/);
      expect(said).toContain('could not leave a note');
    });

    it('writes no note for a stale run whose heavy suites ran', async () => {
      const stub = stubGithub({
        pulls: [pull(1, 'h1')],
        runs: [ciRun(11, 'h1', {created_at: sevenHoursOld})],
        jobs: {11: ranJobs},
        statuses: {h1: passed},
      });
      const said = await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pull(1, 'h1'),
      });

      expect(stub.calls.reRunWorkflow).toEqual([]);
      expect(stub.calls.createComment).toEqual([]);
      expect(said).toContain('ran its heavy suites');
    });

    it('writes no note for a run under six hours old', async () => {
      const stub = stubGithub({
        pulls: [pull(1, 'h1')],
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        statuses: {h1: passed},
      });
      await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pull(1, 'h1'),
      });

      expect(stub.calls.reRunWorkflow).toEqual([11]);
      expect(stub.calls.createComment).toEqual([]);
    });
  });

  describe('a head a push is about to replace (astryx/push-pending)', () => {
    const pendingPush = (createdAt, state = 'pending') => ({
      context: 'astryx/push-pending',
      state,
      description: 'ci-slot: a push is queued',
      created_at: createdAt,
    });
    const start = async statuses => {
      const stub = stubGithub({
        pulls: [pull(1, 'h1')],
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        statuses,
      });
      const said = await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pull(1, 'h1'),
      });
      return {said, reruns: stub.calls.reRunWorkflow};
    };

    it('waits at an approved head with a fresh push-pending status', async () => {
      const {said, reruns} = await start({
        h1: [pendingPush('2026-11-17T13:50:00Z'), ...passed],
      });
      expect(reruns).toEqual([]);
      expect(said).toContain(
        'a push is pending (ci-slot: a push is queued), so its heavy suites wait for the new head',
      );
    });

    it('re-runs when the push-pending status is older than 30 minutes', async () => {
      const {reruns} = await start({
        h1: [pendingPush('2026-11-17T13:20:00Z'), ...passed],
      });
      expect(reruns).toEqual([11]);
    });

    it('re-runs when the push-pending status is no longer pending', async () => {
      const {reruns} = await start({
        h1: [pendingPush('2026-11-17T13:55:00Z', 'success'), ...passed],
      });
      expect(reruns).toEqual([11]);
    });

    it("re-runs a new head: an older commit's status does not carry over", async () => {
      const {reruns} = await start({
        old: [pendingPush('2026-11-17T13:55:00Z')],
        h1: passed,
      });
      expect(reruns).toEqual([11]);
    });
  });

  it("reads the newest run at the head, not an older head's", async () => {
    const stub = stubGithub({
      pulls: [pull(1, 'h1')],
      runs: [
        ciRun(10, 'old'),
        ciRun(11, 'h1', {created_at: '2026-11-17T11:00:00Z'}),
        ciRun(12, 'h1', {created_at: '2026-11-17T13:00:00Z'}),
      ],
      jobs: {10: deferredJobs, 11: deferredJobs, 12: deferredJobs},
      statuses: {h1: passed},
    });
    await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pull(1, 'h1'),
    });
    expect(stub.calls.reRunWorkflow).toEqual([12]);
  });
});

describe('an owner approval starts the full suites (Cindy, 2026-12-16: "for design and eng owner reviews, you can always run full CI without exception")', () => {
  const ownerApproval = (login, sha, submittedAt = AFTER) => ({
    user: {login, type: 'User'},
    commit_id: sha,
    state: 'APPROVED',
    submitted_at: submittedAt,
  });
  // A head whose spec gate has not decided: no spec status yet.
  const specPending = [{context: 'review-required', state: 'pending'}];
  const passes = async (reviews, statuses) => {
    const pr = pull(1, 'h1');
    const stub = stubGithub({
      pulls: [pr],
      statuses: {h1: statuses},
      reviews: {1: reviews},
    });
    return turn.heavyReviewPasses({
      ...REVIEW,
      designOwners: ['designer1'],
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pr,
    });
  };

  it("starts them at an engineering owner's approval, whatever the spec gate", async () => {
    expect(await passes([ownerApproval('owner1', 'h1')], specPending)).toBe(
      true,
    );
    expect(await passes([ownerApproval('owner1', 'h1')], passed)).toBe(true);
  });

  it("starts them at a design owner's approval, whatever the spec gate", async () => {
    expect(await passes([ownerApproval('designer1', 'h1')], specPending)).toBe(
      true,
    );
    expect(await passes([ownerApproval('designer1', 'h1')], passed)).toBe(true);
  });

  it("starts a run the per-author caps held again in full at an owner approval, never at the review app's", async () => {
    // The caps held the run: test reports its held name, and the deferral
    // step did not run.
    const heldJobs = [
      {
        name: 'test (held by the heavy-suite cap)',
        steps: [{name: 'Heavy CI deferred', conclusion: 'skipped'}],
      },
    ];
    const start = async reviews => {
      const pr = pull(1, 'h1');
      const stub = stubGithub({
        pulls: [pr],
        runs: [ciRun(10, 'h1')],
        jobs: {10: heldJobs},
        statuses: {h1: passed},
        reviews: {1: reviews},
      });
      const said = await turn.startHeavy({
        ...REVIEW,
        designOwners: ['designer1'],
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pr,
      });
      return [stub.calls.reRunWorkflow, said];
    };
    for (const login of ['owner1', 'designer1']) {
      const [reruns, said] = await start([ownerApproval(login, 'h1')]);
      expect(reruns, login).toEqual([10]);
      expect(said, login).toMatch(/started run 10 again in full/);
    }
    // The review app's approval leaves a held run to a later head or the
    // pre-merge re-run (FR16).
    const [reruns] = await start([appApproval('h1')]);
    expect(reruns).toEqual([]);
  });

  it("starts a held run two hours old again at an owner's approval, never one more than six hours old", async () => {
    const heldJobs = [
      {
        name: 'test (held by the heavy-suite cap)',
        steps: [{name: 'Heavy CI deferred', conclusion: 'skipped'}],
      },
    ];
    const start = async createdAt => {
      const pr = pull(1, 'h1');
      const stub = stubGithub({
        pulls: [pr],
        runs: [ciRun(10, 'h1', {created_at: createdAt})],
        jobs: {10: heldJobs},
        statuses: {h1: specPending},
        reviews: {1: [ownerApproval('owner1', 'h1')]},
      });
      const said = await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pr,
      });
      return [stub.calls.reRunWorkflow, said];
    };
    // Two hours old: the owner's approval starts it again in full.
    const [fresh, freshSaid] = await start('2026-11-17T12:00:00Z');
    expect(fresh).toEqual([10]);
    expect(freshSaid).toMatch(/started run 10 again in full/);
    // More than six hours old: its merge with main is stale, so it needs a
    // fresh run and the approval starts nothing.
    const [stale, staleSaid] = await start('2026-11-17T07:59:00Z');
    expect(stale).toEqual([]);
    expect(staleSaid).toMatch(/more than 6 hours ago/);
  });

  it('starts a held run again at most once per owner approval, so a hold of the re-run never repeats it', async () => {
    const heldJobs = [
      {
        name: 'test (held by the heavy-suite cap)',
        steps: [{name: 'Heavy CI deferred', conclusion: 'skipped'}],
      },
    ];
    const approval = ownerApproval('owner1', 'h1');
    const look = async run => {
      const pr = pull(1, 'h1');
      const stub = stubGithub({
        pulls: [pr],
        runs: [run],
        jobs: {10: heldJobs},
        statuses: {h1: passed},
        reviews: {1: [approval]},
      });
      await turn.startHeavy({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pr,
      });
      return stub.calls.reRunWorkflow;
    };
    // The held attempt started before the approval: it starts again.
    const first = ciRun(10, 'h1', {
      created_at: '2026-11-20T10:30:00Z',
      run_started_at: '2026-11-20T10:30:00Z',
    });
    expect(await look(first)).toEqual([10]);
    // The re-run started after the approval. If the caps hold it again, each
    // later look (the re-run's end, the sweep) starts nothing.
    const again = {
      ...first,
      run_attempt: 2,
      run_started_at: '2026-11-20T11:05:00Z',
    };
    expect(await look(again)).toEqual([]);
    expect(await look(again)).toEqual([]);
  });

  it("keeps the review app's verdict behind the spec gate, and ignores anyone else", async () => {
    expect(await passes([appApproval('h1')], specPending)).toBe(false);
    expect(await passes([appApproval('h1')], passed)).toBe(true);
    expect(await passes([ownerApproval('someone', 'h1')], passed)).toBe(false);
    // An owner's approval of an older head starts nothing at this one.
    expect(await passes([ownerApproval('owner1', 'h0')], passed)).toBe(false);
  });
});

describe('reviews GitHub re-binds to a new head', () => {
  // [heavy turn, merge gate] for a write-access author's pull request.
  const both = async (reviews, extra = {}) => {
    const pr = pull(1, 'h1');
    const stub = stubGithub({
      pulls: [pr],
      statuses: {h1: passed},
      reviews: {1: reviews},
      ...extra,
    });
    const input = {...REVIEW, ...stub, owner: 'o', repo: 'r', pull: pr};
    return [
      await turn.heavyReviewPasses(input),
      await turn.reviewPasses(input),
    ];
  };

  it('does not start or pass a head whose only approval predates its push', async () => {
    // GitHub reports the older approval's commit_id as the new head.
    expect(await both([appApproval('h1', BEFORE)])).toEqual([false, false]);
  });

  it('starts and passes on an approval submitted after the push', async () => {
    expect(
      await both([appApproval('h1', BEFORE), appApproval('h1', AFTER)]),
    ).toEqual([true, true]);
  });

  it('says why the heavy turn passes or not', async () => {
    const reasonForApp = async reviewApp => {
      const pr = pull(1, 'h1');
      const stub = stubGithub({
        pulls: [pr],
        statuses: {h1: passed},
        reviews: {1: [appApproval('h1', BEFORE)]},
      });
      let reason = null;
      await turn.heavyReviewPasses({
        ...REVIEW,
        ...stub,
        reviewApp,
        owner: 'o',
        repo: 'r',
        pull: pr,
        onReason: text => (reason = text),
      });
      return reason;
    };
    const reasonFor = async (reviews, statuses = passed) => {
      const pr = pull(1, 'h1');
      const stub = stubGithub({
        pulls: [pr],
        statuses: {h1: statuses},
        reviews: {1: reviews},
      });
      let reason = null;
      await turn.heavyReviewPasses({
        ...REVIEW,
        ...stub,
        owner: 'o',
        repo: 'r',
        pull: pr,
        onReason: text => (reason = text),
      });
      return reason;
    };
    expect(await reasonFor([appApproval('h1', AFTER)])).toBe(
      'an approval of this head counts',
    );
    expect(await reasonFor([appApproval('h1', BEFORE)])).toMatch(
      /^no approval of this head since its push \(.+\) counts; the review app's verdict counts for this author$/,
    );
    await expect(reasonForApp('astracat-bot')).resolves.toMatch(
      /; the review app is off$/,
    );
    expect(turn.reviewAppOn('astracat-bot[bot]')).toBe(true);
    expect(turn.reviewAppOn('astracat-bot')).toBe(false);
    expect(turn.reviewAppOn('a[bot], b[bot]')).toBe(false);
  });

  it('counts no review when the push time cannot be read', async () => {
    expect(
      await both([appApproval('h1', AFTER)], {pushReadFails: true}),
    ).toEqual([false, false]);
  });
});

describe("the heavy turn's review (DEC-32)", () => {
  // A fork's author, as the workflow token sees a private organization member
  // or an outside contributor alike: no repository access of their own.
  const FORK = {repo: {full_name: 'vjeux/r'}};
  const forkPull = (sha, extra = {}) =>
    pull(1, sha, {user: {login: 'vjeux'}, ...extra, head: {sha, ...FORK}});
  const labelled = (actor, name = 'ci:run') => ({
    event: 'labeled',
    label: {name},
    actor: {login: actor},
  });
  const MAINTAINER = {maint: 'write', vjeux: 'read', reader: 'read'};
  // [heavy turn, merge gate (DEC-11, unchanged)]
  const both = async (
    pr,
    {reviews, events = [], permission = MAINTAINER, statuses = passed} = {},
  ) => {
    const stub = stubGithub({
      pulls: [pr],
      statuses: {[pr.head.sha]: statuses},
      permission,
      events,
      ...(reviews ? {reviews: {1: reviews}} : {}),
    });
    const input = {...REVIEW, ...stub, owner: 'o', repo: 'r', pull: pr};
    return [
      await turn.heavyReviewPasses(input),
      await turn.reviewPasses(input),
    ];
  };

  it("starts a maintainer-admitted fork's head the review app approved, while merging still needs an engineering owner", async () => {
    expect(await both(forkPull('h1'), {events: [labelled('maint')]})).toEqual([
      true,
      false,
    ]);
    // The admission stays when the label is gone (FR29).
    expect(
      await both(forkPull('h1'), {
        events: [
          labelled('maint'),
          {event: 'unlabeled', label: {name: 'ci:run'}, actor: {login: 'bot'}},
        ],
      }),
    ).toEqual([true, false]);
  });

  it('does not let the review app start a fork no maintainer admitted', async () => {
    // No ci:run, or one from a reader or a bot.
    for (const events of [
      [],
      [labelled('reader')],
      [labelled('github-actions[bot]')],
      [labelled('maint', 'ci:run-a11y')],
    ])
      expect((await both(forkPull('h1'), {events}))[0]).toBe(false);
    // A head with no repository (a deleted fork) is a fork.
    expect(
      (
        await both(
          pull(1, 'h1', {user: {login: 'x'}, head: {sha: 'h1', repo: null}}),
        )
      )[0],
    ).toBe(false);
    // An engineering owner's approval still counts, as it does to merge.
    expect(
      await both(forkPull('h1'), {
        reviews: [
          {
            user: {login: 'owner1'},
            commit_id: 'h1',
            state: 'APPROVED',
            submitted_at: AFTER,
          },
        ],
      }),
    ).toEqual([true, true]);
  });

  it('does not count an approval of an older head', async () => {
    expect(
      await both(forkPull('h2'), {
        reviews: [appApproval('h1')],
        events: [labelled('maint')],
      }),
    ).toEqual([false, false]);
  });

  it("never counts the author's own approval", async () => {
    const own = pull(1, 'h1', {user: {login: 'owner1'}});
    expect(
      await both(own, {
        reviews: [
          {
            user: {login: 'owner1'},
            commit_id: 'h1',
            state: 'APPROVED',
            submitted_at: AFTER,
          },
        ],
      }),
    ).toEqual([false, true]);
  });

  it('reads only the spec half of the gate, never review-required success', async () => {
    const codeWaiting = [
      {context: 'review-required', state: 'pending'},
      specOk,
    ];
    // review-required waits for an engineering owner; the heavy turn starts.
    expect(
      await both(forkPull('h1'), {
        events: [labelled('maint')],
        statuses: codeWaiting,
      }),
    ).toEqual([true, false]);
    // The spec half not passed: never, whoever approved.
    expect(
      (await both(pull(1, 'h1'), {statuses: pending, permission: 'write'}))[0],
    ).toBe(false);
  });

  it("starts a write-access author's approved head, as before", async () => {
    expect(await both(pull(1, 'h1'), {permission: 'write'})).toEqual([
      true,
      true,
    ]);
  });

  it('starts the deferred run for an admitted fork head', async () => {
    const pr = forkPull('h1');
    const stub = stubGithub({
      pulls: [pr],
      runs: [ciRun(11, 'h1')],
      jobs: {11: deferredJobs},
      statuses: {h1: [{context: 'review-required', state: 'pending'}, specOk]},
      permission: MAINTAINER,
      events: [labelled('maint')],
    });
    const said = await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pr,
    });
    expect(stub.calls.reRunWorkflow).toEqual([11]);
    expect(said).toContain('started run 11 again in full');
  });
});

describe('the heavy turn in React Native lab', () => {
  const NATIVE = [
    {
      filename: 'packages/react-native/src/Button/Button.tsx',
      status: 'modified',
    },
  ];
  const FORK = {repo: {full_name: 'vjeux/r'}};
  const admitted = {
    event: 'labeled',
    label: {name: 'ci:run'},
    actor: {login: 'maint'},
  };
  const ownerApproval = {
    user: {login: 'owner1'},
    commit_id: 'h1',
    state: 'APPROVED',
    submitted_at: AFTER,
  };
  // [heavy turn, merge gate]
  const both = async (pr, {files = NATIVE, reviews, ...extra} = {}) => {
    const stub = stubGithub({
      pulls: [pr],
      statuses: {h1: passed},
      files,
      ...(reviews ? {reviews: {1: reviews}} : {}),
      ...extra,
    });
    const input = {...REVIEW, ...stub, owner: 'o', repo: 'r', pull: pr};
    return [
      await turn.heavyReviewPasses(input),
      await turn.reviewPasses(input),
    ];
  };

  it("does not start a write-access author's head on the review app's approval", async () => {
    expect(await both(pull(1, 'h1'), {permission: 'write'})).toEqual([
      false,
      false,
    ]);
  });

  it("keeps an admitted fork's route: the review app's approval starts its suites, and merging still needs an engineering owner", async () => {
    const pr = pull(1, 'h1', {
      user: {login: 'vjeux'},
      head: {sha: 'h1', ...FORK},
    });
    expect(
      await both(pr, {
        permission: {maint: 'write', vjeux: 'read'},
        events: [admitted],
      }),
    ).toEqual([true, false]);
  });

  it('keeps the route for an admitted fork whose author has write access', async () => {
    const pr = pull(1, 'h1', {
      user: {login: 'partner'},
      head: {sha: 'h1', ...FORK},
    });
    expect(
      await both(pr, {
        permission: {maint: 'write', partner: 'write'},
        events: [admitted],
      }),
    ).toEqual([true, false]);
  });

  it("does not start a write-access author's fork that no maintainer admitted", async () => {
    const pr = pull(1, 'h1', {
      user: {login: 'partner'},
      head: {sha: 'h1', ...FORK},
    });
    expect(
      await both(pr, {permission: {maint: 'write', partner: 'write'}}),
    ).toEqual([false, false]);
  });

  it("starts an engineering owner's own head on the review app's approval", async () => {
    expect(
      await both(pull(1, 'h1', {user: {login: 'owner1'}}), {
        permission: 'write',
      }),
    ).toEqual([true, true]);
  });

  it("starts it on an engineering owner's approval", async () => {
    expect(
      await both(pull(1, 'h1'), {
        permission: 'write',
        reviews: [appApproval('h1'), ownerApproval],
      }),
    ).toEqual([true, true]);
  });

  it('does not count the review app when the file list cannot be read', async () => {
    expect(
      await both(pull(1, 'h1'), {
        permission: 'write',
        files: new Error('503'),
      }),
    ).toEqual([false, false]);
    expect(
      await both(pull(1, 'h1', {changed_files: 2}), {
        permission: 'write',
        files: [{filename: 'README.md', status: 'modified'}],
      }),
    ).toEqual([false, false]);
  });

  it('says why the review app does not count', async () => {
    const pr = pull(1, 'h1');
    const stub = stubGithub({
      pulls: [pr],
      statuses: {h1: passed},
      files: NATIVE,
    });
    let reason = null;
    await turn.heavyReviewPasses({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: pr,
      onReason: text => (reason = text),
    });
    expect(reason).toMatch(
      /; the review app's verdict does not count in React Native lab for this author$/,
    );
  });
});

describe('the workflow', () => {
  it("looks on a review, an /approve-spec comment, a CI run ending and a quarter-hourly schedule, with main's helper only", () => {
    expect(workflow.on).toMatchObject({
      pull_request_review: {types: ['submitted']},
      issue_comment: {types: ['created']},
      workflow_run: {workflows: ['CI', 'Review signal'], types: ['completed']},
      schedule: [{cron: '11,26,41,56 * * * *'}],
    });
    expect(workflow.permissions).toEqual({});
    const job = workflow.jobs.start;
    expect(job['runs-on']).toBe('ubuntu-slim');
    // checks: read lets the review read when the head was pushed.
    // pull-requests: write leaves the note on a pull request whose run is stale.
    expect(job.permissions).toEqual({
      actions: 'write',
      checks: 'read',
      contents: 'read',
      'pull-requests': 'write',
      statuses: 'read',
    });
    expect(job.if).toContain(
      "startsWith(github.event.comment.body, '/approve-spec')",
    );
    // No git checkout: main's helper comes through the API.
    expect(
      job.steps.filter(step => step.uses?.startsWith('actions/checkout')),
    ).toEqual([]);
    const load = job.steps.find(step => step.name === "Load main's helper");
    expect(job.steps.indexOf(load)).toBe(0);
    expect(load['timeout-minutes']).toBe(3);
    expect(load.env).toEqual({
      HELPER_DIR: '${{ runner.temp }}/heavy-turn',
      DEFAULT_BRANCH: '${{ github.event.repository.default_branch }}',
    });
    expect(
      job.steps.find(
        step => step.name === 'Start the heavy suites where review passed',
      ).env.HEAVY_MODULE,
    ).toBe('${{ runner.temp }}/heavy-turn/.github/scripts/lib/heavy-turn.mjs');
  });

  describe("main's helper", () => {
    const load = workflow.jobs.start.steps.find(
      step => step.name === "Load main's helper",
    );
    const repoFile = file => fs.readFileSync(path.join(root, file));

    /** heavy-turn.mjs and every local file it imports or requires, repository-relative. */
    function helperFiles() {
      const found = new Set();
      const visit = file => {
        if (found.has(file)) return;
        found.add(file);
        const text = repoFile(file).toString('utf8');
        const specifiers = [
          ...text.matchAll(/from '(\.\.?\/[^']+)'/g),
          ...text.matchAll(
            /createRequire\(import\.meta\.url\)\(\s*'(\.\.?\/[^']+)'/g,
          ),
          ...text.matchAll(/require\('(\.\.?\/[^']+)'\)/g),
        ].map(([, specifier]) => specifier);
        for (const specifier of specifiers)
          visit(path.posix.join(path.posix.dirname(file), specifier));
      };
      visit('.github/scripts/lib/heavy-turn.mjs');
      return [...found].sort();
    }

    /** Runs the step's script against a stub API that serves this checkout's files. */
    async function loadHelper({branch = 'main', fail = null} = {}) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heavy-turn-'));
      const requests = [];
      const github = {
        rest: {
          repos: {
            getContent: async params => {
              requests.push(params);
              if (params.path === fail) throw new Error('Not Found');
              return {
                data: {
                  type: 'file',
                  encoding: 'base64',
                  content: repoFile(params.path).toString('base64'),
                },
              };
            },
          },
        },
      };
      process.env.HELPER_DIR = dir;
      process.env.DEFAULT_BRANCH = branch;
      const run = new AsyncFunction(
        'github',
        'context',
        'require',
        load.with.script,
      )(
        github,
        {
          repo: {owner: 'o', repo: 'r'},
          payload: {
            pull_request: {number: 1, head: {sha: 'head1', ref: 'topic'}},
          },
        },
        createRequire(import.meta.url),
      );
      return {dir, requests, run};
    }

    it('lists exactly heavy-turn.mjs and every file it imports, transitively', async () => {
      // A file heavy-turn.mjs or its imports start to need, or one they stop
      // needing, makes the list wrong; the helper would fail in the job.
      const {dir, requests, run} = await loadHelper();
      try {
        await run;
        expect(requests.map(request => request.path).sort()).toEqual(
          helperFiles(),
        );
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    });

    it('reads each file from the default branch, never the pull request, and runs from the copy', async () => {
      const {dir, requests, run} = await loadHelper();
      try {
        await run;
        for (const request of requests)
          expect(request).toEqual({
            owner: 'o',
            repo: 'r',
            path: request.path,
            ref: 'main',
          });
        // The helper runs from the copy: its own imports resolve beside it.
        const copy = await import(
          pathToFileURL(path.join(dir, '.github/scripts/lib/heavy-turn.mjs'))
            .href
        );
        expect(typeof copy.startHeavy).toBe('function');
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    });

    it('reads the default branch when the event names none, and fails on a file it cannot read', async () => {
      const unnamed = await loadHelper({branch: ''});
      try {
        await unnamed.run;
        for (const request of unnamed.requests)
          expect(request.ref).toBeUndefined();
      } finally {
        fs.rmSync(unnamed.dir, {recursive: true, force: true});
      }
      const missing = await loadHelper({
        fail: '.github/scripts/lib/workflow-run-pulls.mjs',
      });
      try {
        await expect(missing.run).rejects.toThrow('Not Found');
      } finally {
        fs.rmSync(missing.dir, {recursive: true, force: true});
      }
    });
  });

  /** Evaluates the job's condition as Actions would, for one event. */
  function runsFor(github) {
    const js = workflow.jobs.start.if.replace(/\s+/g, ' ');
    return Function(
      'github',
      'startsWith',
      `return Boolean(${js});`,
    )({repository: 'meta/astryx', ...github}, (text, prefix) =>
      String(text ?? '').startsWith(prefix),
    );
  }

  /** A review event: an approval of the head of a same-repository pull request unless overridden. */
  function reviewEvent({
    state = 'approved',
    draft = false,
    commit = 'head1',
    reviewer = 'owner1',
    fork = false,
  } = {}) {
    return {
      event_name: 'pull_request_review',
      event: {
        review: {state, commit_id: commit, user: {login: reviewer}},
        pull_request: {
          draft,
          head: {
            sha: 'head1',
            repo: {full_name: fork ? 'someone/astryx' : 'meta/astryx'},
          },
          user: {login: 'author1'},
        },
      },
    };
  }

  it('runs on a review only for an approval of a same-repository pull request that is not a draft', () => {
    expect(runsFor(reviewEvent())).toBe(true);
    // An approval of an older commit still runs: another approval may already pass at the head.
    expect(runsFor(reviewEvent({commit: 'older1'}))).toBe(true);
    // A draft's review is seen again when Review signal ends after it, and when its run after it is marked ready ends.
    expect(runsFor(reviewEvent({draft: true}))).toBe(false);
    // A comment or a change request is seen again when Review signal ends after it, or the next run ends.
    expect(runsFor(reviewEvent({state: 'commented'}))).toBe(false);
    expect(runsFor(reviewEvent({state: 'dismissed'}))).toBe(false);
    expect(runsFor(reviewEvent({state: 'changes_requested'}))).toBe(false);
    // A fork's review event has a read-only token: Review signal's end starts the suites.
    expect(runsFor(reviewEvent({fork: true}))).toBe(false);
  });

  it('still runs on an /approve-spec comment, a pull-request run or Review signal ending, and the schedule', () => {
    const comment = body => ({
      event_name: 'issue_comment',
      event: {issue: {pull_request: {}}, comment: {body}},
    });
    expect(runsFor(comment('/approve-spec abc'))).toBe(true);
    expect(runsFor(comment('looks good'))).toBe(false);
    const ended = (name, event) => ({
      event_name: 'workflow_run',
      event: {workflow_run: {name, event}},
    });
    expect(runsFor(ended('CI', 'pull_request'))).toBe(true);
    expect(runsFor(ended('Review signal', 'pull_request_review'))).toBe(true);
    expect(runsFor(ended('CI', 'push'))).toBe(false);
    expect(runsFor({event_name: 'schedule', event: {}})).toBe(true);
    expect(runsFor({event_name: 'workflow_dispatch', event: {}})).toBe(true);
  });

  /** Runs the workflow's script for an event against a stub GitHub. */
  async function pass(eventName, payload, data) {
    const stub = stubGithub(data);
    const logs = {info: [], warning: []};
    const core = {
      info: m => logs.info.push(m),
      warning: m => logs.warning.push(m),
    };
    const step = workflow.jobs.start.steps.find(
      s => s.name === 'Start the heavy suites where review passed',
    );
    process.env.HEAVY_MODULE = HEAVY_MODULE;
    process.env.ENG_OWNERS = '@owner1 @owner2';
    process.env.REVIEW_APP = APP;
    const done = new AsyncFunction(
      'github',
      'context',
      'core',
      'importModule',
      step.with.script.replaceAll('await import(', 'await importModule('),
    )(
      stub.github,
      {eventName, repo: {owner: 'o', repo: 'r'}, payload},
      core,
      async specifier => (specifier === 'node:url' ? import('node:url') : turn),
    );
    done.catch(() => {});
    await vi.advanceTimersByTimeAsync(6 * 60_000);
    await done;
    return {calls: stub.calls, logs};
  }

  it('waits for the gate to settle after a review, then starts the deferred run', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    let looks = 0;
    const {calls} = await pass(
      'pull_request_review',
      {pull_request: {number: 1}},
      {
        pulls: [pull(1, 'h1')],
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        // The gate turns success on the third look.
        statuses: {h1: () => ((looks += 1) >= 3 ? passed : pending)},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([11]);
  });

  it("does not wait for the gate after an owner's approval, which passes whatever the spec gate says", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    let looks = 0;
    const {calls} = await pass(
      'pull_request_review',
      {pull_request: {number: 1}},
      {
        // A branch in this repository reads the owners from the variables.
        pulls: [pull(1, 'h1', {head: {sha: 'h1', repo: {full_name: 'o/r'}}})],
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        // The spec gate never passes at this head.
        statuses: {
          h1: () => {
            looks += 1;
            return pending;
          },
        },
        reviews: {
          1: [
            {
              user: {login: 'owner1', type: 'User'},
              commit_id: 'h1',
              state: 'APPROVED',
              submitted_at: AFTER,
            },
          ],
        },
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([11]);
    // The reads that see the owner's approval and start the run, and none of
    // the ten looks of the five-minute wait on the gate.
    expect(looks).toBeLessThanOrEqual(3);
  });

  it('starts nothing for a pull request into a release branch', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const {calls, logs} = await pass(
      'workflow_run',
      {workflow_run: {pull_requests: [{number: 1}]}},
      {
        pulls: [pull(1, 'h1', {base: {ref: 'release/v1.2.3'}})],
        runs: [ciRun(11, 'h1')],
        jobs: {11: deferredJobs},
        statuses: {h1: passed},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([]);
    expect(logs.info.join('\n')).toContain(
      'not an open pull request into main',
    );
  });

  /** A fork's pull request and its CI run, which lists no pull request. */
  const forkPull = (number, sha) =>
    pull(number, sha, {head: {sha, ref: 'fix', owner: 'someone'}});
  const forkRun = (id, sha, extra = {}) =>
    ciRun(id, sha, {
      pull_requests: [],
      head_branch: 'fix',
      head_repository: {owner: {login: 'someone'}},
      ...extra,
    });

  it("sweeps recent failed runs on the schedule, a fork's and a failed-jobs re-run's included", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const {calls} = await pass(
      'schedule',
      {},
      {
        pulls: [
          pull(1, 'h1'),
          pull(2, 'h2'),
          pull(3, 'h3'),
          forkPull(4, 'h4'),
          pull(5, 'h5'),
        ],
        runs: [
          ciRun(11, 'h1', {pull_requests: [{number: 1}]}),
          ciRun(12, 'h2', {pull_requests: [{number: 2}]}),
          // "Re-run failed jobs" keeps heavy-ci's deferral.
          ciRun(13, 'h3', {pull_requests: [{number: 3}], run_attempt: 2}),
          forkRun(14, 'h4'),
          // A run that ran every suite and failed for another reason.
          ciRun(15, 'h5', {pull_requests: [{number: 5}], run_attempt: 2}),
        ],
        jobs: {
          11: deferredJobs,
          12: deferredJobs,
          13: deferredJobs,
          14: deferredJobs,
          15: ranJobs,
        },
        statuses: {h1: passed, h2: pending, h3: passed, h4: passed, h5: passed},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([11, 13, 14]);
  });

  it("counts a fork's owners from the base branch's rosters, as the fork's own run does", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    // ENG_OWNERS names owner1 and owner2; the base branch's roster names only
    // base-owner.
    const approvedBy = login => [
      {
        user: {login, type: 'User'},
        commit_id: 'h6',
        state: 'APPROVED',
        submitted_at: AFTER,
      },
    ];
    const startFor = async login => {
      const run = forkRun(16, 'h6');
      const {calls} = await pass(
        'workflow_run',
        {workflow_run: run},
        {
          pulls: [forkPull(6, 'h6')],
          runs: [run],
          jobs: {16: deferredJobs},
          statuses: {h6: pending},
          reviews: {6: approvedBy(login)},
          rosters: {
            '.github/ENGOWNERS': '@base-owner\n',
            '.github/DESIGNOWNERS': '',
          },
        },
      );
      return calls.reRunWorkflow;
    };
    // An approver only the repository variable names starts nothing: the
    // fork's caps would not count it, and would hold the run again.
    expect(await startFor('owner1')).toEqual([]);
    // The base branch's owner starts every suite, whatever the spec gate.
    expect(await startFor('base-owner')).toEqual([16]);
    vi.useRealTimers();
  });

  it('starts a fork head admitted after its gates passed, once its deferred run ends', async () => {
    // The gates passed before `ci:run`; admitting the head starts a first
    // attempt that defers, and its end starts the review-pass run.
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const run = forkRun(15, 'h5');
    const {calls} = await pass(
      'workflow_run',
      {workflow_run: run},
      {
        pulls: [forkPull(5, 'h5')],
        runs: [run],
        jobs: {15: deferredJobs},
        statuses: {h5: passed},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([15]);
  });

  it('starts a draft marked ready after its gates passed, once that first run ends', async () => {
    // A draft runs no CI; marking it ready starts a first attempt that defers,
    // and that run's end starts the review-pass run.
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const run = ciRun(18, 'h7', {pull_requests: [{number: 7}]});
    const {calls} = await pass(
      'workflow_run',
      {workflow_run: run},
      {
        pulls: [pull(7, 'h7')],
        runs: [run],
        jobs: {18: deferredJobs},
        statuses: {h7: passed},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([18]);
  });

  it("starts a fork head after a review, on Review signal's end: the review event's own token is read-only for a fork", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    let looks = 0;
    const {calls} = await pass(
      'workflow_run',
      {
        workflow_run: {
          name: 'Review signal',
          event: 'pull_request_review',
          pull_requests: [],
          head_branch: 'fix',
          head_sha: 'h9',
          head_repository: {owner: {login: 'someone'}},
        },
      },
      {
        pulls: [forkPull(9, 'h9')],
        runs: [forkRun(19, 'h9')],
        jobs: {19: deferredJobs},
        // Review clear writes the gate after Review signal ends.
        statuses: {h9: () => ((looks += 1) >= 2 ? passed : pending)},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([19]);
  });

  it("looks after a CI run and after a review's Review signal run, and no other workflow run", () => {
    const condition = workflow.jobs.start.if;
    expect(condition).toContain(
      "github.event.workflow_run.name == 'CI' && github.event.workflow_run.event == 'pull_request'",
    );
    expect(condition).toContain(
      "github.event.workflow_run.name == 'Review signal' && github.event.workflow_run.event == 'pull_request_review'",
    );
    // For a fork's review the Review signal job is the one with a write
    // token, so a failed API call is retried rather than lost.
    expect(
      workflow.jobs.start.steps.find(
        step => step.name === 'Start the heavy suites where review passed',
      ).with.retries,
    ).toBe(3);
    // A fork's run lists no pull request, so its head names its group.
    expect(workflow.concurrency.group).toContain(
      "format('{0}-{1}', github.event.workflow_run.head_repository.full_name, github.event.workflow_run.head_branch)",
    );
  });

  it('gives a later head whose gates pass its own review-pass run', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const {calls} = await pass(
      'pull_request_review',
      {pull_request: {number: 6}},
      {
        pulls: [pull(6, 'h6b')],
        // The earlier head already ran again in full.
        runs: [
          ciRun(16, 'h6a', {run_attempt: 2, conclusion: 'success'}),
          ciRun(17, 'h6b', {created_at: '2026-11-17T13:00:00Z'}),
        ],
        jobs: {16: ranJobs, 17: deferredJobs},
        statuses: {h6b: passed},
      },
    );
    vi.useRealTimers();
    expect(calls.reRunWorkflow).toEqual([17]);
  });
});

describe('a draft runs no CI until it is marked ready (spec:AST-030 FR20)', () => {
  it("starts nothing for a draft at an owner's approval, even when its run deferred before it became a draft", async () => {
    const draft = pull(1, 'h1', {draft: true});
    const stub = stubGithub({
      pulls: [draft],
      runs: [ciRun(11, 'h1')],
      jobs: {11: deferredJobs},
      statuses: {h1: pending},
      reviews: {
        1: [
          {
            user: {login: 'owner1', type: 'User'},
            commit_id: 'h1',
            state: 'APPROVED',
            submitted_at: AFTER,
          },
        ],
      },
    });
    const said = await turn.startHeavy({
      ...REVIEW,
      ...stub,
      owner: 'o',
      repo: 'r',
      pull: draft,
    });
    expect(stub.calls.reRunWorkflow).toEqual([]);
    expect(said).toContain('a draft runs no CI until it is marked ready');
  });
});
